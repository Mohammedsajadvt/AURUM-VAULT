import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
  type OnModuleInit,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import {
  WhatsAppService,
  type WhatsAppDeliveryResult,
} from '../whatsapp/whatsapp.service.js';
import {
  buildDebtReceiptPdfBuffer,
  type DebtReceiptPdfPaymentItem,
} from './receipt-pdf.util.js';
import {
  BatchCreateExpensesDto,
  ContributeGoalDto,
  CreateBillDto,
  CreateCategoryDto,
  CreateDebtDto,
  CreateEarningDto,
  CreateEmiDto,
  CreateExpenseDto,
  CreateHomeAllowanceDto,
  CreateSavingsGoalDto,
  RepayDebtDto,
  UpdateBillDto,
  UpdateCategoryDto,
  UpdateDebtDto,
  UpdateEarningDto,
  UpdateEmiDto,
  UpdateExpenseDto,
  UpdateHomeAllowanceDto,
  UpdateProfileDto,
  UpdateSavingsGoalDto,
} from './dto/finance.dto.js';
import {
  Bill,
  BillDocument,
  Budget,
  BudgetDocument,
  Category,
  CategoryDocument,
  Debt,
  DebtDocument,
  Earning,
  EarningDocument,
  Emi,
  EmiDocument,
  Expense,
  ExpenseDocument,
  FinanceProfile,
  FinanceProfileDocument,
  HomeAllowance,
  HomeAllowanceDocument,
  SavingsGoal,
  SavingsGoalDocument,
} from './schemas/finance.schemas.js';

const DEFAULT_CATEGORIES: Array<{
  name: string;
  type: 'EXPENSE' | 'BILL';
  icon: string;
  quickAmount: number;
}> = [
  { name: 'Petrol', type: 'EXPENSE', icon: 'fuel', quickAmount: 200 },
  { name: 'Tea', type: 'EXPENSE', icon: 'coffee', quickAmount: 25 },
  { name: 'Food', type: 'EXPENSE', icon: 'utensils', quickAmount: 150 },
  { name: 'Explore', type: 'EXPENSE', icon: 'compass', quickAmount: 500 },
  { name: 'Travel', type: 'EXPENSE', icon: 'train', quickAmount: 80 },
  { name: 'Shopping', type: 'EXPENSE', icon: 'shopping', quickAmount: 0 },
  { name: 'Health', type: 'EXPENSE', icon: 'health', quickAmount: 0 },
  { name: 'Other', type: 'EXPENSE', icon: 'tag', quickAmount: 0 },
  { name: 'Utility', type: 'BILL', icon: 'zap', quickAmount: 0 },
  { name: 'Rent', type: 'BILL', icon: 'home', quickAmount: 0 },
  { name: 'Internet', type: 'BILL', icon: 'wifi', quickAmount: 0 },
  { name: 'Subscription', type: 'BILL', icon: 'receipt', quickAmount: 0 },
  { name: 'Other', type: 'BILL', icon: 'tag', quickAmount: 0 },
];

