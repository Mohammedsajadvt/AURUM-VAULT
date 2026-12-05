import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
  AskAssistantDto,
  CreateAssetDto,
  UpdateAssetDto,
} from './dto/finance.dto.js';
import { BudgetService, type BudgetSummaryData } from './budget.service.js';
import { FinanceService } from './finance.service.js';
import {
  ASSET_CATEGORIES,
  Asset,
  type AssetDocument,
  type EmiDocument,
  Expense,
  type ExpenseDocument,
  NetWorthSnapshot,
  type NetWorthSnapshotDocument,
} from './schemas/finance.schemas.js';

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthDiff(fromMonth: string, toMonth: string): number {
  const [fy, fm] = fromMonth.split('-').map(Number);
  const [ty, tm] = toMonth.split('-').map(Number);
  if (!fy || !fm || !ty || !tm) return 0;
  return (ty - fy) * 12 + (tm - fm);
}

function roundMoney(value: number): number {
  return Math.round(Number.isFinite(value) ? value : 0);
}

function formatInrLike(amount: number, sym: string): string {
  const rounded = roundMoney(amount);
  return `${sym}${new Intl.NumberFormat('en-IN').format(rounded)}`;
}

function simulateAmortization(
  principal: number,
  monthlyPayment: number,
  annualRate: number,
  maxMonths = 360,
): { months: number; totalInterest: number } {
  if (principal <= 0 || monthlyPayment <= 0) {
    return { months: 0, totalInterest: 0 };
  }
  const r = annualRate / 1200;
  if (r <= 0) {
    return {
      months: Math.ceil(principal / monthlyPayment),
      totalInterest: 0,
    };
  }
  let balance = principal;
  let totalInterest = 0;
  let months = 0;
  while (balance > 0.5 && months < maxMonths) {
    const interest = balance * r;
    if (monthlyPayment <= interest) {
      return { months: maxMonths, totalInterest: roundMoney(totalInterest) };
    }
    const principalPaid = Math.min(balance, monthlyPayment - interest);
    balance -= principalPaid;
    totalInterest += interest;
    months += 1;
  }
  return { months, totalInterest: roundMoney(totalInterest) };
}

function estimateRemainingPrincipal(emi: {
  monthlyAmount: number;
  remainingMonths: number;
  totalMonths: number;
  interestRateAnnual?: number;
  principalAmount?: number;
}): number {
  const n = Math.max(0, emi.remainingMonths || 0);
  if (n === 0 || emi.monthlyAmount <= 0) return 0;
  const r = (emi.interestRateAnnual || 0) / 1200;
  if (r > 0) {
    const pv = (emi.monthlyAmount * (1 - Math.pow(1 + r, -n))) / r;
    return roundMoney(pv);
  }
  if (emi.principalAmount && emi.principalAmount > 0 && emi.totalMonths > 0) {
    return roundMoney((emi.principalAmount * n) / emi.totalMonths);
  }
  return roundMoney(emi.monthlyAmount * n);
}

@Injectable()
export class IntelligenceService {
  constructor(
    private readonly financeService: FinanceService,
    @InjectModel(Asset.name) private readonly assetModel: Model<AssetDocument>,
    @InjectModel(NetWorthSnapshot.name)
    private readonly snapshotModel: Model<NetWorthSnapshotDocument>,
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
    @Optional()
    private readonly budgetService?: BudgetService,
  ) {}

  // Assets CRUD
  listAssets(userId: string) {
    return this.assetModel.find({ userId }).sort({ value: -1, createdAt: -1 }).exec();
  }

  createAsset(userId: string, dto: CreateAssetDto) {
    return this.assetModel.create({
      userId,
      name: dto.name.trim(),
      category: dto.category ?? 'BANK',
      value: dto.value,
      note: dto.note?.trim() ?? '',
    });
  }

  async updateAsset(userId: string, id: string, dto: UpdateAssetDto) {
    const updated = await this.assetModel
      .findOneAndUpdate(
        { _id: id, userId },
        {
          $set: {
            ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
            ...(dto.category !== undefined ? { category: dto.category } : {}),
            ...(dto.value !== undefined ? { value: dto.value } : {}),
            ...(dto.note !== undefined ? { note: dto.note.trim() } : {}),
          },
        },
        { new: true },
      )
      .exec();
    if (!updated) {
      throw new NotFoundException('Asset not found');
    }
    return updated;
  }

  async deleteAsset(userId: string, id: string) {
    const deleted = await this.assetModel
      .findOneAndDelete({ _id: id, userId })
      .exec();
    if (!deleted) {
      throw new NotFoundException('Asset not found');
    }
    return { deleted: true };
  }

