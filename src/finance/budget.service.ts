import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
  SetMonthlyOverrideDto,
  SetCategoryLimitDto,
  UpsertBudgetDto,
} from './dto/finance.dto.js';
import { FinanceService } from './finance.service.js';
import {
  Budget,
  type BudgetDocument,
  Expense,
  type ExpenseDocument,
} from './schemas/finance.schemas.js';

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function daysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return 30;
  return new Date(y, m, 0).getDate();
}

function roundMoney(value: number): number {
  return Math.round(Number.isFinite(value) ? value : 0);
}

function roundPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 10) / 10;
}

export interface BudgetCategoryComparison {
  category: string;
  icon: string;
  baseLimit: number;
  rolloverAmount: number;
  effectiveLimit: number;
  rolloverEnabled: boolean;
  actualSpent: number;
  previousMonthSpent: number;
  remaining: number;
  utilizationPercent: number;
  yearlyLimit: number;
  yearlySpent: number;
  status: 'NO_LIMIT' | 'ON_TRACK' | 'NEAR_LIMIT' | 'OVER_BUDGET';
}

export interface BudgetNotification {
  id: string;
  scope: 'MONTHLY' | 'YEARLY' | 'CATEGORY' | 'DAILY' | 'SAVINGS';
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  title: string;
  message: string;
  category?: string;
  budgetAmount: number;
  actualAmount: number;
  overByAmount: number;
  utilizationPercent: number;
}

export interface YearlyMonthBreakdown {
  month: string;
  label: string;
  budget: number;
  actual: number;
  variance: number;
  utilizationPercent: number;
  isOverride: boolean;
}

export interface BudgetSummaryData {
  month: string;
  year: string;
  config: {
    monthlyBudget: number;
    yearlyBudget: number;
    rolloverEnabled: boolean;
    rolloverStartMonth: string;
    alertThresholdPercent: number;
    savingsTargetPercent: number;
    hasMonthOverride: boolean;
    monthOverrideAmount: number | null;
    monthlyOverrides: Array<{ month: string; monthlyBudget: number }>;
    categoryLimits: Array<{
      category: string;
      monthlyLimit: number;
      rolloverEnabled: boolean;
    }>;
  };
  monthly: {
    baseBudget: number;
    rolloverAmount: number;
    effectiveBudget: number;
    actualSpent: number;
    remaining: number;
    variance: number;
    utilizationPercent: number;
    status: 'UNSET' | 'ON_TRACK' | 'NEAR_LIMIT' | 'OVER_BUDGET';
    previousMonth: string;
    previousMonthBudget: number;
    previousMonthSpent: number;
    allocatedCategoryTotal: number;
    unallocatedBudget: number;
  };
  yearly: {
    year: string;
    configuredYearlyBudget: number;
    effectiveYearlyBudget: number;
    isCustomYearly: boolean;
    actualSpentYtd: number;
    remaining: number;
    variance: number;
    utilizationPercent: number;
    projectedYearEndSpend: number;
    monthsWithData: number;
    status: 'UNSET' | 'ON_TRACK' | 'NEAR_LIMIT' | 'OVER_BUDGET';
    monthlyBreakdown: YearlyMonthBreakdown[];
  };
  dailyAllowance: {
    daysInMonth: number;
    daysElapsed: number;
    remainingDaysInMonth: number;
    dailyBaseAllowance: number;
    dailyAllowanceForToday: number;
    safeDailyAllowance: number;
    spentToday: number;
    todayRemaining: number;
    expectedSpendToDate: number;
    paceDelta: number;
    paceStatus: 'UNSET' | 'AHEAD' | 'ON_PACE' | 'OVER_PACE';
  };
  categories: BudgetCategoryComparison[];
  notifications: BudgetNotification[];
  recommendation: {
    monthlyIncome: number;
    fixedCommitments: number;
    disposableAfterFixed: number;
    recommendedSavingsAmount: number;
    recommendedMonthlyBudget: number;
    recommendedYearlyBudget: number;
    historicalAvgExpense: number;
    rationale: string;
    suggestedCategoryLimits: Array<{
      category: string;
      suggestedLimit: number;
      historicalAvg: number;
    }>;
  };
  savingsTracking: {
    monthlyIncome: number;
    fixedCommitments: number;
    totalOutflow: number;
    actualSavings: number;
    actualSavingsPercent: number;
    budgetedSavings: number;
    budgetedSavingsPercent: number;
    targetSavingsPercent: number;
    targetSavingsAmount: number;
    savingsGap: number;
    onTrack: boolean;
    yearlyIncome: number;
    yearlyFixedCommitments: number;
    yearlyActualSavings: number;
    yearlySavingsPercent: number;
    monthlyTrend: Array<{
      month: string;
      income: number;
      outflow: number;
      expenses: number;
      savingsAmount: number;
      savingsPercent: number;
      targetPercent: number;
    }>;
  };
}