@Injectable()
export class FinanceService implements OnModuleInit {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Category.name)
    private readonly categoryModel: Model<CategoryDocument>,
    @InjectModel(FinanceProfile.name)
    private readonly profileModel: Model<FinanceProfileDocument>,
    @InjectModel(Emi.name) private readonly emiModel: Model<EmiDocument>,
    @InjectModel(Bill.name) private readonly billModel: Model<BillDocument>,
    @InjectModel(Debt.name) private readonly debtModel: Model<DebtDocument>,
    @InjectModel(HomeAllowance.name)
    private readonly allowanceModel: Model<HomeAllowanceDocument>,
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
    @InjectModel(SavingsGoal.name)
    private readonly goalModel: Model<SavingsGoalDocument>,
    @Optional()
    @InjectModel(Budget.name)
    private readonly budgetModel?: Model<BudgetDocument>,
    @Optional()
    @InjectModel(Earning.name)
    private readonly earningModel?: Model<EarningDocument>,
    @Optional()
    private readonly whatsAppService?: WhatsAppService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.profileModel.collection.dropIndex('profileKey_1');
    } catch {
      // Index does not exist on fresh DBs
    }
    await this.profileModel.deleteMany({ userId: { $exists: false } }).exec();
  }

  private currentMonthKey(): string {
    return this.currentDateKey().slice(0, 7);
  }

  private currentDateKey(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private resolveEntryDate(date?: string): { date: string; month: string } {
    const resolvedDate = date?.trim() || this.currentDateKey();
    return { date: resolvedDate, month: resolvedDate.slice(0, 7) };
  }

  private monthDiff(startMonth: string, targetMonth: string): number {
    const [sy, sm] = startMonth.split('-').map(Number);
    const [ty, tm] = targetMonth.split('-').map(Number);
    if (!sy || !sm || !ty || !tm) return 0;
    return (ty - sy) * 12 + (tm - sm);
  }

  private resolveIntervalMonths(
    frequency?: string,
    intervalMonths?: number,
  ): number {
    if (frequency === 'BI_MONTHLY') return intervalMonths || 2;
    if (frequency === 'EVERY_3_MONTHS') return intervalMonths || 3;
    if (frequency === 'CUSTOM') return Math.max(1, intervalMonths || 2);
    return 1;
  }

  private isAllowanceActiveInMonth(
    item: { frequency: string; intervalMonths?: number; month: string },
    activeMonth: string,
  ): boolean {
    if (item.frequency === 'ONE_TIME') {
      return item.month === activeMonth;
    }
    const diff = this.monthDiff(item.month, activeMonth);
    if (diff < 0) return false;
    const interval = this.resolveIntervalMonths(
      item.frequency,
      item.intervalMonths,
    );
    return diff % interval === 0;
  }

  private formatAllowanceForMonth(
    doc: HomeAllowanceDocument,
    activeMonth: string,
  ) {
    const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
    const sentMonths = Array.isArray(obj.sentMonths) ? obj.sentMonths : [];
    const sentThisMonth = sentMonths.includes(activeMonth);
    return {
      ...obj,
      intervalMonths: this.resolveIntervalMonths(
        obj.frequency,
        obj.intervalMonths,
      ),
      sentThisMonth,
    };
  }

  private roundAmount(value: number): number {
    return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
  }

  private async adjustBankBalance(userId: string, delta: number): Promise<void> {
    const cleanDelta = this.roundAmount(delta);
    if (!cleanDelta) return;
    const profile = await this.getOrCreateProfile(userId);
    const nextBalance = this.roundAmount(profile.currentBankBalance + cleanDelta);
    await this.profileModel.updateOne(
      { userId },
      { $set: { currentBankBalance: nextBalance } },
    );
  }

  private async findOrFail<T>(
    queryPromise: Promise<T | null>,
    label: string,
  ): Promise<T> {
    const doc = await queryPromise;
    if (!doc) {
      throw new NotFoundException(`${label} not found`);
    }
    return doc;
  }

  getHealth() {
    const states: Record<number, string> = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };
    return {
      status: 'ok',
      database: states[this.connection.readyState] ?? 'unknown',
      dbName: this.connection.name || 'savings_goal',
    };
  }

  async getOrCreateCategories(userId: string) {
    const existing = await this.categoryModel
      .find({ userId })
      .sort({ type: 1, createdAt: 1 })
      .exec();
    if (existing.length > 0) {
      return existing;
    }

    await this.categoryModel.insertMany(
      DEFAULT_CATEGORIES.map((c) => ({ ...c, userId })),
    );
    return this.categoryModel
      .find({ userId })
      .sort({ type: 1, createdAt: 1 })
      .exec();
  }

  async listCategories(userId: string, type?: 'EXPENSE' | 'BILL') {
    const all = await this.getOrCreateCategories(userId);
    return type ? all.filter((c) => c.type === type) : all;
  }

  async createCategory(userId: string, dto: CreateCategoryDto) {
    const type = dto.type ?? 'EXPENSE';
    const name = dto.name.trim();
    const duplicate = await this.categoryModel
      .findOne({
        userId,
        type,
        name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
      })
      .exec();
    if (duplicate) {
      throw new ConflictException(`Category "${name}" already exists`);
    }
    return this.categoryModel.create({
      userId,
      name,
      type,
      icon: dto.icon || (type === 'BILL' ? 'receipt' : 'tag'),
      quickAmount: dto.quickAmount ?? 0,
    });
  }

  async updateCategory(userId: string, id: string, dto: UpdateCategoryDto) {
    const existing = await this.findOrFail(
      this.categoryModel.findOne({ _id: id, userId }).exec(),
      'Category',
    );
    const nextName = dto.name ? dto.name.trim() : existing.name;

    if (nextName !== existing.name) {
      const duplicate = await this.categoryModel
        .findOne({
          _id: { $ne: id },
          userId,
          type: existing.type,
          name: { $regex: `^${nextName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
        })
        .exec();
      if (duplicate) {
        throw new ConflictException(`Category "${nextName}" already exists`);
      }

      if (existing.type === 'EXPENSE') {
        await this.expenseModel.updateMany(
          { userId, category: existing.name },
          { $set: { category: nextName } },
        );
        if (this.budgetModel) {
          await this.budgetModel.updateOne(
            { userId, 'categoryLimits.category': existing.name },
            { $set: { 'categoryLimits.$[elem].category': nextName } },
            { arrayFilters: [{ 'elem.category': existing.name }] },
          );
        }
      } else {
        await this.billModel.updateMany(
          { userId, category: existing.name },
          { $set: { category: nextName } },
        );
      }
    }

    return this.categoryModel
      .findOneAndUpdate(
        { _id: id, userId },
        {
          $set: {
            ...(dto.name !== undefined ? { name: nextName } : {}),
            ...(dto.icon !== undefined ? { icon: dto.icon } : {}),
            ...(dto.quickAmount !== undefined
              ? { quickAmount: dto.quickAmount }
              : {}),
          },
        },
        { new: true },
      )
      .exec();
  }

  async deleteCategory(userId: string, id: string) {
    await this.findOrFail(
      this.categoryModel.findOne({ _id: id, userId }).exec(),
      'Category',
    );
    await this.categoryModel.findOneAndDelete({ _id: id, userId }).exec();
    return { deleted: true };
  }

  async getOrCreateProfile(userId: string, ownerName?: string) {
    let profile = await this.profileModel.findOne({ userId }).exec();
    if (!profile) {
      profile = await this.profileModel.create({
        userId,
        ownerName: ownerName ? `${ownerName}'s Vault` : 'Personal Vault',
        currency: 'INR',
        currencySymbol: '₹',
        currentSalary: 0,
        salaryDay: 5,
        salaryIsFlexible: true,
        salaryCreditedMonths: [],
        salaryCreditLogs: [],
        currentBankBalance: 0,
        monthlySavingsTarget: 0,
      });
    }
    return profile;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    await this.getOrCreateProfile(userId);
    return this.profileModel
      .findOneAndUpdate({ userId }, { $set: dto }, { new: true })
      .exec();
  }

  async toggleSalaryCredited(
    userId: string,
    month?: string,
    adjustBalance = true,
    ownerName?: string,
  ) {
    const activeMonth = month || this.currentMonthKey();
    const profile = await this.getOrCreateProfile(userId, ownerName);
    const creditedSet = new Set(profile.salaryCreditedMonths ?? []);
    const wasCredited = creditedSet.has(activeMonth);
    const nextCredited = !wasCredited;
    const logs = Array.isArray(profile.salaryCreditLogs)
      ? [...profile.salaryCreditLogs]
      : [];

    if (nextCredited) {
      creditedSet.add(activeMonth);
      logs.push({
        month: activeMonth,
        creditedDate: new Date().toISOString().slice(0, 10),
        amount: profile.currentSalary,
      });
    } else {
      creditedSet.delete(activeMonth);
      const idx = logs.findLastIndex((l) => l.month === activeMonth);
      if (idx >= 0) logs.splice(idx, 1);
    }

    profile.salaryCreditedMonths = Array.from(creditedSet);
    profile.salaryCreditLogs = logs;
    if (adjustBalance && profile.currentSalary > 0) {
      profile.currentBankBalance += nextCredited
        ? profile.currentSalary
        : -profile.currentSalary;
    }
    await profile.save();
    return profile;
  }

  async getDashboard(userId: string, month?: string, ownerName?: string) {
    const activeMonth = month || this.currentMonthKey();

    const [
      profile,
      categories,
      emis,
      bills,
      debts,
      homeAllowances,
      expenses,
      savingsGoals,
      earnings,
    ] = await Promise.all([
      this.getOrCreateProfile(userId, ownerName),
      this.getOrCreateCategories(userId),
      this.emiModel.find({ userId }).sort({ dueDay: 1, createdAt: -1 }).exec(),
      this.billModel.find({ userId }).sort({ dueDay: 1, createdAt: -1 }).exec(),
      this.debtModel.find({ userId }).sort({ status: 1, createdAt: -1 }).exec(),
      this.allowanceModel
        .find({ userId })
        .sort({ createdAt: -1 })
        .exec(),
      this.expenseModel
        .find({ userId, month: activeMonth })
        .sort({ date: -1, createdAt: -1 })
        .exec(),
      this.goalModel.find({ userId }).sort({ priority: 1, createdAt: -1 }).exec(),
      this.earningModel
        ? this.earningModel
            .find({ userId, month: activeMonth })
            .sort({ date: -1, createdAt: -1 })
            .exec()
        : Promise.resolve([]),
    ]);

    const activeEmis = emis.filter(
      (e) =>
        e.active &&
        (e.remainingMonths === undefined ||
          e.remainingMonths > 0 ||
          e.paidCurrentMonth),
    );
    const totalMonthlyEmi = this.roundAmount(
      activeEmis.reduce((sum, e) => sum + e.monthlyAmount, 0),
    );
    const paidMonthlyEmi = this.roundAmount(
      activeEmis
        .filter((e) => e.paidCurrentMonth)
        .reduce((sum, e) => sum + e.monthlyAmount, 0),
    );

    const totalMonthlyBills = this.roundAmount(
      bills.reduce((sum, b) => sum + b.amount, 0),
    );
    const paidMonthlyBills = this.roundAmount(
      bills
        .filter((b) => b.paidCurrentMonth)
        .reduce((sum, b) => sum + b.amount, 0),
    );

    const totalDebtOwed = this.roundAmount(
      debts
        .filter((d) => d.direction === 'OWED' && d.status === 'ACTIVE')
        .reduce((sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount), 0),
    );

    const totalDebtLent = this.roundAmount(
      debts
        .filter((d) => d.direction === 'LENT' && d.status === 'ACTIVE')
        .reduce((sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount), 0),
    );

    const activeAllowances = homeAllowances
      .filter((h) => this.isAllowanceActiveInMonth(h, activeMonth))
      .map((h) => this.formatAllowanceForMonth(h, activeMonth))
      .sort((a, b) => Number(a.sentThisMonth) - Number(b.sentThisMonth));

    const totalHomeAllowance = this.roundAmount(
      activeAllowances.reduce((sum, h) => sum + h.amount, 0),
    );
    const sentHomeAllowance = this.roundAmount(
      activeAllowances
        .filter((h) => h.sentThisMonth)
        .reduce((sum, h) => sum + h.amount, 0),
    );

    const expensesByCategory: Record<string, number> = {};
    for (const cat of categories) {
      if (cat.type === 'EXPENSE') {
        expensesByCategory[cat.name] = 0;
      }
    }
    let totalMonthExpenses = 0;
    for (const exp of expenses) {
      totalMonthExpenses = this.roundAmount(totalMonthExpenses + exp.amount);
      expensesByCategory[exp.category] = this.roundAmount(
        (expensesByCategory[exp.category] ?? 0) + exp.amount,
      );
    }

    const earningsByCategory: Record<string, number> = {};
    let totalMonthEarnings = 0;
    for (const earn of earnings) {
      totalMonthEarnings = this.roundAmount(totalMonthEarnings + earn.amount);
      earningsByCategory[earn.category] = this.roundAmount(
        (earningsByCategory[earn.category] ?? 0) + earn.amount,
      );
    }

    const totalOutflow = this.roundAmount(
      totalMonthlyEmi + totalMonthlyBills + totalHomeAllowance + totalMonthExpenses,
    );
    const totalMonthIncome = this.roundAmount(
      profile.currentSalary + totalMonthEarnings,
    );
    const projectedMonthlySavings = this.roundAmount(
      totalMonthIncome - totalOutflow,
    );
    const savingsRatePercent =
      totalMonthIncome > 0
        ? Math.round((projectedMonthlySavings / totalMonthIncome) * 100)
        : 0;

    const totalGoalSaved = this.roundAmount(
      savingsGoals.reduce((sum, g) => sum + g.savedAmount, 0),
    );
    const totalGoalTarget = this.roundAmount(
      savingsGoals.reduce((sum, g) => sum + g.targetAmount, 0),
    );

    const creditedMonths = Array.isArray(profile.salaryCreditedMonths)
      ? profile.salaryCreditedMonths
      : [];
    const salaryCreditedThisMonth = creditedMonths.includes(activeMonth);
    const salaryCreditLogs = Array.isArray(profile.salaryCreditLogs)
      ? profile.salaryCreditLogs
      : [];
    const salaryCreditEntry = salaryCreditLogs.find(
      (l) => l.month === activeMonth,
    );
    const salaryCutoffDay = profile.salaryDay || 5;
    const preSalaryEmiDue = salaryCreditedThisMonth
      ? 0
      : activeEmis
          .filter((e) => !e.paidCurrentMonth && e.dueDay <= salaryCutoffDay)
          .reduce((sum, e) => sum + e.monthlyAmount, 0);
    const expectedSalaryIncoming = salaryCreditedThisMonth
      ? 0
      : profile.currentSalary;

    return {
      month: activeMonth,
      profile,
      categories,
      emis,
      bills,
      debts,
      homeAllowances: activeAllowances,
      expenses,
      earnings,
      savingsGoals,
      summary: {
        currentSalary: profile.currentSalary,
        salaryCreditedThisMonth,
        salaryCreditedDate: salaryCreditEntry?.creditedDate ?? null,
        expectedSalaryIncoming,
        preSalaryEmiDue,
        currentBankBalance: profile.currentBankBalance,
        monthlySavingsTarget: profile.monthlySavingsTarget,
        totalMonthlyEmi,
        paidMonthlyEmi,
        pendingMonthlyEmi: Math.max(0, totalMonthlyEmi - paidMonthlyEmi),
        totalMonthlyBills,
        paidMonthlyBills,
        pendingMonthlyBills: Math.max(0, totalMonthlyBills - paidMonthlyBills),
        totalDebtOwed,
        totalDebtLent,
        totalHomeAllowance,
        sentHomeAllowance,
        pendingHomeAllowance: Math.max(0, totalHomeAllowance - sentHomeAllowance),
        totalMonthExpenses,
        expensesByCategory,
        totalMonthEarnings,
        earningsByCategory,
        totalOutflow,
        projectedMonthlySavings,
        savingsRatePercent,
        totalGoalSaved,
        totalGoalTarget,
      },
    };
  }

  // EMIs
  listEmis(userId: string) {
    return this.emiModel.find({ userId }).sort({ dueDay: 1, createdAt: -1 }).exec();
  }

  createEmi(userId: string, dto: CreateEmiDto) {
    return this.emiModel.create({
      ...dto,
      userId,
      remainingMonths: dto.remainingMonths ?? dto.totalMonths ?? 12,
    });
  }

  async updateEmi(userId: string, id: string, dto: UpdateEmiDto) {
    await this.findOrFail(this.emiModel.findOne({ _id: id, userId }).exec(), 'EMI');
    return this.emiModel
      .findOneAndUpdate({ _id: id, userId }, { $set: dto }, { new: true })
      .exec();
  }

  async toggleEmiPaid(userId: string, id: string, adjustBalance = false) {
    const emi = await this.findOrFail(
      this.emiModel.findOne({ _id: id, userId }).exec(),
      'EMI',
    );
    const nextPaid = !emi.paidCurrentMonth;
    const currentMonth = this.currentMonthKey();
    const todayDate = new Date().toISOString().slice(0, 10);
    const history = Array.isArray(emi.paymentHistory)
      ? [...emi.paymentHistory]
      : [];

    emi.paidCurrentMonth = nextPaid;
    if (nextPaid) {
      const remainingBefore = Math.max(1, emi.remainingMonths || 1);
      const monthlyRate = (emi.interestRateAnnual || 0) / 1200;
      const estimatedPrincipalLeft =
        emi.principalAmount && emi.principalAmount > 0 && emi.totalMonths > 0
          ? (emi.principalAmount * remainingBefore) / emi.totalMonths
          : emi.monthlyAmount * remainingBefore;
      const interestPaid =
        monthlyRate > 0
          ? Math.min(
              emi.monthlyAmount,
              Math.round(estimatedPrincipalLeft * monthlyRate),
            )
          : 0;
      const principalPaid = Math.max(0, emi.monthlyAmount - interestPaid);
      history.push({
        date: todayDate,
        month: currentMonth,
        amount: emi.monthlyAmount,
        principalPaid,
        interestPaid,
      });
      if (emi.remainingMonths > 0) {
        emi.remainingMonths -= 1;
      }
    } else {
      const idx = history.findLastIndex((h) => h.month === currentMonth);
      if (idx >= 0) {
        history.splice(idx, 1);
      }
      emi.remainingMonths = Math.min(
        emi.totalMonths,
        (emi.remainingMonths ?? 0) + 1,
      );
    }
    emi.paymentHistory = history;
    await emi.save();
    if (adjustBalance) {
      await this.adjustBankBalance(
        userId,
        nextPaid ? -emi.monthlyAmount : emi.monthlyAmount,
      );
    }
    return emi;
  }

  async deleteEmi(userId: string, id: string) {
    await this.findOrFail(this.emiModel.findOne({ _id: id, userId }).exec(), 'EMI');
    await this.emiModel.findOneAndDelete({ _id: id, userId }).exec();
    return { deleted: true };
  }

  // Bills
  listBills(userId: string) {
    return this.billModel.find({ userId }).sort({ dueDay: 1, createdAt: -1 }).exec();
  }

  createBill(userId: string, dto: CreateBillDto) {
    return this.billModel.create({ ...dto, userId });
  }

  async updateBill(userId: string, id: string, dto: UpdateBillDto) {
    await this.findOrFail(this.billModel.findOne({ _id: id, userId }).exec(), 'Bill');
    return this.billModel
      .findOneAndUpdate({ _id: id, userId }, { $set: dto }, { new: true })
      .exec();
  }

  async toggleBillPaid(userId: string, id: string, adjustBalance = false) {
    const bill = await this.findOrFail(
      this.billModel.findOne({ _id: id, userId }).exec(),
      'Bill',
    );
    const nextPaid = !bill.paidCurrentMonth;
    bill.paidCurrentMonth = nextPaid;
    await bill.save();
    if (adjustBalance) {
      await this.adjustBankBalance(userId, nextPaid ? -bill.amount : bill.amount);
    }
    return bill;
  }

  async deleteBill(userId: string, id: string) {
    await this.findOrFail(this.billModel.findOne({ _id: id, userId }).exec(), 'Bill');
    await this.billModel.findOneAndDelete({ _id: id, userId }).exec();
    return { deleted: true };
  }

  private normalizePhoneInput(raw?: string): string {
    if (!raw) return '';
    const trimmed = raw.trim();
    const digits = trimmed.replace(/\D/g, '');
    if (!digits) return '';
    return trimmed.startsWith('+') ? `+${digits}` : digits;
  }

  private formatReceiptMoney(amount: number, symbol = '₹'): string {
    const safe = Number.isFinite(amount) ? amount : 0;
    const formatted = new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: 2,
    }).format(safe);
    return `${symbol}${formatted}`;
  }

  private buildDebtReceiptMessage(params: {
    personOrEntity: string;
    direction: 'OWED' | 'LENT';
    paidNow: number;
    totalAmount: number;
    paidTotal: number;
    remaining: number;
    status: 'ACTIVE' | 'SETTLED';
    currencySymbol: string;
    payerName: string;
    date: string;
    receiptRef: string;
    transactionId?: string;
    paymentMethod?: string;
    paymentApp?: string;
    isStatementOnly?: boolean;
  }): string {
    const pct = Math.min(
      100,
      Math.round((params.paidTotal / Math.max(1, params.totalAmount)) * 100),
    );
    const fmt = (val: number) =>
      this.formatReceiptMoney(val, params.currencySymbol);
    const intro = params.isStatementOnly
      ? params.direction === 'OWED'
        ? `${params.payerName} shared an updated debt repayment statement with you.`
        : `${params.payerName} shared an updated receivable balance statement with you.`
      : params.direction === 'OWED'
        ? `${params.payerName} recorded a debt payment to you.`
        : `${params.payerName} recorded a repayment received from you.`;

    const lines = [
      '*AURUM VAULT — Debt Payment Receipt*',
      `Ref: ${params.receiptRef}`,
      `Date: ${params.date}`,
      '',
      `Hi ${params.personOrEntity},`,
      intro,
      '',
    ];

    if (!params.isStatementOnly || params.paidNow > 0) {
      lines.push(
        `• ${params.isStatementOnly ? 'Latest Payment' : 'Paid Now'}: ${fmt(params.paidNow)}`,
      );
    }

    if (params.transactionId) {
      lines.push(`• Transaction ID / UTR: ${params.transactionId}`);
    }
    if (params.paymentApp || params.paymentMethod) {
      const modeLabel = params.paymentApp || params.paymentMethod;
      lines.push(`• Payment Mode: ${modeLabel}`);
    }

    lines.push(
      `• Total Amount: ${fmt(params.totalAmount)}`,
      `• Total Paid So Far: ${fmt(params.paidTotal)} (${pct}%)`,
      `• Remaining Balance: ${fmt(params.remaining)}`,
      `• Status: ${params.status === 'SETTLED' ? 'SETTLED (Paid in Full)' : 'ACTIVE'}`,
      '',
      'Sent automatically via Aurum Vault',
    );

    return lines.join('\n');
  }

  // Debts
  listDebts(userId: string) {
    return this.debtModel.find({ userId }).sort({ status: 1, createdAt: -1 }).exec();
  }

  createDebt(userId: string, dto: CreateDebtDto) {
    const paid = dto.paidAmount ?? 0;
    const status = paid >= dto.totalAmount ? 'SETTLED' : 'ACTIVE';
    return this.debtModel.create({
      personOrEntity: dto.personOrEntity,
      direction: dto.direction ?? 'OWED',
      totalAmount: dto.totalAmount,
      paidAmount: paid,
      dueDate: dto.dueDate ?? '',
      note: dto.note ?? '',
      userId,
      whatsappNumber: this.normalizePhoneInput(dto.whatsappNumber),
      autoSendWhatsappReceipt: dto.autoSendWhatsappReceipt ?? true,
      status,
    });
  }

  async updateDebt(userId: string, id: string, dto: UpdateDebtDto) {
    const existing = await this.findOrFail(
      this.debtModel.findOne({ _id: id, userId }).exec(),
      'Debt',
    );
    const total = dto.totalAmount ?? existing.totalAmount;
    const paid = dto.paidAmount ?? existing.paidAmount;
    const status = dto.status ?? (paid >= total ? 'SETTLED' : 'ACTIVE');
    const updateFields: Record<string, unknown> = { status };
    if (dto.personOrEntity !== undefined) {
      updateFields.personOrEntity = dto.personOrEntity;
    }
    if (dto.direction !== undefined) updateFields.direction = dto.direction;
    if (dto.totalAmount !== undefined) updateFields.totalAmount = dto.totalAmount;
    if (dto.paidAmount !== undefined) updateFields.paidAmount = dto.paidAmount;
    if (dto.dueDate !== undefined) updateFields.dueDate = dto.dueDate;
    if (dto.note !== undefined) updateFields.note = dto.note;
    if (dto.autoSendWhatsappReceipt !== undefined) {
      updateFields.autoSendWhatsappReceipt = dto.autoSendWhatsappReceipt;
    }
    if (dto.whatsappNumber !== undefined) {
      updateFields.whatsappNumber = this.normalizePhoneInput(
        dto.whatsappNumber,
      );
    }
    return this.debtModel
      .findOneAndUpdate(
        { _id: id, userId },
        { $set: updateFields },
        { new: true },
      )
      .exec();
  }

  private async deliverDebtWhatsappBill(params: {
    userId: string;
    debt: DebtDocument;
    paidNow: number;
    remaining: number;
    date: string;
    receiptRef: string;
    transactionId?: string;
    paymentMethod?: string;
    paymentApp?: string;
    proofImageDataUrl?: string;
    recentPayments?: DebtReceiptPdfPaymentItem[];
    payerName?: string;
    isStatementOnly?: boolean;
  }): Promise<WhatsAppDeliveryResult> {
    if (!this.whatsAppService) {
      return {
        attempted: false,
        sent: false,
        status: 'FAILED',
        error: 'WhatsApp service is unavailable.',
      };
    }

    const profile = await this.profileModel
      .findOne({ userId: params.userId })
      .lean()
      .exec();
    const currencySymbol = profile?.currencySymbol || '₹';
    const senderLabel =
      params.payerName?.trim() ||
      profile?.ownerName?.trim() ||
      'Aurum Vault User';

    const caption = this.buildDebtReceiptMessage({
      personOrEntity: params.debt.personOrEntity,
      direction: params.debt.direction,
      paidNow: params.paidNow,
      totalAmount: params.debt.totalAmount,
      paidTotal: params.debt.paidAmount,
      remaining: params.remaining,
      status: params.debt.status,
      currencySymbol,
      payerName: senderLabel,
      date: params.date,
      receiptRef: params.receiptRef,
      transactionId: params.transactionId,
      paymentMethod: params.paymentMethod,
      paymentApp: params.paymentApp,
      isStatementOnly: params.isStatementOnly,
    });

    if (typeof this.whatsAppService.sendDocumentMessage === 'function') {
      const pdfBuffer = await buildDebtReceiptPdfBuffer({
        personOrEntity: params.debt.personOrEntity,
        whatsappNumber: params.debt.whatsappNumber,
        direction: params.debt.direction,
        paidNow: params.paidNow,
        totalAmount: params.debt.totalAmount,
        paidTotal: params.debt.paidAmount,
        remaining: params.remaining,
        status: params.debt.status,
        currencySymbol,
        payerName: senderLabel,
        vaultName: profile?.ownerName || 'Personal Vault',
        date: params.date,
        receiptRef: params.receiptRef,
        transactionId: params.transactionId,
        paymentMethod: params.paymentMethod,
        paymentApp: params.paymentApp,
        dueDate: params.debt.dueDate,
        note: params.debt.note,
        proofImageDataUrl: params.proofImageDataUrl,
        recentPayments: params.recentPayments,
        isStatementOnly: params.isStatementOnly,
      });

      const safePerson =
        params.debt.personOrEntity
          .trim()
          .replace(/[^a-zA-Z0-9_-]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'Receipt';
      const fileName = `AurumVault-${safePerson}-${params.receiptRef}.pdf`;

      return this.whatsAppService.sendDocumentMessage(
        params.userId,
        params.debt.whatsappNumber,
        pdfBuffer,
        fileName,
        'application/pdf',
        caption,
      );
    }

    return this.whatsAppService.sendTextMessage(
      params.userId,
      params.debt.whatsappNumber,
      caption,
    );
  }

  async repayDebt(
    userId: string,
    id: string,
    dto: RepayDebtDto,
    payerName?: string,
  ) {
    const debt = await this.findOrFail(
      this.debtModel.findOne({ _id: id, userId }).exec(),
      'Debt',
    );
    debt.paidAmount = Math.min(debt.totalAmount, debt.paidAmount + dto.amount);
    if (debt.paidAmount >= debt.totalAmount) {
      debt.status = 'SETTLED';
    }
    if (dto.adjustBalance) {
      const delta = debt.direction === 'OWED' ? -dto.amount : dto.amount;
      await this.adjustBankBalance(userId, delta);
    }

    const paymentDate =
      dto.paymentDate?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(dto.paymentDate.trim())
        ? dto.paymentDate.trim()
        : this.currentDateKey();
    const transactionId = dto.transactionId?.trim().toUpperCase() || '';
    const paymentMethod = dto.paymentMethod?.trim() || 'MANUAL';
    const paymentApp = dto.paymentApp?.trim() || '';
    const proofImageDataUrl =
      dto.proofImageDataUrl &&
      dto.proofImageDataUrl.startsWith('data:image/') &&
      dto.proofImageDataUrl.length <= 600_000
        ? dto.proofImageDataUrl
        : '';

    const receiptRef = `AV-DEBT-${paymentDate.replaceAll('-', '')}-${String(Date.now()).slice(-4)}`;
    const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
    const shouldSendWhatsapp =
      Boolean(debt.whatsappNumber?.trim()) &&
      (dto.sendWhatsappReceipt ?? debt.autoSendWhatsappReceipt !== false);

    const paymentRecord = {
      date: paymentDate,
      amount: dto.amount,
      paidTotalAfter: debt.paidAmount,
      remainingAfter: remaining,
      receiptRef,
      transactionId,
      paymentMethod,
      paymentApp,
      proofImageDataUrl,
      whatsappStatus: 'SKIPPED',
      whatsappError: '',
    };

    if (!Array.isArray(debt.paymentHistory)) {
      debt.paymentHistory = [];
    }
    debt.paymentHistory.push(paymentRecord);

    let delivery: WhatsAppDeliveryResult = {
      attempted: false,
      sent: false,
      status: 'SKIPPED',
    };

    if (shouldSendWhatsapp) {
      delivery = await this.deliverDebtWhatsappBill({
        userId,
        debt,
        paidNow: dto.amount,
        remaining,
        date: paymentDate,
        receiptRef,
        transactionId,
        paymentMethod,
        paymentApp,
        proofImageDataUrl,
        recentPayments: debt.paymentHistory,
        payerName,
      });
      paymentRecord.whatsappStatus = delivery.status;
      paymentRecord.whatsappError = delivery.error || '';
    }

    await debt.save();
    const rawObj =
      typeof (debt as { toObject?: () => Record<string, unknown> }).toObject ===
      'function'
        ? (debt as { toObject: () => Record<string, unknown> }).toObject()
        : (debt as unknown as Record<string, unknown>);

    return {
      ...rawObj,
      lastPayment: paymentRecord,
      lastReceiptDelivery: delivery,
    };
  }

  async sendDebtWhatsappReceipt(
    userId: string,
    id: string,
    payerName?: string,
  ) {
    const debt = await this.findOrFail(
      this.debtModel.findOne({ _id: id, userId }).exec(),
      'Debt',
    );
    if (!debt.whatsappNumber?.trim()) {
      throw new BadRequestException(
        'Please add a WhatsApp number on this debt card first.',
      );
    }
    if (!this.whatsAppService) {
      throw new BadRequestException('WhatsApp service is unavailable.');
    }

    const latestPayment =
      Array.isArray(debt.paymentHistory) && debt.paymentHistory.length > 0
        ? debt.paymentHistory[debt.paymentHistory.length - 1]
        : null;
    const today = this.currentDateKey();
    const receiptRef =
      latestPayment?.receiptRef ||
      `AV-DEBT-${today.replaceAll('-', '')}-${String(Date.now()).slice(-4)}`;

    const delivery = await this.deliverDebtWhatsappBill({
      userId,
      debt,
      paidNow: latestPayment?.amount ?? 0,
      remaining: Math.max(0, debt.totalAmount - debt.paidAmount),
      date: latestPayment?.date || today,
      receiptRef,
      transactionId: latestPayment?.transactionId || '',
      paymentMethod: latestPayment?.paymentMethod || '',
      paymentApp: latestPayment?.paymentApp || '',
      proofImageDataUrl: latestPayment?.proofImageDataUrl || '',
      recentPayments: debt.paymentHistory ?? [],
      payerName,
      isStatementOnly: true,
    });
    return {
      debtId: String(debt._id),
      personOrEntity: debt.personOrEntity,
      delivery,
    };
  }

  async deleteDebt(userId: string, id: string) {
    await this.findOrFail(this.debtModel.findOne({ _id: id, userId }).exec(), 'Debt');
    await this.debtModel.findOneAndDelete({ _id: id, userId }).exec();
    return { deleted: true };
  }

  // Home Allowances
  async listHomeAllowances(userId: string, month?: string) {
    const activeMonth = month || this.currentMonthKey();
    const docs = await this.allowanceModel
      .find({ userId })
      .sort({ createdAt: -1 })
      .exec();
    return docs
      .filter((h) => this.isAllowanceActiveInMonth(h, activeMonth))
      .map((h) => this.formatAllowanceForMonth(h, activeMonth))
      .sort((a, b) => Number(a.sentThisMonth) - Number(b.sentThisMonth));
  }

  createHomeAllowance(userId: string, dto: CreateHomeAllowanceDto) {
    const frequency = dto.frequency ?? 'MONTHLY';
    const intervalMonths = this.resolveIntervalMonths(
      frequency,
      dto.intervalMonths,
    );
    const sentMonths = dto.sentThisMonth ? [dto.month] : [];
    return this.allowanceModel.create({
      ...dto,
      userId,
      frequency,
      intervalMonths,
      sentMonths,
    });
  }

  async updateHomeAllowance(
    userId: string,
    id: string,
    dto: UpdateHomeAllowanceDto,
  ) {
    const existing = await this.findOrFail(
      this.allowanceModel.findOne({ _id: id, userId }).exec(),
      'Home allowance',
    );
    const nextFreq = dto.frequency ?? existing.frequency;
    const nextInterval = this.resolveIntervalMonths(
      nextFreq,
      dto.intervalMonths ?? existing.intervalMonths,
    );
    return this.allowanceModel
      .findOneAndUpdate(
        { _id: id, userId },
        { $set: { ...dto, intervalMonths: nextInterval } },
        { new: true },
      )
      .exec();
  }

  async toggleAllowanceSent(
    userId: string,
    id: string,
    adjustBalance = false,
    month?: string,
  ) {
    const activeMonth = month || this.currentMonthKey();
    const item = await this.findOrFail(
      this.allowanceModel.findOne({ _id: id, userId }).exec(),
      'Home allowance',
    );
    const sentMonths = new Set(item.sentMonths ?? []);
    const currentlySent = sentMonths.has(activeMonth);
    const nextSent = !currentlySent;

    if (nextSent) {
      sentMonths.add(activeMonth);
    } else {
      sentMonths.delete(activeMonth);
    }

    item.sentMonths = Array.from(sentMonths);
    item.sentThisMonth = nextSent;
    await item.save();

    if (adjustBalance) {
      await this.adjustBankBalance(userId, nextSent ? -item.amount : item.amount);
    }
    return this.formatAllowanceForMonth(item, activeMonth);
  }

  async deleteHomeAllowance(userId: string, id: string) {
    await this.findOrFail(
      this.allowanceModel.findOne({ _id: id, userId }).exec(),
      'Home allowance',
    );
    await this.allowanceModel.findOneAndDelete({ _id: id, userId }).exec();
    return { deleted: true };
  }

  // Personal Expenses
  listExpenses(userId: string, month?: string, category?: string) {
    const filter: Record<string, string> = { userId };
    if (month) filter.month = month;
    if (category && category !== 'ALL') filter.category = category;
    return this.expenseModel.find(filter).sort({ date: -1, createdAt: -1 }).exec();
  }

  async createExpense(userId: string, dto: CreateExpenseDto) {
    const { date, month } = this.resolveEntryDate(dto.date);
    const { deductFromBalance, ...payload } = dto;
    const shouldDeduct = Boolean(deductFromBalance);
    const created = await this.expenseModel.create({
      ...payload,
      date,
      userId,
      month,
      deductedFromBalance: shouldDeduct,
    });
    if (shouldDeduct) {
      await this.adjustBankBalance(userId, -dto.amount);
    }
    return created;
  }

  async createExpensesBatch(userId: string, dto: BatchCreateExpensesDto) {
    const items = dto.items ?? [];
    if (items.length === 0) {
      return { insertedCount: 0, items: [] };
    }

    let totalDeduct = 0;
    const docs = items.map((item) => {
      const { date, month } = this.resolveEntryDate(item.date);
      const { deductFromBalance, ...payload } = item;
      const shouldDeduct = Boolean(deductFromBalance);
      if (shouldDeduct) {
        totalDeduct += Number(item.amount) || 0;
      }
      return {
        ...payload,
        date,
        userId,
        month,
        deductedFromBalance: shouldDeduct,
      };
    });

    const created =
      typeof this.expenseModel.insertMany === 'function'
        ? await this.expenseModel.insertMany(docs)
        : await Promise.all(docs.map((d) => this.expenseModel.create(d)));

    if (totalDeduct > 0) {
      await this.adjustBankBalance(userId, -totalDeduct);
    }

    return {
      insertedCount: created.length,
      items: created,
    };
  }

  async updateExpense(userId: string, id: string, dto: UpdateExpenseDto) {
    const existing = await this.findOrFail(
      this.expenseModel.findOne({ _id: id, userId }).exec(),
      'Expense',
    );
    const updatePayload: Record<string, unknown> = { ...dto };
    if (dto.date) {
      updatePayload.month = dto.date.slice(0, 7);
    }
    const updated = await this.expenseModel
      .findOneAndUpdate(
        { _id: id, userId },
        { $set: updatePayload },
        { new: true },
      )
      .exec();
    if (
      dto.amount !== undefined &&
      existing.deductedFromBalance !== false &&
      dto.amount !== existing.amount
    ) {
      await this.adjustBankBalance(userId, existing.amount - dto.amount);
    }
    return updated;
  }

  async deleteExpense(userId: string, id: string) {
    const existing = await this.findOrFail(
      this.expenseModel.findOne({ _id: id, userId }).exec(),
      'Expense',
    );
    await this.expenseModel.findOneAndDelete({ _id: id, userId }).exec();
    const refundedAmount =
      existing.deductedFromBalance !== false ? existing.amount : 0;
    if (refundedAmount > 0) {
      await this.adjustBankBalance(userId, refundedAmount);
    }
    return { deleted: true, refundedAmount };
  }

  // Earnings (Cashback, Incentives & Side Income)
  listEarnings(userId: string, month?: string, category?: string) {
    if (!this.earningModel) return Promise.resolve([]);
    const filter: Record<string, string> = { userId };
    if (month) filter.month = month;
    if (category && category !== 'ALL') filter.category = category;
    return this.earningModel.find(filter).sort({ date: -1, createdAt: -1 }).exec();
  }

  async createEarning(userId: string, dto: CreateEarningDto) {
    if (!this.earningModel) {
      throw new NotFoundException('Earning store unavailable');
    }
    const { date, month } = this.resolveEntryDate(dto.date);
    const { creditToBalance, ...payload } = dto;
    const shouldCredit = creditToBalance ?? true;
    const created = await this.earningModel.create({
      ...payload,
      date,
      category: dto.category?.trim() || 'UPI Cashback',
      userId,
      month,
      creditedToBalance: shouldCredit,
    });
    if (shouldCredit) {
      await this.adjustBankBalance(userId, dto.amount);
    }
    return created;
  }

  async updateEarning(userId: string, id: string, dto: UpdateEarningDto) {
    if (!this.earningModel) {
      throw new NotFoundException('Earning store unavailable');
    }
    const existing = await this.findOrFail(
      this.earningModel.findOne({ _id: id, userId }).exec(),
      'Earning',
    );
    const updatePayload: Record<string, unknown> = { ...dto };
    if (dto.date) {
      updatePayload.month = dto.date.slice(0, 7);
    }
    const updated = await this.earningModel
      .findOneAndUpdate(
        { _id: id, userId },
        { $set: updatePayload },
        { new: true },
      )
      .exec();
    if (
      dto.amount !== undefined &&
      existing.creditedToBalance !== false &&
      dto.amount !== existing.amount
    ) {
      await this.adjustBankBalance(userId, dto.amount - existing.amount);
    }
    return updated;
  }

  async deleteEarning(userId: string, id: string) {
    if (!this.earningModel) {
      throw new NotFoundException('Earning store unavailable');
    }
    const existing = await this.findOrFail(
      this.earningModel.findOne({ _id: id, userId }).exec(),
      'Earning',
    );
    await this.earningModel.findOneAndDelete({ _id: id, userId }).exec();
    const reversedAmount =
      existing.creditedToBalance !== false ? existing.amount : 0;
    if (reversedAmount > 0) {
      await this.adjustBankBalance(userId, -reversedAmount);
    }
    return { deleted: true, reversedAmount };
  }

  // Savings Goals
  listGoals(userId: string) {
    return this.goalModel.find({ userId }).sort({ priority: 1, createdAt: -1 }).exec();
  }

  createGoal(userId: string, dto: CreateSavingsGoalDto) {
    return this.goalModel.create({ ...dto, userId });
  }

  async updateGoal(userId: string, id: string, dto: UpdateSavingsGoalDto) {
    await this.findOrFail(
      this.goalModel.findOne({ _id: id, userId }).exec(),
      'Savings goal',
    );
    return this.goalModel
      .findOneAndUpdate({ _id: id, userId }, { $set: dto }, { new: true })
      .exec();
  }

  async contributeGoal(userId: string, id: string, dto: ContributeGoalDto) {
    const goal = await this.findOrFail(
      this.goalModel.findOne({ _id: id, userId }).exec(),
      'Savings goal',
    );
    goal.savedAmount += dto.amount;
    await goal.save();
    if (dto.deductFromBalance) {
      await this.adjustBankBalance(userId, -dto.amount);
    }
    return goal;
  }

  async deleteGoal(userId: string, id: string) {
    await this.findOrFail(
      this.goalModel.findOne({ _id: id, userId }).exec(),
      'Savings goal',
    );
    await this.goalModel.findOneAndDelete({ _id: id, userId }).exec();
    return { deleted: true };
  }

  async startNewMonth(userId: string) {
    await Promise.all([
      this.emiModel.updateMany({ userId }, { $set: { paidCurrentMonth: false } }),
      this.billModel.updateMany({ userId }, { $set: { paidCurrentMonth: false } }),
      this.allowanceModel.updateMany(
        { userId, frequency: 'MONTHLY' },
        { $set: { sentThisMonth: false } },
      ),
    ]);
    return { reset: true };
  }
}
