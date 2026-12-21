import { describe, expect, it, vi } from 'vitest';
import { FinanceService } from './finance.service.js';

function createQueryMock<T>(value: T) {
  return {
    sort: vi.fn().mockReturnThis(),
    exec: vi.fn().mockResolvedValue(value),
  };
}

describe('FinanceService', () => {
  it('scopes all dashboard queries by userId and computes dynamic category totals accurately', async () => {
    const profile = {
      userId: 'user-1',
      ownerName: "Mohammed's Vault",
      currency: 'INR',
      currencySymbol: '₹',
      currentSalary: 75000,
      salaryDay: 1,
      currentBankBalance: 142500,
      monthlySavingsTarget: 22000,
    };

    const categories = [
      { name: 'Petrol', type: 'EXPENSE', icon: 'fuel', quickAmount: 200 },
      { name: 'Tea', type: 'EXPENSE', icon: 'coffee', quickAmount: 25 },
      { name: 'CustomGym', type: 'EXPENSE', icon: 'tag', quickAmount: 0 },
      { name: 'Utility', type: 'BILL', icon: 'zap', quickAmount: 0 },
    ];

    const categoryFind = vi.fn().mockReturnValue(createQueryMock(categories));
    const profileFindOne = vi
      .fn()
      .mockReturnValue({ exec: vi.fn().mockResolvedValue(profile) });
    const emiFind = vi.fn().mockReturnValue(
      createQueryMock([
        { monthlyAmount: 5800, paidCurrentMonth: true, active: true },
        { monthlyAmount: 4200, paidCurrentMonth: false, active: true },
      ]),
    );
    const billFind = vi.fn().mockReturnValue(
      createQueryMock([
        { amount: 11000, paidCurrentMonth: true },
        { amount: 1500, paidCurrentMonth: false },
      ]),
    );
    const debtFind = vi.fn().mockReturnValue(
      createQueryMock([
        { direction: 'OWED', status: 'ACTIVE', totalAmount: 18000, paidAmount: 6000 },
        { direction: 'LENT', status: 'ACTIVE', totalAmount: 5000, paidAmount: 2000 },
      ]),
    );
    const allowanceFind = vi.fn().mockReturnValue(
      createQueryMock([
        {
          recipient: 'Parents',
          amount: 15000,
          frequency: 'MONTHLY',
          intervalMonths: 1,
          month: '2026-01',
          sentMonths: ['2026-12'],
        },
        {
          recipient: 'Sister',
          amount: 3000,
          frequency: 'BI_MONTHLY',
          intervalMonths: 2,
          month: '2026-07',
          sentMonths: [],
        },
        {
          recipient: 'SkippedInDec',
          amount: 5000,
          frequency: 'BI_MONTHLY',
          intervalMonths: 2,
          month: '2026-11',
          sentMonths: [],
        },
        {
          recipient: 'Quarterly',
          amount: 2000,
          frequency: 'EVERY_3_MONTHS',
          intervalMonths: 3,
          month: '2026-06',
          sentMonths: [],
        },
      ]),
    );
    const expenseFind = vi.fn().mockReturnValue(
      createQueryMock([
        { category: 'Petrol', amount: 850 },
        { category: 'Tea', amount: 90 },
        { category: 'CustomGym', amount: 1200 },
      ]),
    );
    const goalFind = vi.fn().mockReturnValue(
      createQueryMock([{ savedAmount: 115000, targetAmount: 300000 }]),
    );

    const service = new FinanceService(
      { readyState: 1, name: 'savings_goal' } as never,
      { find: categoryFind } as never,
      { findOne: profileFindOne } as never,
      { find: emiFind } as never,
      { find: billFind } as never,
      { find: debtFind } as never,
      { find: allowanceFind } as never,
      { find: expenseFind } as never,
      { find: goalFind } as never,
    );

    const dashboard = await service.getDashboard('user-1', '2026-12', 'Mohammed');

    expect(categoryFind).toHaveBeenCalledWith({ userId: 'user-1' });
    expect(profileFindOne).toHaveBeenCalledWith({ userId: 'user-1' });
    expect(dashboard.categories).toHaveLength(4);
    expect(dashboard.summary.expensesByCategory.Petrol).toBe(850);
    expect(dashboard.summary.expensesByCategory.CustomGym).toBe(1200);
    expect(dashboard.summary.totalMonthExpenses).toBe(2140);
    expect(dashboard.summary.totalOutflow).toBe(41640);
    expect(dashboard.summary.salaryCreditedThisMonth).toBe(false);
    expect(dashboard.summary.expectedSalaryIncoming).toBe(75000);
    expect(dashboard.summary.projectedMonthlySavings).toBe(33360);
    expect(dashboard.summary.totalHomeAllowance).toBe(17000);
    expect(dashboard.summary.sentHomeAllowance).toBe(15000);
    expect(dashboard.homeAllowances).toHaveLength(2);
  });

  it('toggles salary credited for a month and adjusts bank balance', async () => {
    const saveMock = vi.fn().mockResolvedValue(undefined);
    const profileDoc = {
      userId: 'user-1',
      currentSalary: 25000,
      salaryDay: 5,
      salaryIsFlexible: true,
      salaryCreditedMonths: [] as string[],
      salaryCreditLogs: [] as Array<{ month: string; creditedDate: string; amount: number }>,
      currentBankBalance: 8202,
      save: saveMock,
    };

    const service = new FinanceService(
      { readyState: 1, name: 'savings_goal' } as never,
      {} as never,
      { findOne: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(profileDoc) }) } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await service.toggleSalaryCredited('user-1', '2026-12', true, 'Mohammed');
    expect(profileDoc.salaryCreditedMonths).toEqual(['2026-12']);
    expect(profileDoc.currentBankBalance).toBe(33202);

    await service.toggleSalaryCredited('user-1', '2026-12', true, 'Mohammed');
    expect(profileDoc.salaryCreditedMonths).toEqual([]);
    expect(profileDoc.currentBankBalance).toBe(8202);
  });

  it('restores bank balance when deleting or updating a deducted expense', async () => {
    let currentBankBalance = 8202;
    const profileUpdateOne = vi.fn().mockImplementation((_filter, update: { $set: { currentBankBalance: number } }) => {
      currentBankBalance = update.$set.currentBankBalance;
      return Promise.resolve({ modifiedCount: 1 });
    });

    const expensesStore = new Map<
      string,
      { _id: string; amount: number; deductedFromBalance: boolean }
    >();

    const expenseCreate = vi.fn().mockImplementation((doc: { amount: number; deductedFromBalance: boolean }) => {
      const id = `exp-${expensesStore.size + 1}`;
      const saved = { _id: id, ...doc };
      expensesStore.set(id, saved);
      return Promise.resolve(saved);
    });
    const expenseFindOne = vi.fn().mockImplementation(({ _id }: { _id: string }) => {
      const found = expensesStore.get(_id);
      return {
        exec: vi.fn().mockResolvedValue(found ? { ...found } : null),
      };
    });
    const expenseFindOneAndUpdate = vi
      .fn()
      .mockImplementation(({ _id }: { _id: string }, update: { $set: { amount?: number } }) => {
        const cur = expensesStore.get(_id);
        if (cur && update.$set.amount !== undefined) {
          cur.amount = update.$set.amount;
        }
        return { exec: vi.fn().mockResolvedValue(cur ?? null) };
      });
    const expenseFindOneAndDelete = vi.fn().mockImplementation(({ _id }: { _id: string }) => {
      expensesStore.delete(_id);
      return { exec: vi.fn().mockResolvedValue(null) };
    });

    const service = new FinanceService(
      { readyState: 1, name: 'savings_goal' } as never,
      {} as never,
      {
        findOne: vi.fn().mockImplementation(() => ({
          exec: vi.fn().mockResolvedValue({ userId: 'user-1', currentBankBalance }),
        })),
        updateOne: profileUpdateOne,
      } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {
        create: expenseCreate,
        findOne: expenseFindOne,
        findOneAndUpdate: expenseFindOneAndUpdate,
        findOneAndDelete: expenseFindOneAndDelete,
      } as never,
      {} as never,
    );

    const createdDeducted = await service.createExpense('user-1', {
      title: 'Wrong Tea',
      category: 'Tea',
      amount: 500,
      date: '2026-12-04',
      deductFromBalance: true,
    });
    expect(currentBankBalance).toBe(7702);

    await service.updateExpense('user-1', createdDeducted._id, { amount: 200 });
    expect(currentBankBalance).toBe(8002);

    const delRes = await service.deleteExpense('user-1', createdDeducted._id);
    expect(delRes.refundedAmount).toBe(200);
    expect(currentBankBalance).toBe(8202);

    const createdNonDeducted = await service.createExpense('user-1', {
      title: 'Cash Tea',
      category: 'Tea',
      amount: 100,
      date: '2026-12-04',
      deductFromBalance: false,
    });
    expect(currentBankBalance).toBe(8202);

    const delNonDeducted = await service.deleteExpense('user-1', createdNonDeducted._id);
    expect(delNonDeducted.refundedAmount).toBe(0);
    expect(currentBankBalance).toBe(8202);
  });

  it('credits, adjusts, and reverses bank balance for earnings such as UPI cashback and incentives', async () => {
    let currentBankBalance = 565;
    const profileUpdateOne = vi.fn().mockImplementation((_filter, update: { $set: { currentBankBalance: number } }) => {
      currentBankBalance = update.$set.currentBankBalance;
      return Promise.resolve({ modifiedCount: 1 });
    });

    const earningsStore = new Map<
      string,
      { _id: string; amount: number; creditedToBalance: boolean }
    >();

    const earningCreate = vi.fn().mockImplementation((doc: { amount: number; creditedToBalance: boolean }) => {
      const id = `earn-${earningsStore.size + 1}`;
      const saved = { _id: id, ...doc };
      earningsStore.set(id, saved);
      return Promise.resolve(saved);
    });
    const earningFindOne = vi.fn().mockImplementation(({ _id }: { _id: string }) => {
      const found = earningsStore.get(_id);
      return {
        exec: vi.fn().mockResolvedValue(found ? { ...found } : null),
      };
    });
    const earningFindOneAndUpdate = vi
      .fn()
      .mockImplementation(({ _id }: { _id: string }, update: { $set: { amount?: number } }) => {
        const cur = earningsStore.get(_id);
        if (cur && update.$set.amount !== undefined) {
          cur.amount = update.$set.amount;
        }
        return { exec: vi.fn().mockResolvedValue(cur ?? null) };
      });
    const earningFindOneAndDelete = vi.fn().mockImplementation(({ _id }: { _id: string }) => {
      earningsStore.delete(_id);
      return { exec: vi.fn().mockResolvedValue(null) };
    });

    const service = new FinanceService(
      { readyState: 1, name: 'savings_goal' } as never,
      {} as never,
      {
        findOne: vi.fn().mockImplementation(() => ({
          exec: vi.fn().mockResolvedValue({ userId: 'user-1', currentBankBalance }),
        })),
        updateOne: profileUpdateOne,
      } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      undefined,
      {
        create: earningCreate,
        findOne: earningFindOne,
        findOneAndUpdate: earningFindOneAndUpdate,
        findOneAndDelete: earningFindOneAndDelete,
      } as never,
    );

    const cashback = await service.createEarning('user-1', {
      title: 'GPay Cashback',
      category: 'UPI Cashback',
      amount: 35,
      date: '2026-12-07',
      creditToBalance: true,
    });
    expect(currentBankBalance).toBe(600);

    await service.updateEarning('user-1', cashback._id, { amount: 100 });
    expect(currentBankBalance).toBe(665);

    const delRes = await service.deleteEarning('user-1', cashback._id);
    expect(delRes.reversedAmount).toBe(100);
    expect(currentBankBalance).toBe(565);

    const nonCredited = await service.createEarning('user-1', {
      title: 'Cash Gift',
      category: 'Gift',
      amount: 500,
      date: '2026-12-07',
      creditToBalance: false,
    });
    expect(currentBankBalance).toBe(565);

    const delNonCredited = await service.deleteEarning('user-1', nonCredited._id);
    expect(delNonCredited.reversedAmount).toBe(0);
    expect(currentBankBalance).toBe(565);
  });

  it('defaults omitted date to current local date for expenses and earnings while honoring explicit dates', async () => {
    const now = new Date();
    const expectedToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const expectedMonth = expectedToday.slice(0, 7);

    const expenseCreate = vi.fn().mockImplementation((doc) => Promise.resolve({ _id: 'exp-1', ...doc }));
    const earningCreate = vi.fn().mockImplementation((doc) => Promise.resolve({ _id: 'earn-1', ...doc }));

    const service = new FinanceService(
      { readyState: 1, name: 'savings_goal' } as never,
      {} as never,
      {
        findOne: vi.fn(),
        updateOne: vi.fn(),
      } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      { create: expenseCreate } as never,
      {} as never,
      undefined,
      { create: earningCreate } as never,
    );

    const defaultEarning = await service.createEarning('user-1', {
      title: 'GPay Cashback',
      amount: 10,
      creditToBalance: false,
    });
    expect(defaultEarning.date).toBe(expectedToday);
    expect(defaultEarning.month).toBe(expectedMonth);

    const customEarning = await service.createEarning('user-1', {
      title: 'Bonus',
      amount: 100,
      date: '2026-11-15',
      creditToBalance: false,
    });
    expect(customEarning.date).toBe('2026-11-15');
    expect(customEarning.month).toBe('2026-11');

    const defaultExpense = await service.createExpense('user-1', {
      title: 'Tea',
      category: 'Tea',
      amount: 20,
      deductFromBalance: false,
    });
    expect(defaultExpense.date).toBe(expectedToday);
    expect(defaultExpense.month).toBe(expectedMonth);
  });

  it('auto-sends WhatsApp payment receipt to debt recipient on repayDebt', async () => {
    const debtDoc = {
      _id: 'debt-grandma',
      userId: 'user-1',
      personOrEntity: 'Grandma',
      direction: 'OWED' as const,
      totalAmount: 40000,
      paidAmount: 0,
      whatsappNumber: '+919876543210',
      autoSendWhatsappReceipt: true,
      status: 'ACTIVE' as const,
      paymentHistory: [] as Array<Record<string, unknown>>,
      save: vi.fn().mockResolvedValue(undefined),
      toObject() {
        return {
          _id: this._id,
          userId: this.userId,
          personOrEntity: this.personOrEntity,
          direction: this.direction,
          totalAmount: this.totalAmount,
          paidAmount: this.paidAmount,
          whatsappNumber: this.whatsappNumber,
          autoSendWhatsappReceipt: this.autoSendWhatsappReceipt,
          status: this.status,
          paymentHistory: this.paymentHistory,
        };
      },
    };

    const sendDocumentMessage = vi.fn().mockResolvedValue({
      attempted: true,
      sent: true,
      status: 'SENT',
      messageId: 'wa-msg-1',
      recipientNumber: '+919876543210',
    });

    const service = new FinanceService(
      {} as never,
      {} as never,
      {
        findOne: vi.fn().mockReturnValue({
          lean: vi.fn().mockReturnValue({
            exec: vi.fn().mockResolvedValue({
              currencySymbol: '₹',
              ownerName: 'Mohammed',
            }),
          }),
        }),
      } as never,
      {} as never,
      {} as never,
      {
        findOne: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue(debtDoc),
        }),
      } as never,
      {} as never,
      {} as never,
      {} as never,
      undefined,
      undefined,
      { sendDocumentMessage } as never,
    );

    const res = await service.repayDebt(
      'user-1',
      'debt-grandma',
      {
        amount: 2000,
        adjustBalance: false,
        transactionId: '434918273645',
        paymentMethod: 'UPI',
        paymentApp: 'Google Pay',
      },
      'Mohammed',
    );

    expect(debtDoc.paidAmount).toBe(2000);
    expect(debtDoc.save).toHaveBeenCalledTimes(1);
    expect(sendDocumentMessage).toHaveBeenCalledTimes(1);
    const [
      calledUser,
      calledPhone,
      calledPdfBuffer,
      calledFileName,
      calledMime,
      calledCaption,
    ] = sendDocumentMessage.mock.calls[0];
    expect(calledUser).toBe('user-1');
    expect(calledPhone).toBe('+919876543210');
    expect(Buffer.isBuffer(calledPdfBuffer)).toBe(true);
    expect(calledPdfBuffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(calledFileName).toMatch(/^AurumVault-Grandma-AV-DEBT-.*\.pdf$/);
    expect(calledMime).toBe('application/pdf');
    expect(calledCaption).toContain('Grandma');
    expect(calledCaption).toContain('₹2,000');
    expect(calledCaption).toContain('₹38,000');
    expect(calledCaption).toContain('434918273645');
    expect(res.lastReceiptDelivery.sent).toBe(true);
    expect(debtDoc.paymentHistory.length).toBe(1);
    expect(debtDoc.paymentHistory[0]?.whatsappStatus).toBe('SENT');
  });

  it('batch-inserts expenses and adjusts bank balance once for deducted entries', async () => {
    const insertMany = vi.fn().mockResolvedValue([
      { _id: 'e1', title: 'Petrol', amount: 500 },
      { _id: 'e2', title: 'Tea', amount: 30 },
    ]);
    const findOne = vi.fn().mockReturnValue({
      exec: vi.fn().mockResolvedValue({ currentBankBalance: 10000 }),
    });
    const updateOne = vi.fn().mockResolvedValue({ modifiedCount: 1 });

    const service = new FinanceService(
      { readyState: 1, name: 'savings_goal' } as never,
      {} as never,
      { findOne, updateOne } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      { insertMany } as never,
      {} as never,
    );

    const res = await service.createExpensesBatch('user-1', {
      items: [
        {
          title: 'Petrol',
          category: 'Fuel',
          amount: 500,
          date: '2026-12-20',
          deductFromBalance: true,
        },
        {
          title: 'Tea',
          category: 'Food',
          amount: 30,
          date: '2026-12-20',
          deductFromBalance: false,
        },
      ],
    });

    expect(res.insertedCount).toBe(2);
    expect(insertMany).toHaveBeenCalledTimes(1);
    expect(updateOne).toHaveBeenCalledWith(
      { userId: 'user-1' },
      { $set: { currentBankBalance: 9500 } },
    );
  });
});