@Injectable()
export class BudgetService {
  constructor(
    private readonly financeService: FinanceService,
    @InjectModel(Budget.name)
    private readonly budgetModel: Model<BudgetDocument>,
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
  ) {}

  private currentMonthKey(): string {
    return new Date().toISOString().slice(0, 7);
  }

  private async getOrCreateBudget(userId: string, activeMonth: string) {
    let budget = await this.budgetModel.findOne({ userId }).exec();
    if (!budget) {
      budget = await this.budgetModel.create({
        userId,
        monthlyBudget: 0,
        yearlyBudget: 0,
        rolloverEnabled: true,
        rolloverStartMonth: activeMonth,
        alertThresholdPercent: 80,
        savingsTargetPercent: 20,
        monthlyOverrides: [],
        categoryLimits: [],
      });
    }
    return budget;
  }

  async upsertBudget(userId: string, dto: UpsertBudgetDto, month?: string) {
    const activeMonth = month || this.currentMonthKey();
    const existing = await this.getOrCreateBudget(userId, activeMonth);

    const updateFields: Record<string, unknown> = {};
    if (dto.monthlyBudget !== undefined) {
      updateFields.monthlyBudget = roundMoney(dto.monthlyBudget);
      if (!existing.rolloverStartMonth && dto.monthlyBudget > 0) {
        updateFields.rolloverStartMonth = activeMonth;
      }
    }
    if (dto.yearlyBudget !== undefined) {
      updateFields.yearlyBudget = roundMoney(dto.yearlyBudget);
    }
    if (dto.rolloverEnabled !== undefined) {
      updateFields.rolloverEnabled = dto.rolloverEnabled;
    }
    if (dto.rolloverStartMonth !== undefined) {
      updateFields.rolloverStartMonth = dto.rolloverStartMonth;
    }
    if (dto.alertThresholdPercent !== undefined) {
      updateFields.alertThresholdPercent = dto.alertThresholdPercent;
    }
    if (dto.savingsTargetPercent !== undefined) {
      updateFields.savingsTargetPercent = dto.savingsTargetPercent;
    }
    if (dto.categoryLimits !== undefined) {
      updateFields.categoryLimits = dto.categoryLimits
        .filter((item) => item.category.trim().length > 0)
        .map((item) => ({
          category: item.category.trim(),
          monthlyLimit: roundMoney(item.monthlyLimit),
          rolloverEnabled: item.rolloverEnabled ?? true,
        }));
    }
    if (dto.monthlyOverrides !== undefined) {
      updateFields.monthlyOverrides = dto.monthlyOverrides.map((o) => ({
        month: o.month,
        monthlyBudget: roundMoney(o.monthlyBudget),
      }));
    }

    await this.budgetModel
      .findOneAndUpdate({ userId }, { $set: updateFields }, { new: true })
      .exec();

    return this.getBudgetSummary(userId, activeMonth);
  }

  async setCategoryLimit(
    userId: string,
    dto: SetCategoryLimitDto,
    month?: string,
  ) {
    const activeMonth = month || this.currentMonthKey();
    const budget = await this.getOrCreateBudget(userId, activeMonth);
    const catName = dto.category.trim();
    const current = Array.isArray(budget.categoryLimits)
      ? [...budget.categoryLimits]
      : [];

    const idx = current.findIndex(
      (c) => c.category.toLowerCase() === catName.toLowerCase(),
    );
    const nextItem = {
      category: catName,
      monthlyLimit: roundMoney(dto.monthlyLimit),
      rolloverEnabled:
        dto.rolloverEnabled ?? (idx >= 0 ? current[idx].rolloverEnabled : true),
    };

    if (idx >= 0) {
      if (nextItem.monthlyLimit <= 0) {
        current.splice(idx, 1);
      } else {
        current[idx] = nextItem;
      }
    } else if (nextItem.monthlyLimit > 0) {
      current.push(nextItem);
    }

    budget.categoryLimits = current;
    await budget.save();
    return this.getBudgetSummary(userId, activeMonth);
  }

  async setMonthlyOverride(userId: string, dto: SetMonthlyOverrideDto) {
    const budget = await this.getOrCreateBudget(userId, dto.month);
    const current = Array.isArray(budget.monthlyOverrides)
      ? [...budget.monthlyOverrides]
      : [];
    const idx = current.findIndex((o) => o.month === dto.month);
    const cleanAmount = roundMoney(dto.monthlyBudget);

    if (idx >= 0) {
      current[idx] = { month: dto.month, monthlyBudget: cleanAmount };
    } else {
      current.push({ month: dto.month, monthlyBudget: cleanAmount });
    }

    budget.monthlyOverrides = current.sort((a, b) =>
      a.month.localeCompare(b.month),
    );
    await budget.save();
    return this.getBudgetSummary(userId, dto.month);
  }

  async clearMonthlyOverride(userId: string, month: string) {
    const budget = await this.getOrCreateBudget(userId, month);
    const current = Array.isArray(budget.monthlyOverrides)
      ? budget.monthlyOverrides
      : [];
    budget.monthlyOverrides = current.filter((o) => o.month !== month);
    await budget.save();
    return this.getBudgetSummary(userId, month);
  }

