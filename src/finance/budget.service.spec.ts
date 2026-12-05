import { describe, expect, it, vi } from 'vitest';
import { BudgetService } from './budget.service.js';

function createChainMock<T>(value: T) {
  return {
    sort: vi.fn().mockReturnThis(),
    exec: vi.fn().mockResolvedValue(value),
  };
}

describe('BudgetService', () => {
  it('computes monthly & yearly budgets, rollover, category limits, daily allowance, notifications, recommendations, and savings tracking', async () => {
    const dashboard = {
      month: '2026-12',
      profile: {
        currencySymbol: '₹',
        currentSalary: 80000,
        currentBankBalance: 60000,
        monthlySavingsTarget: 16000,
      },
      categories: [
        { name: 'Food', type: 'EXPENSE', icon: 'utensils', quickAmount: 150 },
        { name: 'Petrol', type: 'EXPENSE', icon: 'fuel', quickAmount: 200 },
        { name: 'Shopping', type: 'EXPENSE', icon: 'shopping', quickAmount: 0 },
      ],
      emis: [{ _id: 'e1', monthlyAmount: 10000, active: true }],
      bills: [{ _id: 'b1', amount: 5000 }],
      debts: [],
      homeAllowances: [{ _id: 'h1', amount: 5000 }],
      expenses: [
        {
          _id: 'exp-1',
          title: 'Lunch',
          category: 'Food',
          amount: 1200,
          date: '2026-12-05',
          month: '2026-12',
        },
        {
          _id: 'exp-2',
          title: 'Groceries',
          category: 'Food',
          amount: 5500,
          date: '2026-12-02',
          month: '2026-12',
        },
        {
          _id: 'exp-3',
          title: 'Fuel',
          category: 'Petrol',
          amount: 1000,
          date: '2026-12-03',
          month: '2026-12',
        },
      ],
      savingsGoals: [],
      summary: {
        currentSalary: 80000,
        currentBankBalance: 60000,
        monthlySavingsTarget: 16000,
        totalMonthlyEmi: 10000,
        totalMonthlyBills: 5000,
        totalHomeAllowance: 5000,
        totalMonthExpenses: 7700,
        expensesByCategory: { Food: 6700, Petrol: 1000, Shopping: 0 },
        totalOutflow: 27700,
        projectedMonthlySavings: 52300,
        savingsRatePercent: 65,
      },
    };

    const budgetDoc = {
      userId: 'user-1',
      monthlyBudget: 20000,
      yearlyBudget: 250000,
      rolloverEnabled: true,
      rolloverStartMonth: '2026-11',
      alertThresholdPercent: 80,
      savingsTargetPercent: 20,
      monthlyOverrides: [],
      categoryLimits: [
        { category: 'Food', monthlyLimit: 5000, rolloverEnabled: true },
        { category: 'Petrol', monthlyLimit: 3000, rolloverEnabled: true },
      ],
    };

    const multiMonthExpenses = [
      // Nov 2026: spent 15000 out of 20000 => 5000 rollover!
      // Nov Food spent 4000 out of 5000 => 1000 Food rollover (effective 6000)
      // Nov Petrol spent 2500 out of 3000 => 500 Petrol rollover (effective 3500)
      { _id: 'n1', category: 'Food', amount: 4000, date: '2026-11-10', month: '2026-11' },
      { _id: 'n2', category: 'Petrol', amount: 2500, date: '2026-11-15', month: '2026-11' },
      { _id: 'n3', category: 'Shopping', amount: 8500, date: '2026-11-20', month: '2026-11' },
      ...dashboard.expenses,
    ];

    const service = new BudgetService(
      { getDashboard: vi.fn().mockResolvedValue(dashboard) } as never,
      { findOne: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(budgetDoc) }) } as never,
      { find: vi.fn().mockReturnValue(createChainMock(multiMonthExpenses)) } as never,
    );

    const summary = await service.getBudgetSummary(
      'user-1',
      '2026-12',
      'Mohammed',
      '2026-12-05',
    );

    // Rollover & Monthly Budget
    expect(summary.monthly.baseBudget).toBe(20000);
    expect(summary.monthly.previousMonthSpent).toBe(15000);
    expect(summary.monthly.rolloverAmount).toBe(5000);
    expect(summary.monthly.effectiveBudget).toBe(25000);
    expect(summary.monthly.actualSpent).toBe(7700);
    expect(summary.monthly.remaining).toBe(17300);

    // Yearly Budget & Breakdown
    expect(summary.yearly.effectiveYearlyBudget).toBe(250000);
    expect(summary.yearly.isCustomYearly).toBe(true);
    expect(summary.yearly.actualSpentYtd).toBe(22700);
    expect(summary.yearly.monthlyBreakdown).toHaveLength(12);

    // Daily Allowance (Dec 5, 2026 => 27 remaining days including today)
    expect(summary.dailyAllowance.daysInMonth).toBe(31);
    expect(summary.dailyAllowance.remainingDaysInMonth).toBe(27);
    expect(summary.dailyAllowance.spentToday).toBe(1200);
    // Remaining start of today = 25000 - (7700 - 1200) = 18500; 18500 / 27 = 685
    expect(summary.dailyAllowance.dailyAllowanceForToday).toBe(685);
    expect(summary.dailyAllowance.todayRemaining).toBe(-515);
    expect(summary.dailyAllowance.safeDailyAllowance).toBe(Math.round(17300 / 27));

    // Category-wise comparison & Food overspending notification
    const food = summary.categories.find((c) => c.category === 'Food');
    expect(food).toBeDefined();
    expect(food?.rolloverAmount).toBe(1000);
    expect(food?.effectiveLimit).toBe(6000);
    expect(food?.actualSpent).toBe(6700);
    expect(food?.status).toBe('OVER_BUDGET');

    const foodOverAlert = summary.notifications.find(
      (n) => n.scope === 'CATEGORY' && n.category === 'Food',
    );
    expect(foodOverAlert?.severity).toBe('CRITICAL');
    expect(foodOverAlert?.overByAmount).toBe(700);

    const dailyAlert = summary.notifications.find((n) => n.scope === 'DAILY');
    expect(dailyAlert).toBeDefined();

    // Recommended Monthly Budget & Savings % Tracking
    expect(summary.recommendation.recommendedMonthlyBudget).toBeGreaterThan(0);
    expect(summary.recommendation.suggestedCategoryLimits).toHaveLength(3);
    expect(summary.savingsTracking.monthlyIncome).toBe(80000);
    expect(summary.savingsTracking.actualSavings).toBe(52300);
    expect(summary.savingsTracking.actualSavingsPercent).toBe(65.4);
    expect(summary.savingsTracking.onTrack).toBe(true);
    expect(summary.savingsTracking.monthlyTrend).toHaveLength(6);
  });

  it('caps recommended monthly budget when historical expenses exceed disposable income after savings target', async () => {
    const dashboard = {
      month: '2026-12',
      profile: {
        currencySymbol: '₹',
        currentSalary: 50000,
        currentBankBalance: 10000,
        monthlySavingsTarget: 10000,
      },
      categories: [{ name: 'Food', type: 'EXPENSE', icon: 'utensils', quickAmount: 0 }],
      emis: [{ _id: 'e1', monthlyAmount: 15000, active: true }],
      bills: [{ _id: 'b1', amount: 5000 }],
      debts: [],
      homeAllowances: [{ _id: 'h1', amount: 5000 }],
      expenses: [
        { _id: 'e1', title: 'Food', category: 'Food', amount: 22000, date: '2026-12-03', month: '2026-12' },
      ],
      savingsGoals: [],
      summary: {
        currentSalary: 50000,
        currentBankBalance: 10000,
        monthlySavingsTarget: 10000,
        totalMonthlyEmi: 15000,
        totalMonthlyBills: 5000,
        totalHomeAllowance: 5000,
        totalMonthExpenses: 22000,
        expensesByCategory: { Food: 22000 },
        totalOutflow: 47000,
        projectedMonthlySavings: 3000,
        savingsRatePercent: 6,
      },
    };

    const budgetDoc = {
      userId: 'user-1',
      monthlyBudget: 15000,
      yearlyBudget: 0,
      rolloverEnabled: false,
      rolloverStartMonth: '2026-12',
      alertThresholdPercent: 80,
      savingsTargetPercent: 20,
      monthlyOverrides: [],
      categoryLimits: [],
    };

    const service = new BudgetService(
      { getDashboard: vi.fn().mockResolvedValue(dashboard) } as never,
      { findOne: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(budgetDoc) }) } as never,
      {
        find: vi.fn().mockReturnValue(
          createChainMock([
            { _id: 'p1', category: 'Food', amount: 24000, date: '2026-11-10', month: '2026-11' },
            ...dashboard.expenses,
          ]),
        ),
      } as never,
    );

    const summary = await service.getBudgetSummary('user-1', '2026-12', 'Test', '2026-12-05');

    // Disposable after 25000 fixed = 25000; target savings 10000 => max safe discretionary = 15000
    expect(summary.recommendation.recommendedMonthlyBudget).toBe(15000);
    // Yearly derived = 15000 * 12 = 180000
    expect(summary.yearly.effectiveYearlyBudget).toBe(180000);
    expect(summary.yearly.isCustomYearly).toBe(false);
    // Monthly budget exceeded (22000 > 15000) & Savings below 20% (6% < 20%)
    expect(summary.monthly.status).toBe('OVER_BUDGET');
    expect(summary.notifications.some((n) => n.scope === 'MONTHLY' && n.severity === 'CRITICAL')).toBe(true);
    expect(summary.notifications.some((n) => n.scope === 'SAVINGS')).toBe(true);
  });
});
