import { describe, expect, it, vi } from 'vitest';
import { IntelligenceService } from './intelligence.service.js';

function createChainMock<T>(value: T) {
  return {
    sort: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    exec: vi.fn().mockResolvedValue(value),
  };
}

describe('IntelligenceService', () => {
  it('computes net worth, anomalies, loan scenarios, forecast, and assistant summary', async () => {
    const dashboard = {
      month: '2026-12',
      profile: {
        currencySymbol: '₹',
        currentSalary: 80000,
        currentBankBalance: 50000,
        monthlySavingsTarget: 20000,
      },
      categories: [],
      emis: [
        {
          _id: 'emi-1',
          title: 'Bike Loan',
          lender: 'HDFC',
          monthlyAmount: 7000,
          totalMonths: 24,
          remainingMonths: 10,
          dueDay: 5,
          paidCurrentMonth: false,
          active: true,
          interestRateAnnual: 12,
          principalAmount: 150000,
          paymentHistory: [],
        },
      ],
      bills: [
        { _id: 'bill-1', title: 'Wifi', dueDay: 10, amount: 1000, paidCurrentMonth: false },
      ],
      debts: [],
      homeAllowances: [
        { _id: 'ha-1', recipient: 'Mom', amount: 7000, sentThisMonth: false },
      ],
      expenses: [
        {
          _id: 'exp-1',
          title: 'Fuel',
          category: 'Petrol',
          amount: 1200,
          date: '2026-12-03',
          month: '2026-12',
        },
        {
          _id: 'exp-2',
          title: 'Electronics Splurge',
          category: 'Shopping',
          amount: 14000,
          date: '2026-12-04',
          month: '2026-12',
        },
      ],
      savingsGoals: [
        {
          _id: 'goal-1',
          title: 'Emergency Fund',
          targetAmount: 150000,
          savedAmount: 30000,
          targetDate: '2027-06-01',
          priority: 'HIGH' as const,
          isEmergencyFund: true,
        },
      ],
      summary: {
        currentSalary: 80000,
        currentBankBalance: 50000,
        monthlySavingsTarget: 20000,
        totalMonthlyEmi: 7000,
        paidMonthlyEmi: 0,
        pendingMonthlyEmi: 7000,
        totalMonthlyBills: 1000,
        paidMonthlyBills: 0,
        pendingMonthlyBills: 1000,
        totalDebtOwed: 10000,
        totalDebtLent: 5000,
        totalHomeAllowance: 7000,
        sentHomeAllowance: 0,
        pendingHomeAllowance: 7000,
        totalMonthExpenses: 15200,
        expensesByCategory: { Petrol: 1200, Shopping: 14000 },
        totalOutflow: 30200,
        projectedMonthlySavings: 49800,
        savingsRatePercent: 62,
        totalGoalSaved: 30000,
        totalGoalTarget: 150000,
      },
    };

    const historicalExpenses = [
      { _id: 'h1', title: 'Fuel', category: 'Petrol', amount: 1000, date: '2026-10-05', month: '2026-10' },
      { _id: 'h2', title: 'Fuel', category: 'Petrol', amount: 1100, date: '2026-11-05', month: '2026-11' },
      { _id: 'h3', title: 'Shoes', category: 'Shopping', amount: 1500, date: '2026-11-12', month: '2026-11' },
      ...dashboard.expenses,
    ];

    const financeServiceMock = {
      getDashboard: vi.fn().mockResolvedValue(dashboard),
    };

    const assetModelMock = {
      find: vi.fn().mockReturnValue(
        createChainMock([
          { _id: 'a1', name: 'Mutual Fund', category: 'INVESTMENT', value: 120000 },
        ]),
      ),
    };

    const snapshotModelMock = {
      find: vi.fn().mockReturnValue(
        createChainMock([
          {
            month: '2026-11',
            bankBalance: 40000,
            assetsTotal: 100000,
            receivables: 5000,
            liabilitiesTotal: 80000,
            netWorth: 65000,
          },
        ]),
      ),
      findOneAndUpdate: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(null) }),
    };

    const expenseModelMock = {
      find: vi.fn().mockReturnValue(createChainMock(historicalExpenses)),
    };

    const service = new IntelligenceService(
      financeServiceMock as never,
      assetModelMock as never,
      snapshotModelMock as never,
      expenseModelMock as never,
    );

    const intel = await service.getIntelligence('user-1', '2026-12', 'Mohammed');

    // Total assets = 50000 bank + 120000 asset + 5000 receivables = 175000
    expect(intel.netWorth.totalAssets).toBe(175000);
    expect(intel.netWorth.netWorth).toBeLessThan(175000);
    expect(intel.netWorth.history.length).toBeGreaterThanOrEqual(2);

    // Anomaly detected on Shopping spike
    expect(intel.analytics.anomalies.length).toBeGreaterThan(0);
    expect(intel.analytics.topCategories[0].category).toBe('Shopping');

    // Loan scenarios & completion month
    expect(intel.debtManager.loans).toHaveLength(1);
    expect(intel.debtManager.loans[0].predictedCompletionMonth).toBe('2027-10');
    expect(intel.debtManager.loans[0].earlyRepaymentScenarios[3].monthsSaved).toBeGreaterThan(0);

    // 12-month forecast projections
    expect(intel.forecasting.projections).toHaveLength(12);
    expect(intel.forecasting.totalUpcomingDeductions).toBe(15000);

    // Assistant grounded response
    const assistantRes = await service.askAssistant(
      'user-1',
      { question: 'Where am I overspending?', month: '2026-12' },
      'Mohammed',
    );
    expect(assistantRes.answer).toContain('Shopping');
  });

  it('handles after-5th flexible salary case without false shortfall warnings when pre-salary EMI is covered', async () => {
    const dashboard = {
      month: '2026-12',
      profile: {
        currencySymbol: '₹',
        currentSalary: 25000,
        salaryDay: 5,
        salaryIsFlexible: true,
        currentBankBalance: 8202,
        monthlySavingsTarget: 2000,
      },
      categories: [],
      emis: [
        {
          _id: 'emi-bike',
          title: 'Bike',
          lender: 'HDFC',
          monthlyAmount: 7254,
          totalMonths: 24,
          remainingMonths: 12,
          dueDay: 5,
          paidCurrentMonth: false,
          active: true,
        },
      ],
      bills: [
        { _id: 'b1', title: 'Jio', dueDay: 15, amount: 299, paidCurrentMonth: false },
        { _id: 'b2', title: 'Wifi', dueDay: 30, amount: 494, paidCurrentMonth: false },
      ],
      debts: [],
      homeAllowances: [
        { _id: 'h1', recipient: 'Mom', amount: 7000, sentThisMonth: false },
      ],
      expenses: [],
      savingsGoals: [],
      summary: {
        currentSalary: 25000,
        salaryCreditedThisMonth: false,
        expectedSalaryIncoming: 25000,
        preSalaryEmiDue: 7254,
        currentBankBalance: 8202,
        monthlySavingsTarget: 2000,
        totalMonthlyEmi: 7254,
        paidMonthlyEmi: 0,
        pendingMonthlyEmi: 7254,
        totalMonthlyBills: 793,
        paidMonthlyBills: 0,
        pendingMonthlyBills: 793,
        totalDebtOwed: 0,
        totalDebtLent: 0,
        totalHomeAllowance: 7000,
        sentHomeAllowance: 0,
        pendingHomeAllowance: 7000,
        totalMonthExpenses: 0,
        expensesByCategory: {},
        totalOutflow: 15047,
        projectedMonthlySavings: 9953,
        savingsRatePercent: 40,
        totalGoalSaved: 0,
        totalGoalTarget: 0,
      },
    };

    const service = new IntelligenceService(
      { getDashboard: vi.fn().mockResolvedValue(dashboard) } as never,
      { find: vi.fn().mockReturnValue(createChainMock([])) } as never,
      {
        find: vi.fn().mockReturnValue(createChainMock([])),
        findOneAndUpdate: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(null) }),
      } as never,
      { find: vi.fn().mockReturnValue(createChainMock([])) } as never,
    );

    const intel = await service.getIntelligence('user-1', '2026-12', 'Mohammed');
    expect(intel.forecasting.preSalaryDuesTotal).toBe(7254);
    expect(intel.forecasting.availableWithExpectedSalary).toBe(33202);
    expect(intel.forecasting.endOfCurrentMonthBalance).toBe(18155);
    expect(
      intel.forecasting.lowBalanceWarnings.filter((w) => w.severity === 'CRITICAL'),
    ).toHaveLength(0);
  });
});