  async applyRecommendedBudget(
    userId: string,
    month?: string,
    includeCategories = true,
  ) {
    const activeMonth = month || this.currentMonthKey();
    const summary = await this.getBudgetSummary(userId, activeMonth);
    const { recommendation } = summary;

    const categoryLimits = includeCategories
      ? recommendation.suggestedCategoryLimits
          .filter((c) => c.suggestedLimit > 0)
          .map((c) => ({
            category: c.category,
            monthlyLimit: c.suggestedLimit,
            rolloverEnabled: true,
          }))
      : undefined;

    return this.upsertBudget(
      userId,
      {
        monthlyBudget: recommendation.recommendedMonthlyBudget,
        yearlyBudget:
          summary.config.yearlyBudget > 0
            ? summary.config.yearlyBudget
            : recommendation.recommendedYearlyBudget,
        rolloverStartMonth:
          summary.config.rolloverStartMonth || activeMonth,
        ...(categoryLimits ? { categoryLimits } : {}),
      },
      activeMonth,
    );
  }

  async getBudgetSummary(
    userId: string,
    month?: string,
    ownerName?: string,
    asOfDate?: string,
  ): Promise<BudgetSummaryData> {
    const dashboard = await this.financeService.getDashboard(
      userId,
      month,
      ownerName,
    );
    const activeMonth = dashboard.month;
    const activeYear = activeMonth.slice(0, 4);
    const prevMonth = shiftMonth(activeMonth, -1);

    const trailingMonths = Array.from({ length: 6 }, (_, i) =>
      shiftMonth(activeMonth, -(5 - i)),
    );
    const yearMonths = Array.from(
      { length: 12 },
      (_, idx) => `${activeYear}-${String(idx + 1).padStart(2, '0')}`,
    );
    const queryMonths = Array.from(
      new Set([...yearMonths, ...trailingMonths, prevMonth, activeMonth]),
    );

    const [budgetDoc, multiMonthExpenses] = await Promise.all([
      this.getOrCreateBudget(userId, activeMonth),
      this.expenseModel
        .find({ userId, month: { $in: queryMonths } })
        .sort({ date: -1, createdAt: -1 })
        .exec(),
    ]);

    const { categories, summary, expenses: currentMonthExpenses } = dashboard;
    const alertThreshold = budgetDoc.alertThresholdPercent || 80;
    const savingsTargetPercent =
      budgetDoc.savingsTargetPercent !== undefined
        ? budgetDoc.savingsTargetPercent
        : 20;

    const overridesList = Array.isArray(budgetDoc.monthlyOverrides)
      ? budgetDoc.monthlyOverrides
      : [];
    const overrideMap = new Map<string, number>(
      overridesList.map((o) => [o.month, o.monthlyBudget]),
    );

    const baseBudgetForMonth = (m: string): number =>
      overrideMap.has(m)
        ? Number(overrideMap.get(m) ?? 0)
        : Number(budgetDoc.monthlyBudget || 0);

    // Aggregate expenses by month & by category
    const spendByMonth = new Map<string, number>();
    const catSpendByMonth = new Map<string, Map<string, number>>();
    const yearlyCatSpend = new Map<string, number>();

    for (const exp of multiMonthExpenses) {
      spendByMonth.set(
        exp.month,
        (spendByMonth.get(exp.month) ?? 0) + exp.amount,
      );

      const mCat = catSpendByMonth.get(exp.month) ?? new Map<string, number>();
      mCat.set(exp.category, (mCat.get(exp.category) ?? 0) + exp.amount);
      catSpendByMonth.set(exp.month, mCat);

      if (exp.month.startsWith(`${activeYear}-`)) {
        yearlyCatSpend.set(
          exp.category,
          (yearlyCatSpend.get(exp.category) ?? 0) + exp.amount,
        );
      }
    }

    const baseMonthlyBudget = roundMoney(baseBudgetForMonth(activeMonth));
    const prevMonthBudget = roundMoney(baseBudgetForMonth(prevMonth));
    const prevMonthSpent = roundMoney(spendByMonth.get(prevMonth) ?? 0);
    const actualMonthSpent = roundMoney(summary.totalMonthExpenses);

    const rolloverStart = budgetDoc.rolloverStartMonth || '';
    const canRolloverOverall = Boolean(
      budgetDoc.rolloverEnabled &&
        prevMonthBudget > 0 &&
        (prevMonthSpent > 0 ||
          overrideMap.has(prevMonth) ||
          (rolloverStart !== '' && rolloverStart <= prevMonth)),
    );
    const rolloverAmount = canRolloverOverall
      ? Math.max(0, roundMoney(prevMonthBudget - prevMonthSpent))
      : 0;
    const effectiveMonthlyBudget = roundMoney(
      baseMonthlyBudget + rolloverAmount,
    );
    const monthlyRemaining = roundMoney(
      effectiveMonthlyBudget - actualMonthSpent,
    );
    const monthlyUtilization =
      effectiveMonthlyBudget > 0
        ? Math.round((actualMonthSpent / effectiveMonthlyBudget) * 100)
        : 0;

    const monthlyStatus: BudgetSummaryData['monthly']['status'] =
      effectiveMonthlyBudget <= 0
        ? 'UNSET'
        : actualMonthSpent > effectiveMonthlyBudget
          ? 'OVER_BUDGET'
          : monthlyUtilization >= alertThreshold
            ? 'NEAR_LIMIT'
            : 'ON_TRACK';

    // Category-wise limits & comparison
    const expenseCategories = categories.filter((c) => c.type === 'EXPENSE');
    const iconByCat = new Map(expenseCategories.map((c) => [c.name, c.icon]));
    const configuredLimits = Array.isArray(budgetDoc.categoryLimits)
      ? budgetDoc.categoryLimits
      : [];
    const limitMap = new Map(
      configuredLimits.map((c) => [
        c.category.toLowerCase(),
        {
          category: c.category,
          monthlyLimit: c.monthlyLimit,
          rolloverEnabled: c.rolloverEnabled ?? true,
        },
      ]),
    );

    const activeCatSpend =
      catSpendByMonth.get(activeMonth) ?? new Map<string, number>();
    const prevCatSpend =
      catSpendByMonth.get(prevMonth) ?? new Map<string, number>();

    const allCategoryNames = Array.from(
      new Set([
        ...expenseCategories.map((c) => c.name),
        ...configuredLimits.map((c) => c.category),
        ...Array.from(activeCatSpend.keys()),
      ]),
    );

    const categoryComparisons: BudgetCategoryComparison[] = allCategoryNames
      .map((name) => {
        const limitEntry = limitMap.get(name.toLowerCase());
        const baseLimit = roundMoney(limitEntry?.monthlyLimit ?? 0);
        const catRolloverEnabled = limitEntry?.rolloverEnabled ?? true;
        const prevCatSpentVal = roundMoney(prevCatSpend.get(name) ?? 0);
        const curCatSpentVal = roundMoney(activeCatSpend.get(name) ?? 0);
        const yearlyCatSpentVal = roundMoney(yearlyCatSpend.get(name) ?? 0);

        const canRolloverCat = Boolean(
          budgetDoc.rolloverEnabled &&
            catRolloverEnabled &&
            baseLimit > 0 &&
            (prevCatSpentVal > 0 ||
              (rolloverStart !== '' && rolloverStart <= prevMonth)),
        );
        const catRollover = canRolloverCat
          ? Math.max(0, roundMoney(baseLimit - prevCatSpentVal))
          : 0;
        const effectiveLimit = roundMoney(baseLimit + catRollover);
        const remaining = roundMoney(effectiveLimit - curCatSpentVal);
        const utilizationPercent =
          effectiveLimit > 0
            ? Math.round((curCatSpentVal / effectiveLimit) * 100)
            : 0;

        let status: BudgetCategoryComparison['status'] = 'NO_LIMIT';
        if (effectiveLimit > 0) {
          if (curCatSpentVal > effectiveLimit) {
            status = 'OVER_BUDGET';
          } else if (utilizationPercent >= alertThreshold) {
            status = 'NEAR_LIMIT';
          } else {
            status = 'ON_TRACK';
          }
        }

        return {
          category: name,
          icon: iconByCat.get(name) || 'tag',
          baseLimit,
          rolloverAmount: catRollover,
          effectiveLimit,
          rolloverEnabled: catRolloverEnabled,
          actualSpent: curCatSpentVal,
          previousMonthSpent: prevCatSpentVal,
          remaining,
          utilizationPercent,
          yearlyLimit: roundMoney(baseLimit * 12),
          yearlySpent: yearlyCatSpentVal,
          status,
        };
      })
      .sort((a, b) => {
        if (b.effectiveLimit > 0 !== a.effectiveLimit > 0) {
          return Number(b.effectiveLimit > 0) - Number(a.effectiveLimit > 0);
        }
        return b.actualSpent - a.actualSpent || b.effectiveLimit - a.effectiveLimit;
      });

    const allocatedCategoryTotal = roundMoney(
      categoryComparisons.reduce((s, c) => s + c.baseLimit, 0),
    );
    const unallocatedBudget = roundMoney(
      baseMonthlyBudget - allocatedCategoryTotal,
    );

    // Yearly budget & 12-month breakdown
    const monthlyBreakdown: YearlyMonthBreakdown[] = yearMonths.map((m, i) => {
      const budgetVal = roundMoney(baseBudgetForMonth(m));
      const actualVal = roundMoney(spendByMonth.get(m) ?? 0);
      return {
        month: m,
        label: MONTH_SHORT_NAMES[i] ?? m.slice(5),
        budget: budgetVal,
        actual: actualVal,
        variance: roundMoney(budgetVal - actualVal),
        utilizationPercent:
          budgetVal > 0 ? Math.round((actualVal / budgetVal) * 100) : 0,
        isOverride: overrideMap.has(m),
      };
    });

    const configuredYearlyBudget = roundMoney(budgetDoc.yearlyBudget || 0);
    const summedMonthlyBudgets = roundMoney(
      monthlyBreakdown.reduce((s, m) => s + m.budget, 0),
    );
    const effectiveYearlyBudget =
      configuredYearlyBudget > 0 ? configuredYearlyBudget : summedMonthlyBudgets;
    const actualSpentYtd = roundMoney(
      monthlyBreakdown.reduce((s, m) => s + m.actual, 0),
    );
    const monthsWithData = monthlyBreakdown.filter((m) => m.actual > 0).length;
    const projectedYearEndSpend =
      monthsWithData > 0
        ? roundMoney((actualSpentYtd / monthsWithData) * 12)
        : 0;
    const yearlyRemaining = roundMoney(effectiveYearlyBudget - actualSpentYtd);
    const yearlyUtilization =
      effectiveYearlyBudget > 0
        ? Math.round((actualSpentYtd / effectiveYearlyBudget) * 100)
        : 0;

    const yearlyStatus: BudgetSummaryData['yearly']['status'] =
      effectiveYearlyBudget <= 0
        ? 'UNSET'
        : actualSpentYtd > effectiveYearlyBudget
          ? 'OVER_BUDGET'
          : yearlyUtilization >= alertThreshold
            ? 'NEAR_LIMIT'
            : 'ON_TRACK';

    // Daily Spending Allowance
    const todayIso = asOfDate || new Date().toISOString().slice(0, 10);
    const currentCalendarMonth = todayIso.slice(0, 7);
    const totalDays = daysInMonth(activeMonth);
    let daysElapsed = totalDays;
    let remainingDaysInMonth = 0;
    let spentToday = 0;

    if (activeMonth === currentCalendarMonth) {
      const todayDay = Math.min(
        totalDays,
        Math.max(1, Number(todayIso.slice(8, 10)) || 1),
      );
      daysElapsed = todayDay;
      remainingDaysInMonth = Math.max(1, totalDays - todayDay + 1);
      spentToday = roundMoney(
        currentMonthExpenses
          .filter((e) => e.date === todayIso)
          .reduce((s, e) => s + e.amount, 0),
      );
    } else if (activeMonth > currentCalendarMonth) {
      daysElapsed = 0;
      remainingDaysInMonth = totalDays;
      spentToday = 0;
    }

    const dailyBaseAllowance =
      effectiveMonthlyBudget > 0
        ? roundMoney(effectiveMonthlyBudget / totalDays)
        : 0;
    const spentBeforeToday = Math.max(0, actualMonthSpent - spentToday);
    const remainingStartOfToday = Math.max(
      0,
      effectiveMonthlyBudget - spentBeforeToday,
    );
    const dailyAllowanceForToday =
      effectiveMonthlyBudget > 0 && remainingDaysInMonth > 0
        ? roundMoney(remainingStartOfToday / remainingDaysInMonth)
        : 0;
    const safeDailyAllowance =
      effectiveMonthlyBudget > 0 && remainingDaysInMonth > 0
        ? Math.max(0, roundMoney(monthlyRemaining / remainingDaysInMonth))
        : 0;
    const todayRemaining = roundMoney(dailyAllowanceForToday - spentToday);
    const expectedSpendToDate =
      effectiveMonthlyBudget > 0
        ? roundMoney((effectiveMonthlyBudget * daysElapsed) / totalDays)
        : 0;
    const paceDelta = roundMoney(actualMonthSpent - expectedSpendToDate);
    let paceStatus: BudgetSummaryData['dailyAllowance']['paceStatus'] = 'UNSET';
    if (effectiveMonthlyBudget > 0) {
      if (actualMonthSpent > expectedSpendToDate * 1.05) {
        paceStatus = 'OVER_PACE';
      } else if (actualMonthSpent < expectedSpendToDate * 0.85) {
        paceStatus = 'AHEAD';
      } else {
        paceStatus = 'ON_PACE';
      }
    }

    // Savings Percentage Tracking
    const monthlyIncome = roundMoney(summary.currentSalary);
    const fixedCommitments = roundMoney(
      summary.totalMonthlyEmi +
        summary.totalMonthlyBills +
        summary.totalHomeAllowance,
    );
    const totalOutflow = roundMoney(fixedCommitments + actualMonthSpent);
    const actualSavings = roundMoney(monthlyIncome - totalOutflow);
    const actualSavingsPercent =
      monthlyIncome > 0 ? roundPercent((actualSavings / monthlyIncome) * 100) : 0;

    const budgetedSavings =
      effectiveMonthlyBudget > 0
        ? roundMoney(monthlyIncome - (fixedCommitments + effectiveMonthlyBudget))
        : actualSavings;
    const budgetedSavingsPercent =
      monthlyIncome > 0
        ? roundPercent((budgetedSavings / monthlyIncome) * 100)
        : 0;

    const targetSavingsAmount = Math.max(
      roundMoney(summary.monthlySavingsTarget || 0),
      roundMoney((monthlyIncome * savingsTargetPercent) / 100),
    );
    const savingsGap = roundMoney(actualSavings - targetSavingsAmount);
    const savingsOnTrack =
      monthlyIncome > 0 ? actualSavings >= targetSavingsAmount : true;

    const yearlyIncome = roundMoney(monthlyIncome * 12);
    const yearlyFixedCommitments = roundMoney(fixedCommitments * 12);
    const yearlyActualSavings = roundMoney(
      yearlyIncome - (yearlyFixedCommitments + actualSpentYtd),
    );
    const yearlySavingsPercent =
      yearlyIncome > 0
        ? roundPercent((yearlyActualSavings / yearlyIncome) * 100)
        : 0;

    const monthlyTrend = trailingMonths.map((m) => {
      const mExp = roundMoney(spendByMonth.get(m) ?? 0);
      const mOutflow = roundMoney(fixedCommitments + mExp);
      const mSavings = roundMoney(monthlyIncome - mOutflow);
      const mPct =
        monthlyIncome > 0 ? roundPercent((mSavings / monthlyIncome) * 100) : 0;
      return {
        month: m,
        income: monthlyIncome,
        outflow: mOutflow,
        expenses: mExp,
        savingsAmount: mSavings,
        savingsPercent: mPct,
        targetPercent: savingsTargetPercent,
      };
    });

    // Recommended Monthly Budget
    const priorNonZeroMonths = trailingMonths
      .slice(0, -1)
      .map((m) => spendByMonth.get(m) ?? 0)
      .filter((v) => v > 0);
    const historicalAvgExpense =
      priorNonZeroMonths.length > 0
        ? roundMoney(
            priorNonZeroMonths.reduce((s, v) => s + v, 0) /
              priorNonZeroMonths.length,
          )
        : actualMonthSpent;

    const disposableAfterFixed = Math.max(0, roundMoney(monthlyIncome - fixedCommitments));
    const maxSafeDiscretionary = Math.max(
      0,
      roundMoney(disposableAfterFixed - targetSavingsAmount),
    );

    let recommendedMonthlyBudget = 0;
    let rationale = '';
    if (monthlyIncome > 0) {
      if (historicalAvgExpense > 0 && historicalAvgExpense <= maxSafeDiscretionary) {
        recommendedMonthlyBudget = roundMoney(
          Math.min(maxSafeDiscretionary, historicalAvgExpense * 1.05),
        );
        rationale = `Based on your ${priorNonZeroMonths.length || 1}-month expense average (${historicalAvgExpense}) plus a 5% buffer while preserving your ${savingsTargetPercent}% savings target (${targetSavingsAmount}/mo).`;
      } else if (historicalAvgExpense > maxSafeDiscretionary) {
        recommendedMonthlyBudget = maxSafeDiscretionary;
        rationale = `Capped at ${maxSafeDiscretionary}/mo after fixed commitments (${fixedCommitments}) and your ${savingsTargetPercent}% savings goal (${targetSavingsAmount}). Trimming ${roundMoney(historicalAvgExpense - maxSafeDiscretionary)}/mo vs historical spend keeps savings on track.`;
      } else {
        recommendedMonthlyBudget = maxSafeDiscretionary;
        rationale = `Leaves ${targetSavingsAmount}/mo (${savingsTargetPercent}%) for savings after covering fixed EMIs, bills, and home allowance (${fixedCommitments}).`;
      }
    } else if (historicalAvgExpense > 0) {
      recommendedMonthlyBudget = roundMoney(historicalAvgExpense * 0.9);
      rationale = `Set 10% below your trailing average expense (${historicalAvgExpense}) to build a monthly surplus. Add your salary in Profile for income-calibrated budgets.`;
    } else {
      rationale =
        'Add your monthly salary or log expenses to generate a tailored monthly budget recommendation.';
    }

    // Build suggested category limits proportional to historical/current spend
    const avgCatSpend = new Map<string, number>();
    for (const cat of allCategoryNames) {
      const vals = trailingMonths
        .slice(0, -1)
        .map((m) => catSpendByMonth.get(m)?.get(cat) ?? 0)
        .filter((v) => v > 0);
      const avg =
        vals.length > 0
          ? vals.reduce((s, v) => s + v, 0) / vals.length
          : activeCatSpend.get(cat) ?? 0;
      avgCatSpend.set(cat, roundMoney(avg));
    }

    const totalCatAvg = Array.from(avgCatSpend.values()).reduce(
      (s, v) => s + v,
      0,
    );
    const activeCatsForSuggestion =
      expenseCategories.length > 0
        ? expenseCategories.map((c) => c.name)
        : allCategoryNames;

    const suggestedCategoryLimits = activeCatsForSuggestion.map((cat) => {
      const hist = avgCatSpend.get(cat) ?? 0;
      let suggestedLimit = 0;
      if (recommendedMonthlyBudget > 0) {
        if (totalCatAvg > 0) {
          suggestedLimit = roundMoney(
            (hist / totalCatAvg) * recommendedMonthlyBudget,
          );
        } else if (activeCatsForSuggestion.length > 0) {
          suggestedLimit = roundMoney(
            recommendedMonthlyBudget / activeCatsForSuggestion.length,
          );
        }
      }
      return {
        category: cat,
        suggestedLimit,
        historicalAvg: hist,
      };
    });

    // Overspending Notifications
    const notifications: BudgetNotification[] = [];

    if (effectiveMonthlyBudget > 0) {
      if (actualMonthSpent > effectiveMonthlyBudget) {
        notifications.push({
          id: `monthly-over-${activeMonth}`,
          scope: 'MONTHLY',
          severity: 'CRITICAL',
          title: 'Monthly Budget Exceeded',
          message: `You have spent ${actualMonthSpent} against your ${effectiveMonthlyBudget} effective monthly budget (${monthlyUtilization}% used).`,
          budgetAmount: effectiveMonthlyBudget,
          actualAmount: actualMonthSpent,
          overByAmount: roundMoney(actualMonthSpent - effectiveMonthlyBudget),
          utilizationPercent: monthlyUtilization,
        });
      } else if (monthlyUtilization >= alertThreshold) {
        notifications.push({
          id: `monthly-warn-${activeMonth}`,
          scope: 'MONTHLY',
          severity: 'WARNING',
          title: 'Monthly Budget Nearing Limit',
          message: `${monthlyUtilization}% of your monthly budget is used with ${monthlyRemaining} remaining for the rest of ${activeMonth}.`,
          budgetAmount: effectiveMonthlyBudget,
          actualAmount: actualMonthSpent,
          overByAmount: 0,
          utilizationPercent: monthlyUtilization,
        });
      }
    }

    for (const cat of categoryComparisons) {
      if (cat.effectiveLimit <= 0) continue;
      if (cat.actualSpent > cat.effectiveLimit) {
        notifications.push({
          id: `cat-over-${cat.category}`,
          scope: 'CATEGORY',
          severity: 'CRITICAL',
          title: `${cat.category} Limit Exceeded`,
          message: `${cat.category} spending (${cat.actualSpent}) exceeded its ${cat.effectiveLimit} limit by ${roundMoney(cat.actualSpent - cat.effectiveLimit)}.`,
          category: cat.category,
          budgetAmount: cat.effectiveLimit,
          actualAmount: cat.actualSpent,
          overByAmount: roundMoney(cat.actualSpent - cat.effectiveLimit),
          utilizationPercent: cat.utilizationPercent,
        });
      } else if (cat.utilizationPercent >= alertThreshold) {
        notifications.push({
          id: `cat-warn-${cat.category}`,
          scope: 'CATEGORY',
          severity: 'WARNING',
          title: `${cat.category} Near Budget Cap`,
          message: `${cat.category} is at ${cat.utilizationPercent}% of its ${cat.effectiveLimit} limit (${cat.remaining} left).`,
          category: cat.category,
          budgetAmount: cat.effectiveLimit,
          actualAmount: cat.actualSpent,
          overByAmount: 0,
          utilizationPercent: cat.utilizationPercent,
        });
      }
    }

    if (
      activeMonth === currentCalendarMonth &&
      effectiveMonthlyBudget > 0 &&
      spentToday > dailyAllowanceForToday &&
      dailyAllowanceForToday > 0
    ) {
      notifications.push({
        id: `daily-over-${todayIso}`,
        scope: 'DAILY',
        severity: 'WARNING',
        title: "Today's Spending Allowance Exceeded",
        message: `Today's spend (${spentToday}) exceeded your daily allowance (${dailyAllowanceForToday}). Your adjusted safe daily allowance is now ${safeDailyAllowance}/day.`,
        budgetAmount: dailyAllowanceForToday,
        actualAmount: spentToday,
        overByAmount: roundMoney(spentToday - dailyAllowanceForToday),
        utilizationPercent: Math.round(
          (spentToday / dailyAllowanceForToday) * 100,
        ),
      });
    }

    if (effectiveYearlyBudget > 0) {
      if (actualSpentYtd > effectiveYearlyBudget) {
        notifications.push({
          id: `yearly-over-${activeYear}`,
          scope: 'YEARLY',
          severity: 'CRITICAL',
          title: `${activeYear} Annual Budget Exceeded`,
          message: `Year-to-date spending (${actualSpentYtd}) has surpassed your ${activeYear} budget (${effectiveYearlyBudget}).`,
          budgetAmount: effectiveYearlyBudget,
          actualAmount: actualSpentYtd,
          overByAmount: roundMoney(actualSpentYtd - effectiveYearlyBudget),
          utilizationPercent: yearlyUtilization,
        });
      } else if (
        projectedYearEndSpend > effectiveYearlyBudget &&
        monthsWithData >= 2
      ) {
        notifications.push({
          id: `yearly-pace-${activeYear}`,
          scope: 'YEARLY',
          severity: 'WARNING',
          title: `${activeYear} Annual Pace Above Budget`,
          message: `At your current monthly pace, annual spending projects to ${projectedYearEndSpend} vs your ${effectiveYearlyBudget} yearly budget.`,
          budgetAmount: effectiveYearlyBudget,
          actualAmount: projectedYearEndSpend,
          overByAmount: roundMoney(projectedYearEndSpend - effectiveYearlyBudget),
          utilizationPercent: Math.round(
            (projectedYearEndSpend / effectiveYearlyBudget) * 100,
          ),
        });
      }
    }

    if (monthlyIncome > 0 && !savingsOnTrack) {
      notifications.push({
        id: `savings-gap-${activeMonth}`,
        scope: 'SAVINGS',
        severity: actualSavings < 0 ? 'CRITICAL' : 'WARNING',
        title:
          actualSavings < 0
            ? 'Negative Monthly Savings Rate'
            : 'Savings Rate Below Target',
        message: `Current savings rate is ${actualSavingsPercent}% (${actualSavings}) vs your ${savingsTargetPercent}% goal (${targetSavingsAmount}).`,
        budgetAmount: targetSavingsAmount,
        actualAmount: actualSavings,
        overByAmount: Math.abs(savingsGap),
        utilizationPercent:
          targetSavingsAmount > 0
            ? Math.max(0, Math.round((actualSavings / targetSavingsAmount) * 100))
            : 0,
      });
    }

    notifications.sort((a, b) => {
      const rank = { CRITICAL: 0, WARNING: 1, INFO: 2 };
      return rank[a.severity] - rank[b.severity];
    });

    return {
      month: activeMonth,
      year: activeYear,
      config: {
        monthlyBudget: roundMoney(budgetDoc.monthlyBudget || 0),
        yearlyBudget: configuredYearlyBudget,
        rolloverEnabled: Boolean(budgetDoc.rolloverEnabled),
        rolloverStartMonth: rolloverStart,
        alertThresholdPercent: alertThreshold,
        savingsTargetPercent,
        hasMonthOverride: overrideMap.has(activeMonth),
        monthOverrideAmount: overrideMap.has(activeMonth)
          ? roundMoney(overrideMap.get(activeMonth) ?? 0)
          : null,
        monthlyOverrides: overridesList.map((o) => ({
          month: o.month,
          monthlyBudget: roundMoney(o.monthlyBudget),
        })),
        categoryLimits: configuredLimits.map((c) => ({
          category: c.category,
          monthlyLimit: roundMoney(c.monthlyLimit),
          rolloverEnabled: c.rolloverEnabled ?? true,
        })),
      },
      monthly: {
        baseBudget: baseMonthlyBudget,
        rolloverAmount,
        effectiveBudget: effectiveMonthlyBudget,
        actualSpent: actualMonthSpent,
        remaining: monthlyRemaining,
        variance: monthlyRemaining,
        utilizationPercent: monthlyUtilization,
        status: monthlyStatus,
        previousMonth: prevMonth,
        previousMonthBudget: prevMonthBudget,
        previousMonthSpent: prevMonthSpent,
        allocatedCategoryTotal,
        unallocatedBudget,
      },
      yearly: {
        year: activeYear,
        configuredYearlyBudget,
        effectiveYearlyBudget,
        isCustomYearly: configuredYearlyBudget > 0,
        actualSpentYtd,
        remaining: yearlyRemaining,
        variance: yearlyRemaining,
        utilizationPercent: yearlyUtilization,
        projectedYearEndSpend,
        monthsWithData,
        status: yearlyStatus,
        monthlyBreakdown,
      },
      dailyAllowance: {
        daysInMonth: totalDays,
        daysElapsed,
        remainingDaysInMonth,
        dailyBaseAllowance,
        dailyAllowanceForToday,
        safeDailyAllowance,
        spentToday,
        todayRemaining,
        expectedSpendToDate,
        paceDelta,
        paceStatus,
      },
      categories: categoryComparisons,
      notifications,
      recommendation: {
        monthlyIncome,
        fixedCommitments,
        disposableAfterFixed,
        recommendedSavingsAmount: targetSavingsAmount,
        recommendedMonthlyBudget,
        recommendedYearlyBudget: roundMoney(recommendedMonthlyBudget * 12),
        historicalAvgExpense,
        rationale,
        suggestedCategoryLimits,
      },
      savingsTracking: {
        monthlyIncome,
        fixedCommitments,
        totalOutflow,
        actualSavings,
        actualSavingsPercent,
        budgetedSavings,
        budgetedSavingsPercent,
        targetSavingsPercent: savingsTargetPercent,
        targetSavingsAmount,
        savingsGap,
        onTrack: savingsOnTrack,
        yearlyIncome,
        yearlyFixedCommitments,
        yearlyActualSavings,
        yearlySavingsPercent,
        monthlyTrend,
      },
    };
  }
}