  async getIntelligence(
    userId: string,
    month?: string,
    ownerName?: string,
  ) {
    const dashboard = await this.financeService.getDashboard(
      userId,
      month,
      ownerName,
    );
    const activeMonth = dashboard.month;
    const prevMonth = shiftMonth(activeMonth, -1);
    const trailingMonths = Array.from({ length: 6 }, (_, i) =>
      shiftMonth(activeMonth, -(5 - i)),
    );

    const [assets, historicalExpenses, existingSnapshots] = await Promise.all([
      this.listAssets(userId),
      this.expenseModel
        .find({ userId, month: { $in: trailingMonths } })
        .sort({ date: -1, createdAt: -1 })
        .exec(),
      this.snapshotModel
        .find({ userId })
        .sort({ month: 1 })
        .limit(12)
        .exec(),
    ]);

    const { summary, emis, bills, homeAllowances, savingsGoals, expenses } =
      dashboard;

    // 1. Net Worth Dashboard
    const assetsByCategory: Record<string, number> = {};
    for (const cat of ASSET_CATEGORIES) {
      assetsByCategory[cat] = 0;
    }
    let assetsTotal = 0;
    for (const asset of assets) {
      assetsTotal += asset.value;
      assetsByCategory[asset.category] =
        (assetsByCategory[asset.category] ?? 0) + asset.value;
    }

    const activeLoans = emis.filter(
      (e) => e.active && (e.remainingMonths ?? 0) > 0,
    );
    const loanDetails = activeLoans.map((emi) =>
      this.buildLoanAnalytics(emi, activeMonth),
    );
    const loanOutstanding = loanDetails.reduce(
      (sum, l) => sum + l.estimatedPrincipalLeft,
      0,
    );

    const totalAssets = roundMoney(
      summary.currentBankBalance + assetsTotal + summary.totalDebtLent,
    );
    const totalLiabilities = roundMoney(
      summary.totalDebtOwed + loanOutstanding,
    );
    const netWorthValue = roundMoney(totalAssets - totalLiabilities);

    await this.snapshotModel
      .findOneAndUpdate(
        { userId, month: activeMonth },
        {
          $set: {
            bankBalance: roundMoney(summary.currentBankBalance),
            assetsTotal: roundMoney(assetsTotal),
            receivables: roundMoney(summary.totalDebtLent),
            liabilitiesTotal: totalLiabilities,
            netWorth: netWorthValue,
          },
        },
        { upsert: true, new: true },
      )
      .exec();

    const snapshotMap = new Map<
      string,
      {
        month: string;
        netWorth: number;
        totalAssets: number;
        totalLiabilities: number;
        bankBalance: number;
      }
    >();
    for (const snap of existingSnapshots) {
      snapshotMap.set(snap.month, {
        month: snap.month,
        netWorth: snap.netWorth,
        totalAssets: snap.bankBalance + snap.assetsTotal + snap.receivables,
        totalLiabilities: snap.liabilitiesTotal,
        bankBalance: snap.bankBalance,
      });
    }
    snapshotMap.set(activeMonth, {
      month: activeMonth,
      netWorth: netWorthValue,
      totalAssets,
      totalLiabilities,
      bankBalance: roundMoney(summary.currentBankBalance),
    });

    const history = Array.from(snapshotMap.values()).sort((a, b) =>
      a.month.localeCompare(b.month),
    );
    const prevSnapshot = history.find((h) => h.month === prevMonth);
    const monthlyGrowthAmount = prevSnapshot
      ? roundMoney(netWorthValue - prevSnapshot.netWorth)
      : 0;
    const monthlyGrowthPercent =
      prevSnapshot && Math.abs(prevSnapshot.netWorth) > 0
        ? Math.round(
            (monthlyGrowthAmount / Math.abs(prevSnapshot.netWorth)) * 1000,
          ) / 10
        : 0;

    // 2. Advanced Expense Analytics
    const analytics = this.buildExpenseAnalytics(
      activeMonth,
      trailingMonths,
      expenses,
      historicalExpenses,
    );

    // 3. Smart Savings Planner
    const savingsPlanner = this.buildSavingsPlanner(
      activeMonth,
      summary,
      savingsGoals,
      analytics.monthlyAverageTotal,
    );

    // 4. Advanced Debt & EMI Manager
    const debtManager = {
      totalLoanOutstanding: loanOutstanding,
      totalMonthlyEmi: summary.totalMonthlyEmi,
      totalRemainingInterest: loanDetails.reduce(
        (sum, l) => sum + l.estimatedInterestLeft,
        0,
      ),
      totalRemainingPrincipal: loanOutstanding,
      debtToIncomePercent:
        summary.currentSalary > 0
          ? Math.round((summary.totalMonthlyEmi / summary.currentSalary) * 100)
          : 0,
      loans: loanDetails,
    };

    // 5. Financial Forecasting
    const forecasting = this.buildForecasting(
      activeMonth,
      dashboard.profile.salaryDay || 5,
      summary,
      emis,
      bills,
      homeAllowances,
      analytics.monthlyAverageTotal,
      netWorthValue,
      savingsPlanner.essentialMonthlyNeed,
    );

    return {
      month: activeMonth,
      assets,
      netWorth: {
        bankBalance: roundMoney(summary.currentBankBalance),
        assetsTotal: roundMoney(assetsTotal),
        assetsByCategory,
        receivables: roundMoney(summary.totalDebtLent),
        goalReserves: roundMoney(summary.totalGoalSaved),
        totalAssets,
        debtOwed: roundMoney(summary.totalDebtOwed),
        loanOutstanding,
        totalLiabilities,
        netWorth: netWorthValue,
        monthlyGrowthAmount,
        monthlyGrowthPercent,
        history,
      },
      analytics,
      savingsPlanner,
      debtManager,
      forecasting,
    };
  }

  private buildLoanAnalytics(
    emi: EmiDocument | Record<string, unknown>,
    activeMonth: string,
  ) {
    const monthlyAmount = Number(emi.monthlyAmount ?? 0);
    const totalMonths = Number(emi.totalMonths ?? 12);
    const remainingMonths = Math.max(0, Number(emi.remainingMonths ?? 0));
    const interestRateAnnual = Number(emi.interestRateAnnual ?? 0);
    const principalAmount = Number(emi.principalAmount ?? 0);

    const estimatedPrincipalLeft = estimateRemainingPrincipal({
      monthlyAmount,
      remainingMonths,
      totalMonths,
      interestRateAnnual,
      principalAmount,
    });
    const totalPayableRemaining = roundMoney(monthlyAmount * remainingMonths);
    const estimatedInterestLeft = Math.max(
      0,
      roundMoney(totalPayableRemaining - estimatedPrincipalLeft),
    );
    const denom = Math.max(1, totalPayableRemaining);
    const principalSharePercent = Math.round(
      (estimatedPrincipalLeft / denom) * 100,
    );
    const interestSharePercent = Math.max(0, 100 - principalSharePercent);
    const predictedCompletionMonth =
      remainingMonths > 0 ? shiftMonth(activeMonth, remainingMonths) : activeMonth;

    const baseline = simulateAmortization(
      estimatedPrincipalLeft,
      monthlyAmount,
      interestRateAnnual,
    );
    const extraStep1 = Math.max(500, roundMoney(monthlyAmount * 0.15));
    const extraStep2 = Math.max(1500, roundMoney(monthlyAmount * 0.35));
    const extraStep3 = Math.max(3000, roundMoney(monthlyAmount * 0.6));

    const scenarios = [0, extraStep1, extraStep2, extraStep3].map(
      (extraMonthly, idx) => {
        const sim = simulateAmortization(
          estimatedPrincipalLeft,
          monthlyAmount + extraMonthly,
          interestRateAnnual,
        );
        return {
          label:
            idx === 0
              ? 'Current Plan'
              : `+${extraMonthly.toLocaleString('en-IN')}/mo`,
          extraMonthly,
          newMonthsToPayoff: sim.months,
          monthsSaved: Math.max(0, baseline.months - sim.months),
          interestSaved: Math.max(0, baseline.totalInterest - sim.totalInterest),
          completionMonth: shiftMonth(activeMonth, sim.months),
        };
      },
    );

    const paymentHistory = Array.isArray(emi.paymentHistory)
      ? [...emi.paymentHistory].reverse()
      : [];

    return {
      id: String(emi._id as string),
      title: typeof emi.title === 'string' ? emi.title : '',
      lender: typeof emi.lender === 'string' ? emi.lender : '',
      monthlyAmount,
      totalMonths,
      remainingMonths,
      dueDay: Number(emi.dueDay ?? 5),
      paidCurrentMonth: Boolean(emi.paidCurrentMonth),
      interestRateAnnual,
      principalAmount,
      estimatedPrincipalLeft,
      estimatedInterestLeft,
      totalPayableRemaining,
      principalSharePercent,
      interestSharePercent,
      predictedCompletionMonth,
      paymentHistory,
      earlyRepaymentScenarios: scenarios,
    };
  }

  private buildExpenseAnalytics(
    activeMonth: string,
    trailingMonths: string[],
    currentExpenses: ExpenseDocument[],
    historicalExpenses: ExpenseDocument[],
  ) {
    const prevMonth = shiftMonth(activeMonth, -1);

    // Daily report for active month
    const dailyMap = new Map<string, { amount: number; count: number }>();
    for (const exp of currentExpenses) {
      const prev = dailyMap.get(exp.date) ?? { amount: 0, count: 0 };
      dailyMap.set(exp.date, {
        amount: prev.amount + exp.amount,
        count: prev.count + 1,
      });
    }
    const dailyReport = Array.from(dailyMap.entries())
      .map(([date, stats]) => ({
        date,
        day: Number(date.slice(8, 10)) || 1,
        amount: roundMoney(stats.amount),
        count: stats.count,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Weekly report (Week 1 to Week 5 of activeMonth)
    const weekBuckets = [
      { label: 'Week 1 (1–7)', amount: 0, count: 0 },
      { label: 'Week 2 (8–14)', amount: 0, count: 0 },
      { label: 'Week 3 (15–21)', amount: 0, count: 0 },
      { label: 'Week 4 (22–28)', amount: 0, count: 0 },
      { label: 'Week 5 (29–31)', amount: 0, count: 0 },
    ];
    for (const exp of currentExpenses) {
      const day = Number(exp.date.slice(8, 10)) || 1;
      const idx = Math.min(4, Math.floor((day - 1) / 7));
      weekBuckets[idx].amount += exp.amount;
      weekBuckets[idx].count += 1;
    }
    const weeklyReport = weekBuckets.map((w) => ({
      ...w,
      amount: roundMoney(w.amount),
    }));

    // 6-month trend
    const monthTotals = new Map<string, { total: number; count: number }>();
    for (const m of trailingMonths) {
      monthTotals.set(m, { total: 0, count: 0 });
    }
    for (const exp of historicalExpenses) {
      const entry = monthTotals.get(exp.month);
      if (entry) {
        entry.total += exp.amount;
        entry.count += 1;
      }
    }

    const monthlyReport = trailingMonths.map((m, idx) => {
      const current = monthTotals.get(m) ?? { total: 0, count: 0 };
      const prev =
        idx > 0 ? monthTotals.get(trailingMonths[idx - 1]) : undefined;
      const changePercent =
        prev && prev.total > 0
          ? Math.round(((current.total - prev.total) / prev.total) * 100)
          : 0;
      return {
        month: m,
        total: roundMoney(current.total),
        count: current.count,
        changePercent,
      };
    });

    const totalThisMonth = roundMoney(
      currentExpenses.reduce((s, e) => s + e.amount, 0),
    );
    const totalPrevMonth = roundMoney(
      monthTotals.get(prevMonth)?.total ?? 0,
    );
    const momChangePercent =
      totalPrevMonth > 0
        ? Math.round(((totalThisMonth - totalPrevMonth) / totalPrevMonth) * 100)
        : 0;

    const nonZeroPriorMonths = monthlyReport
      .slice(0, -1)
      .filter((m) => m.total > 0);
    const monthlyAverageTotal =
      nonZeroPriorMonths.length > 0
        ? roundMoney(
            nonZeroPriorMonths.reduce((s, m) => s + m.total, 0) /
              nonZeroPriorMonths.length,
          )
        : totalThisMonth;

    // Category-wise comparison & top categories
    const curCatMap = new Map<string, number>();
    const prevCatMap = new Map<string, number>();
    const trailingCatHistory = new Map<string, Map<string, number>>();

    for (const exp of historicalExpenses) {
      if (exp.month === activeMonth) {
        curCatMap.set(exp.category, (curCatMap.get(exp.category) ?? 0) + exp.amount);
      } else {
        if (exp.month === prevMonth) {
          prevCatMap.set(
            exp.category,
            (prevCatMap.get(exp.category) ?? 0) + exp.amount,
          );
        }
        const catMonths =
          trailingCatHistory.get(exp.category) ?? new Map<string, number>();
        catMonths.set(exp.month, (catMonths.get(exp.month) ?? 0) + exp.amount);
        trailingCatHistory.set(exp.category, catMonths);
      }
    }

    const allCats = new Set([...curCatMap.keys(), ...prevCatMap.keys()]);
    const categoryComparison = Array.from(allCats)
      .map((category) => {
        const currentAmount = roundMoney(curCatMap.get(category) ?? 0);
        const previousAmount = roundMoney(prevCatMap.get(category) ?? 0);
        const sharePercent =
          totalThisMonth > 0
            ? Math.round((currentAmount / totalThisMonth) * 100)
            : 0;
        const changePercent =
          previousAmount > 0
            ? Math.round(((currentAmount - previousAmount) / previousAmount) * 100)
            : currentAmount > 0
              ? 100
              : 0;
        return {
          category,
          currentAmount,
          previousAmount,
          sharePercent,
          changePercent,
        };
      })
      .sort((a, b) => b.currentAmount - a.currentAmount);

    const topCategories = categoryComparison
      .filter((c) => c.currentAmount > 0)
      .slice(0, 3);

    // Anomaly Detection
    const anomalies: Array<{
      id: string;
      type: 'CATEGORY_SPIKE' | 'TRANSACTION_OUTLIER';
      title: string;
      category: string;
      amount: number;
      baselineAmount: number;
      severity: 'HIGH' | 'MEDIUM';
      reason: string;
    }> = [];

    for (const cat of categoryComparison) {
      if (cat.currentAmount <= 0) continue;
      const priorMap = trailingCatHistory.get(cat.category);
      if (!priorMap || priorMap.size === 0) continue;
      const priorVals = Array.from(priorMap.values());
      const avg =
        priorVals.reduce((s, v) => s + v, 0) / Math.max(1, priorVals.length);
      if (avg > 0 && cat.currentAmount >= avg * 1.45 && cat.currentAmount - avg >= 200) {
        const pctAbove = Math.round(((cat.currentAmount - avg) / avg) * 100);
        anomalies.push({
          id: `cat-${cat.category}`,
          type: 'CATEGORY_SPIKE',
          title: `${cat.category} spending spike`,
          category: cat.category,
          amount: cat.currentAmount,
          baselineAmount: roundMoney(avg),
          severity: pctAbove >= 80 ? 'HIGH' : 'MEDIUM',
          reason: `${pctAbove}% higher than your ${priorVals.length}-month average of ${roundMoney(avg)}.`,
        });
      }
    }

    if (historicalExpenses.length >= 4 && currentExpenses.length > 0) {
      const amounts = historicalExpenses.map((e) => e.amount);
      const mean = amounts.reduce((s, v) => s + v, 0) / amounts.length;
      const variance =
        amounts.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / amounts.length;
      const stdDev = Math.sqrt(variance);
      const threshold = mean + 1.75 * stdDev;

      for (const exp of currentExpenses) {
        if (exp.amount > threshold && exp.amount >= mean * 2) {
          anomalies.push({
            id: `tx-${String(exp._id)}`,
            type: 'TRANSACTION_OUTLIER',
            title: exp.title,
            category: exp.category,
            amount: roundMoney(exp.amount),
            baselineAmount: roundMoney(mean),
            severity: exp.amount > mean + 2.5 * stdDev ? 'HIGH' : 'MEDIUM',
            reason: `Unusually large single expense (${Math.round(exp.amount / Math.max(1, mean))}x your average transaction).`,
          });
        }
      }
    }

    const activeDays = Math.max(1, dailyReport.length);
    return {
      totalThisMonth,
      totalPrevMonth,
      momChangePercent,
      monthlyAverageTotal,
      avgDailySpend: roundMoney(totalThisMonth / activeDays),
      dailyReport,
      weeklyReport,
      monthlyReport,
      categoryComparison,
      topCategories,
      anomalies: anomalies.slice(0, 6),
    };
  }

  private buildSavingsPlanner(
    activeMonth: string,
    summary: {
      currentSalary: number;
      currentBankBalance: number;
      monthlySavingsTarget: number;
      totalMonthlyEmi: number;
      totalMonthlyBills: number;
      totalHomeAllowance: number;
      totalMonthExpenses: number;
      projectedMonthlySavings: number;
      savingsRatePercent: number;
    },
    savingsGoals: Array<{
      _id: unknown;
      title: string;
      targetAmount: number;
      savedAmount: number;
      targetDate?: string;
      priority: 'HIGH' | 'MEDIUM' | 'LOW';
      isEmergencyFund?: boolean;
    }>,
    avgExpenses: number,
  ) {
    const monthlySurplus = roundMoney(summary.projectedMonthlySavings);
    const essentialMonthlyNeed = roundMoney(
      summary.totalMonthlyEmi +
        summary.totalMonthlyBills +
        summary.totalHomeAllowance +
        Math.max(avgExpenses, summary.totalMonthExpenses),
    );
    const recommendedEmergencyMonths = 6;
    const emergencyTargetAmount = roundMoney(
      essentialMonthlyNeed * recommendedEmergencyMonths,
    );
    const emergencyGoalSaved = roundMoney(
      savingsGoals
        .filter(
          (g) =>
            g.isEmergencyFund ||
            g.title.toLowerCase().includes('emergency'),
        )
        .reduce((s, g) => s + g.savedAmount, 0),
    );
    const totalLiquidSafetyNet = roundMoney(
      Math.max(0, summary.currentBankBalance) + emergencyGoalSaved,
    );
    const liquidCoverageMonths =
      essentialMonthlyNeed > 0
        ? Math.round((totalLiquidSafetyNet / essentialMonthlyNeed) * 10) / 10
        : 0;

    const activeGoals = savingsGoals.filter((g) => g.savedAmount < g.targetAmount);
    const priorityWeight = (p: string) =>
      p === 'HIGH' ? 3 : p === 'MEDIUM' ? 2 : 1;
    const totalWeight = activeGoals.reduce(
      (s, g) => s + priorityWeight(g.priority),
      0,
    );

    const goals = savingsGoals.map((goal) => {
      const remainingAmount = Math.max(0, goal.targetAmount - goal.savedAmount);
      const weight = priorityWeight(goal.priority);
      const recommendedMonthlyAllocation =
        remainingAmount === 0 || monthlySurplus <= 0 || totalWeight === 0
          ? 0
          : roundMoney((monthlySurplus * weight) / totalWeight);

      let monthsToTargetDate: number | null = null;
      let requiredMonthlyContribution: number | null = null;
      if (goal.targetDate && /^\d{4}-\d{2}/.test(goal.targetDate)) {
        const targetMonth = goal.targetDate.slice(0, 7);
        monthsToTargetDate = Math.max(1, monthDiff(activeMonth, targetMonth));
        requiredMonthlyContribution =
          remainingAmount > 0
            ? roundMoney(remainingAmount / monthsToTargetDate)
            : 0;
      }

      const paceMonthly =
        recommendedMonthlyAllocation > 0
          ? recommendedMonthlyAllocation
          : Math.max(0, monthlySurplus);
      const predictedMonthsAtCurrentPace =
        remainingAmount === 0
          ? 0
          : paceMonthly > 0
            ? Math.ceil(remainingAmount / paceMonthly)
            : null;
      const predictedCompletionMonth =
        predictedMonthsAtCurrentPace !== null
          ? shiftMonth(activeMonth, predictedMonthsAtCurrentPace)
          : null;

      const onTrack =
        remainingAmount === 0
          ? true
          : requiredMonthlyContribution !== null
            ? paceMonthly >= requiredMonthlyContribution
            : paceMonthly > 0;

      return {
        id: String(goal._id),
        title: goal.title,
        priority: goal.priority,
        isEmergencyFund: Boolean(
          goal.isEmergencyFund || goal.title.toLowerCase().includes('emergency'),
        ),
        targetAmount: goal.targetAmount,
        savedAmount: goal.savedAmount,
        remainingAmount,
        targetDate: goal.targetDate || '',
        monthsToTargetDate,
        requiredMonthlyContribution,
        recommendedMonthlyAllocation,
        predictedMonthsAtCurrentPace,
        predictedCompletionMonth,
        onTrack,
      };
    });

    const recommendations: Array<{
      title: string;
      impactAmount: number;
      detail: string;
      priority: 'HIGH' | 'MEDIUM' | 'LOW';
    }> = [];

    if (liquidCoverageMonths < 3 && essentialMonthlyNeed > 0) {
      const gap = Math.max(0, essentialMonthlyNeed * 3 - totalLiquidSafetyNet);
      recommendations.push({
        title: 'Build 3-Month Core Emergency Buffer',
        impactAmount: roundMoney(gap),
        detail: `Your liquid safety net covers ${liquidCoverageMonths} months of obligations. Prioritize building ${roundMoney(gap)} toward a baseline 3-month cushion.`,
        priority: 'HIGH',
      });
    }
    if (summary.currentSalary > 0 && summary.savingsRatePercent < 20) {
      const target20 = roundMoney(summary.currentSalary * 0.2);
      const gap = Math.max(0, target20 - monthlySurplus);
      recommendations.push({
        title: 'Lift Monthly Savings Rate to 20%',
        impactAmount: gap,
        detail: `Your current projected savings rate is ${summary.savingsRatePercent}%. Trimming discretionary spend by ${gap} puts you on the 50/30/20 benchmark.`,
        priority: 'HIGH',
      });
    }
    if (summary.monthlySavingsTarget > 0 && monthlySurplus < summary.monthlySavingsTarget) {
      recommendations.push({
        title: 'Close Monthly Target Gap',
        impactAmount: roundMoney(summary.monthlySavingsTarget - monthlySurplus),
        detail: `Projected savings (${monthlySurplus}) are below your configured target (${summary.monthlySavingsTarget}).`,
        priority: 'MEDIUM',
      });
    }
    if (recommendations.length === 0 && monthlySurplus > 0) {
      recommendations.push({
        title: 'Automate Surplus Allocation',
        impactAmount: monthlySurplus,
        detail: `You have ${monthlySurplus} in projected surplus. Auto-sweep 70% into your highest-priority goal on salary day.`,
        priority: 'LOW',
      });
    }

    return {
      monthlySurplus,
      essentialMonthlyNeed,
      recommendedEmergencyMonths,
      emergencyTargetAmount,
      emergencyGoalSaved,
      totalLiquidSafetyNet,
      liquidCoverageMonths,
      goals,
      recommendations,
    };
  }

  private buildForecasting(
    activeMonth: string,
    salaryDay: number,
    summary: {
      currentSalary: number;
      salaryCreditedThisMonth?: boolean;
      expectedSalaryIncoming?: number;
      preSalaryEmiDue?: number;
      currentBankBalance: number;
      totalMonthlyEmi: number;
      pendingMonthlyEmi: number;
      totalMonthlyBills: number;
      pendingMonthlyBills: number;
      totalHomeAllowance: number;
      pendingHomeAllowance: number;
      totalMonthExpenses: number;
      projectedMonthlySavings: number;
    },
    emis: EmiDocument[],
    bills: Array<{ _id: unknown; title: string; dueDay: number; amount: number; paidCurrentMonth: boolean }>,
    homeAllowances: Array<{ _id: unknown; recipient: string; amount: number; sentThisMonth: boolean }>,
    avgMonthlyExpense: number,
    currentNetWorth: number,
    essentialMonthlyNeed: number,
  ) {
    const salaryCreditedThisMonth = Boolean(summary.salaryCreditedThisMonth);
    const expectedSalaryIncoming =
      summary.expectedSalaryIncoming ??
      (salaryCreditedThisMonth ? 0 : summary.currentSalary);

    const upcomingDeductions = [
      ...emis
        .filter((e) => e.active && !e.paidCurrentMonth && (e.remainingMonths ?? 0) > 0)
        .map((e) => ({
          id: String(e._id),
          type: 'EMI' as const,
          title: e.title,
          dueDay: e.dueDay,
          scheduleType: 'FIXED_DATE' as const,
          phase:
            !salaryCreditedThisMonth && e.dueDay <= salaryDay
              ? ('PRE_SALARY' as const)
              : ('POST_SALARY' as const),
          amount: e.monthlyAmount,
        })),
      ...bills
        .filter((b) => !b.paidCurrentMonth)
        .map((b) => ({
          id: String(b._id),
          type: 'BILL' as const,
          title: b.title,
          dueDay: b.dueDay > 0 ? b.dueDay : null,
          scheduleType: b.dueDay > 0 ? ('FIXED_DATE' as const) : ('FLEXIBLE' as const),
          phase:
            !salaryCreditedThisMonth && b.dueDay > 0 && b.dueDay <= salaryDay
              ? ('PRE_SALARY' as const)
              : ('POST_SALARY' as const),
          amount: b.amount,
        })),
      ...homeAllowances
        .filter((h) => !h.sentThisMonth)
        .map((h) => ({
          id: String(h._id),
          type: 'HOME' as const,
          title: h.recipient,
          dueDay: null,
          scheduleType: 'FLEXIBLE' as const,
          phase: 'POST_SALARY' as const,
          amount: h.amount,
        })),
    ].sort((a, b) => (a.dueDay ?? 99) - (b.dueDay ?? 99));

    const totalUpcomingDeductions = roundMoney(
      upcomingDeductions.reduce((s, d) => s + d.amount, 0),
    );
    const preSalaryDuesTotal = roundMoney(
      upcomingDeductions
        .filter((d) => d.phase === 'PRE_SALARY')
        .reduce((s, d) => s + d.amount, 0),
    );
    const postSalaryDuesTotal = roundMoney(
      totalUpcomingDeductions - preSalaryDuesTotal,
    );

    const baselineExpense = Math.max(
      avgMonthlyExpense,
      summary.totalMonthExpenses,
    );
    const expectedMonthlySavings = roundMoney(
      summary.currentSalary -
        (summary.totalMonthlyEmi +
          summary.totalMonthlyBills +
          summary.totalHomeAllowance +
          baselineExpense),
    );

    const availableWithExpectedSalary = roundMoney(
      summary.currentBankBalance + expectedSalaryIncoming,
    );
    const endOfCurrentMonthBalance = roundMoney(
      availableWithExpectedSalary - totalUpcomingDeductions,
    );
    const nextMonthBalance = roundMoney(
      endOfCurrentMonthBalance + expectedMonthlySavings,
    );

    // 12-month forward projection factoring in EMIs that finish!
    const projections: Array<{
      horizonMonth: number;
      month: string;
      projectedBalance: number;
      projectedNetWorth: number;
      projectedSavings: number;
      activeEmiOutflow: number;
      notes: string;
    }> = [];

    let runningBalance = endOfCurrentMonthBalance;
    let runningNetWorth = currentNetWorth;

    for (let m = 1; m <= 12; m++) {
      const targetMonth = shiftMonth(activeMonth, m);
      const activeEmisInMonth = emis.filter(
        (e) => e.active && (e.remainingMonths ?? 0) >= m,
      );
      const activeEmiOutflow = roundMoney(
        activeEmisInMonth.reduce((s, e) => s + e.monthlyAmount, 0),
      );
      const finishingEmis = emis.filter(
        (e) => e.active && (e.remainingMonths ?? 0) === m - 1 && m > 1,
      );
      const monthSavings = roundMoney(
        summary.currentSalary -
          (activeEmiOutflow +
            summary.totalMonthlyBills +
            summary.totalHomeAllowance +
            baselineExpense),
      );

      runningBalance = roundMoney(runningBalance + monthSavings);
      runningNetWorth = roundMoney(runningNetWorth + monthSavings + activeEmiOutflow * 0.7);

      projections.push({
        horizonMonth: m,
        month: targetMonth,
        projectedBalance: runningBalance,
        projectedNetWorth: runningNetWorth,
        projectedSavings: monthSavings,
        activeEmiOutflow,
        notes:
          finishingEmis.length > 0
            ? `${finishingEmis.map((e) => e.title).join(', ')} completes`
            : '',
      });
    }

    const lowBalanceWarnings: Array<{
      severity: 'CRITICAL' | 'WARNING';
      title: string;
      detail: string;
    }> = [];

    if (!salaryCreditedThisMonth && preSalaryDuesTotal > summary.currentBankBalance) {
      lowBalanceWarnings.push({
        severity: 'CRITICAL',
        title: `Pre-Salary Fixed Due Shortfall (On/Before Day ${salaryDay})`,
        detail: `Fixed dues before salary arrives (${preSalaryDuesTotal}) exceed your current balance (${summary.currentBankBalance}) by ${roundMoney(preSalaryDuesTotal - summary.currentBankBalance)}.`,
      });
    }

    if (availableWithExpectedSalary < totalUpcomingDeductions) {
      lowBalanceWarnings.push({
        severity: 'CRITICAL',
        title: salaryCreditedThisMonth
          ? 'Immediate Liquidity Shortfall Risk'
          : 'Post-Salary Liquidity Shortfall Risk',
        detail: salaryCreditedThisMonth
          ? `Upcoming unpaid dues (${totalUpcomingDeductions}) exceed your current bank balance (${summary.currentBankBalance}) by ${roundMoney(totalUpcomingDeductions - summary.currentBankBalance)}.`
          : `Even after adding expected salary (${expectedSalaryIncoming}), total upcoming dues (${totalUpcomingDeductions}) exceed available funds (${availableWithExpectedSalary}).`,
      });
    } else if (
      essentialMonthlyNeed > 0 &&
      endOfCurrentMonthBalance < essentialMonthlyNeed * 0.35
    ) {
      lowBalanceWarnings.push({
        severity: 'WARNING',
        title: 'Tight Post-Dues Buffer',
        detail: `After clearing remaining dues${!salaryCreditedThisMonth ? ' and crediting salary' : ''}, your end-of-month balance will be ${endOfCurrentMonthBalance}. Keep discretionary spending lean.`,
      });
    }

    if (expectedMonthlySavings < 0) {
      lowBalanceWarnings.push({
        severity: 'CRITICAL',
        title: 'Negative Monthly Cashflow Trend',
        detail: `Projected monthly commitments + expenses exceed salary by ${Math.abs(expectedMonthlySavings)}/month.`,
      });
    }

    return {
      salaryCreditedThisMonth,
      expectedSalaryIncoming,
      salaryCutoffDay: salaryDay,
      preSalaryDuesTotal,
      postSalaryDuesTotal,
      availableWithExpectedSalary,
      endOfCurrentMonthBalance,
      nextMonthBalance,
      upcomingDeductions,
      totalUpcomingDeductions,
      expectedMonthlySavings,
      avgMonthlyExpense: roundMoney(baselineExpense),
      lowBalanceWarnings,
      projections,
    };
  }

  async askAssistant(
    userId: string,
    dto: AskAssistantDto,
    ownerName?: string,
  ) {
    const [dashboard, intel, budget] = await Promise.all([
      this.financeService.getDashboard(userId, dto.month, ownerName),
      this.getIntelligence(userId, dto.month, ownerName),
      this.budgetService
        ? this.budgetService
            .getBudgetSummary(userId, dto.month, ownerName)
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    const sym = dashboard.profile.currencySymbol || '₹';
    const q = dto.question.trim().toLowerCase();
    const { summary } = dashboard;

    // Optional LLM call if GEMINI_API_KEY or OPENAI_API_KEY is configured
    const openAiKey = process.env.OPENAI_API_KEY?.trim();
    if (openAiKey) {
      try {
        const llmRes = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            temperature: 0.3,
            messages: [
              {
                role: 'system',
                content:
                  'You are Aurum Vault AI Financial Assistant. Answer concisely and practically using ONLY the user data JSON provided. Use exact currency symbols and numbers from the data.',
              },
              {
                role: 'user',
                content: `Question: ${dto.question}\n\nFinancial Data (${sym}): ${JSON.stringify(
                  {
                    month: intel.month,
                    summary,
                    netWorth: intel.netWorth,
                    topCategories: intel.analytics.topCategories,
                    anomalies: intel.analytics.anomalies,
                    forecasting: {
                      nextMonthBalance: intel.forecasting.nextMonthBalance,
                      totalUpcomingDeductions:
                        intel.forecasting.totalUpcomingDeductions,
                      lowBalanceWarnings: intel.forecasting.lowBalanceWarnings,
                    },
                    loans: intel.debtManager.loans.map((l) => ({
                      title: l.title,
                      monthlyAmount: l.monthlyAmount,
                      remainingMonths: l.remainingMonths,
                      estimatedPrincipalLeft: l.estimatedPrincipalLeft,
                    })),
                  },
                )}`,
              },
            ],
          }),
        });
        if (llmRes.ok) {
          const json = (await llmRes.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const content = json.choices?.[0]?.message?.content?.trim();
          if (content) {
            return {
              answer: content,
              highlights: this.buildHighlights(intel, sym),
              suggestedFollowUps: this.defaultFollowUps(),
              generatedAt: new Date().toISOString(),
            };
          }
        }
      } catch {
        // Fall through cleanly to local data-grounded engine
      }
    }

    // Deterministic data-grounded financial intelligence assistant
    const answer = this.generateGroundedAnswer(q, dashboard, intel, sym, budget);
    return {
      answer,
      highlights: this.buildHighlights(intel, sym),
      suggestedFollowUps: this.defaultFollowUps(),
      generatedAt: new Date().toISOString(),
    };
  }

  private buildHighlights(
    intel: Awaited<ReturnType<IntelligenceService['getIntelligence']>>,
    sym: string,
  ): string[] {
    return [
      `Net Worth: ${formatInrLike(intel.netWorth.netWorth, sym)}`,
      `Next Month Forecast: ${formatInrLike(intel.forecasting.nextMonthBalance, sym)}`,
      `Emergency Runway: ${intel.savingsPlanner.liquidCoverageMonths} mo`,
    ];
  }

  private defaultFollowUps(): string[] {
    return [
      'Give me my complete monthly financial summary',
      'How is my budget, daily allowance, and rollover looking?',
      'Where am I overspending or having anomalies?',
      'How can I improve my savings rate?',
      'Which EMI or debt should I pay off first?',
    ];
  }

  private generateGroundedAnswer(
    q: string,
    dashboard: Awaited<ReturnType<FinanceService['getDashboard']>>,
    intel: Awaited<ReturnType<IntelligenceService['getIntelligence']>>,
    sym: string,
    budget?: BudgetSummaryData | null,
  ): string {
    const { summary } = dashboard;
    const { netWorth, analytics, savingsPlanner, debtManager, forecasting } =
      intel;

    if (
      budget &&
      (q.includes('budget') ||
        q.includes('allowance') ||
        q.includes('rollover') ||
        q.includes('daily limit') ||
        q.includes('recommend'))
    ) {
      const alertLines =
        budget.notifications.length > 0
          ? budget.notifications
              .slice(0, 4)
              .map((n) => `• **${n.title}:** ${n.message}`)
              .join('\n')
          : '• No overspending notifications — you are within budget limits.';
      return [
        `**Advanced Budget & Allowance Snapshot (${budget.month})**`,
        `• **Monthly Budget:** ${formatInrLike(budget.monthly.effectiveBudget, sym)} (Base ${formatInrLike(budget.monthly.baseBudget, sym)} + Rollover ${formatInrLike(budget.monthly.rolloverAmount, sym)}) · **Spent:** ${formatInrLike(budget.monthly.actualSpent, sym)} (${budget.monthly.utilizationPercent}%)`,
        `• **Daily Spending Allowance:** ${formatInrLike(budget.dailyAllowance.safeDailyAllowance, sym)}/day remaining (${formatInrLike(budget.dailyAllowance.spentToday, sym)} spent today, ${budget.dailyAllowance.remainingDaysInMonth} day(s) left)`,
        `• **${budget.year} Yearly Budget:** ${formatInrLike(budget.yearly.actualSpentYtd, sym)} spent of ${formatInrLike(budget.yearly.effectiveYearlyBudget, sym)} (${budget.yearly.utilizationPercent}%)`,
        `• **Savings Rate:** ${budget.savingsTracking.actualSavingsPercent}% actual vs ${budget.savingsTracking.targetSavingsPercent}% target`,
        `• **Recommended Monthly Budget:** ${formatInrLike(budget.recommendation.recommendedMonthlyBudget, sym)} — ${budget.recommendation.rationale}`,
        '',
        '**Budget Alerts:**',
        alertLines,
      ].join('\n');
    }

    const topCatsText =
      analytics.topCategories.length > 0
        ? analytics.topCategories
            .map(
              (c) =>
                `• **${c.category}**: ${formatInrLike(c.currentAmount, sym)} (${c.sharePercent}% of spend${c.previousAmount > 0 ? `, ${c.changePercent >= 0 ? '+' : ''}${c.changePercent}% vs last month` : ''})`,
            )
            .join('\n')
        : '• No personal expenses logged for this month yet.';

    if (
      q.includes('unnecessary') ||
      q.includes('overspend') ||
      q.includes('anomal') ||
      q.includes('waste') ||
      q.includes('cut')
    ) {
      const anomalyLines =
        analytics.anomalies.length > 0
          ? analytics.anomalies
              .map(
                (a) =>
                  `• **${a.title}** (${formatInrLike(a.amount, sym)}): ${a.reason}`,
              )
              .join('\n')
          : '• No unusual spending spikes detected compared to your trailing months.';

      return [
        `**Spending & Anomaly Audit (${intel.month})**`,
        `Your personal expenses total **${formatInrLike(analytics.totalThisMonth, sym)}** (${analytics.momChangePercent >= 0 ? '+' : ''}${analytics.momChangePercent}% vs last month's ${formatInrLike(analytics.totalPrevMonth, sym)}).`,
        '',
        '**Highest Spending Categories:**',
        topCatsText,
        '',
        '**Detected Anomalies / Watchlist:**',
        anomalyLines,
        '',
        analytics.topCategories[0]
          ? `**Quick Win:** Trimming your top category (**${analytics.topCategories[0].category}**) by 20% would free up **${formatInrLike(analytics.topCategories[0].currentAmount * 0.2, sym)}/month** toward your savings goals.`
          : 'Log daily expenses regularly so I can detect category trends and outliers.',
      ].join('\n');
    }

    if (
      q.includes('net worth') ||
      q.includes('asset') ||
      q.includes('liabilit') ||
      q.includes('wealth')
    ) {
      return [
        `**Net Worth Snapshot (${intel.month})**`,
        `• **Net Worth:** ${formatInrLike(netWorth.netWorth, sym)} (${netWorth.monthlyGrowthAmount >= 0 ? '+' : ''}${formatInrLike(netWorth.monthlyGrowthAmount, sym)} / ${netWorth.monthlyGrowthPercent}% vs prior month)`,
        `• **Total Assets:** ${formatInrLike(netWorth.totalAssets, sym)} (Bank: ${formatInrLike(netWorth.bankBalance, sym)}, Tracked Assets: ${formatInrLike(netWorth.assetsTotal, sym)}, Receivables: ${formatInrLike(netWorth.receivables, sym)})`,
        `• **Total Liabilities:** ${formatInrLike(netWorth.totalLiabilities, sym)} (Outstanding EMIs: ${formatInrLike(netWorth.loanOutstanding, sym)}, Debt Owed: ${formatInrLike(netWorth.debtOwed, sym)})`,
        '',
        `In 12 months at your current pace, your projected net worth reaches **${formatInrLike(forecasting.projections[11]?.projectedNetWorth ?? netWorth.netWorth, sym)}**.`,
      ].join('\n');
    }

    if (
      q.includes('emi') ||
      q.includes('loan') ||
      q.includes('debt') ||
      q.includes('foreclos')
    ) {
      const sortedLoans = [...debtManager.loans].sort(
        (a, b) =>
          b.interestRateAnnual - a.interestRateAnnual ||
          a.estimatedPrincipalLeft - b.estimatedPrincipalLeft,
      );
      const topLoan = sortedLoans[0];
      return [
        `**Debt & EMI Intelligence (${intel.month})**`,
        `• **Total Monthly EMI:** ${formatInrLike(debtManager.totalMonthlyEmi, sym)} (${debtManager.debtToIncomePercent}% of salary)`,
        `• **Estimated Principal Remaining:** ${formatInrLike(debtManager.totalLoanOutstanding, sym)}`,
        `• **Personal Debts Owed:** ${formatInrLike(summary.totalDebtOwed, sym)}`,
        '',
        topLoan
          ? `**Priority Target:** **${topLoan.title}** (${topLoan.remainingMonths} months left, completes **${topLoan.predictedCompletionMonth}**). Adding **${formatInrLike(topLoan.earlyRepaymentScenarios[1]?.extraMonthly ?? 0, sym)}/mo** saves **${topLoan.earlyRepaymentScenarios[1]?.monthsSaved ?? 0} months**${topLoan.earlyRepaymentScenarios[1]?.interestSaved ? ` and ${formatInrLike(topLoan.earlyRepaymentScenarios[1].interestSaved, sym)} in interest` : ''}.`
          : 'You currently have no active EMIs.',
      ].join('\n');
    }

    if (
      q.includes('forecast') ||
      q.includes('next month') ||
      q.includes('afford') ||
      q.includes('balance') ||
      q.includes('upcoming') ||
      q.includes('bill')
    ) {
      const warningText =
        forecasting.lowBalanceWarnings.length > 0
          ? forecasting.lowBalanceWarnings
              .map((w) => `• **${w.title}:** ${w.detail}`)
              .join('\n')
          : '• No low-balance alerts — your current liquidity covers upcoming commitments.';
      return [
        `**Cashflow & Balance Forecast**`,
        `• **Current Bank Balance:** ${formatInrLike(summary.currentBankBalance, sym)}`,
        `• **Remaining Dues This Month:** ${formatInrLike(forecasting.totalUpcomingDeductions, sym)} (${forecasting.upcomingDeductions.length} items)`,
        `• **Projected End-of-Month Balance:** ${formatInrLike(forecasting.endOfCurrentMonthBalance, sym)}`,
        `• **Next Month Balance Prediction:** ${formatInrLike(forecasting.nextMonthBalance, sym)}`,
        `• **6-Month Projected Balance:** ${formatInrLike(forecasting.projections[5]?.projectedBalance ?? 0, sym)}`,
        '',
        '**Risk Check:**',
        warningText,
      ].join('\n');
    }

    if (
      q.includes('save') ||
      q.includes('saving') ||
      q.includes('goal') ||
      q.includes('emergency') ||
      q.includes('improve')
    ) {
      const recs = savingsPlanner.recommendations
        .map((r) => `• **${r.title}:** ${r.detail}`)
        .join('\n');
      return [
        `**Savings & Emergency Fund Plan**`,
        `• **Projected Monthly Savings:** ${formatInrLike(summary.projectedMonthlySavings, sym)} (${summary.savingsRatePercent}% savings rate)`,
        `• **Emergency Runway:** ${savingsPlanner.liquidCoverageMonths} months (Recommended 6-month target: ${formatInrLike(savingsPlanner.emergencyTargetAmount, sym)})`,
        `• **Total Saved Across Goals:** ${formatInrLike(summary.totalGoalSaved, sym)} of ${formatInrLike(summary.totalGoalTarget, sym)}`,
        '',
        '**Actionable Recommendations:**',
        recs,
      ].join('\n');
    }

    // Default comprehensive monthly financial summary & trends
    return [
      `**Aurum Vault Monthly Summary (${intel.month})**`,
      `• **Income & Liquidity:** Salary ${formatInrLike(summary.currentSalary, sym)} · Bank Balance ${formatInrLike(summary.currentBankBalance, sym)}`,
      `• **Total Outflow:** ${formatInrLike(summary.totalOutflow, sym)} (EMIs ${formatInrLike(summary.totalMonthlyEmi, sym)}, Bills ${formatInrLike(summary.totalMonthlyBills, sym)}, Home ${formatInrLike(summary.totalHomeAllowance, sym)}, Expenses ${formatInrLike(summary.totalMonthExpenses, sym)})`,
      `• **Projected Monthly Savings:** ${formatInrLike(summary.projectedMonthlySavings, sym)} (**${summary.savingsRatePercent}%** rate)`,
      `• **Net Worth:** ${formatInrLike(netWorth.netWorth, sym)} · **Next Month Forecast:** ${formatInrLike(forecasting.nextMonthBalance, sym)}`,
      '',
      '**Top Expense Categories:**',
      topCatsText,
      '',
      analytics.anomalies.length > 0
        ? `⚠️ **Alert:** ${analytics.anomalies[0].title} — ${analytics.anomalies[0].reason}`
        : `✅ **Status:** Spending is within normal range (${analytics.momChangePercent >= 0 ? '+' : ''}${analytics.momChangePercent}% MoM).`,
    ].join('\n');
  }
}
