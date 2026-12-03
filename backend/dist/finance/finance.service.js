var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { ConflictException, Injectable, NotFoundException, } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Bill, Category, Debt, Emi, Expense, FinanceProfile, HomeAllowance, SavingsGoal, } from './schemas/finance.schemas.js';
const DEFAULT_CATEGORIES = [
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
let FinanceService = class FinanceService {
    connection;
    categoryModel;
    profileModel;
    emiModel;
    billModel;
    debtModel;
    allowanceModel;
    expenseModel;
    goalModel;
    constructor(connection, categoryModel, profileModel, emiModel, billModel, debtModel, allowanceModel, expenseModel, goalModel) {
        this.connection = connection;
        this.categoryModel = categoryModel;
        this.profileModel = profileModel;
        this.emiModel = emiModel;
        this.billModel = billModel;
        this.debtModel = debtModel;
        this.allowanceModel = allowanceModel;
        this.expenseModel = expenseModel;
        this.goalModel = goalModel;
    }
    async onModuleInit() {
        try {
            await this.profileModel.collection.dropIndex('profileKey_1');
        }
        catch {
        }
        await this.profileModel.deleteMany({ userId: { $exists: false } }).exec();
    }
    currentMonthKey() {
        return new Date().toISOString().slice(0, 7);
    }
    monthDiff(startMonth, targetMonth) {
        const [sy, sm] = startMonth.split('-').map(Number);
        const [ty, tm] = targetMonth.split('-').map(Number);
        if (!sy || !sm || !ty || !tm)
            return 0;
        return (ty - sy) * 12 + (tm - sm);
    }
    resolveIntervalMonths(frequency, intervalMonths) {
        if (frequency === 'BI_MONTHLY')
            return intervalMonths || 2;
        if (frequency === 'EVERY_3_MONTHS')
            return intervalMonths || 3;
        if (frequency === 'CUSTOM')
            return Math.max(1, intervalMonths || 2);
        return 1;
    }
    isAllowanceActiveInMonth(item, activeMonth) {
        if (item.frequency === 'ONE_TIME') {
            return item.month === activeMonth;
        }
        const diff = this.monthDiff(item.month, activeMonth);
        if (diff < 0)
            return false;
        const interval = this.resolveIntervalMonths(item.frequency, item.intervalMonths);
        return diff % interval === 0;
    }
    formatAllowanceForMonth(doc, activeMonth) {
        const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
        const sentMonths = Array.isArray(obj.sentMonths) ? obj.sentMonths : [];
        const sentThisMonth = sentMonths.includes(activeMonth);
        return {
            ...obj,
            intervalMonths: this.resolveIntervalMonths(obj.frequency, obj.intervalMonths),
            sentThisMonth,
        };
    }
    async adjustBankBalance(userId, delta) {
        if (!delta)
            return;
        await this.getOrCreateProfile(userId);
        await this.profileModel.updateOne({ userId }, { $inc: { currentBankBalance: delta } });
    }
    async findOrFail(queryPromise, label) {
        const doc = await queryPromise;
        if (!doc) {
            throw new NotFoundException(`${label} not found`);
        }
        return doc;
    }
    getHealth() {
        const states = {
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
    async getOrCreateCategories(userId) {
        const existing = await this.categoryModel
            .find({ userId })
            .sort({ type: 1, createdAt: 1 })
            .exec();
        if (existing.length > 0) {
            return existing;
        }
        await this.categoryModel.insertMany(DEFAULT_CATEGORIES.map((c) => ({ ...c, userId })));
        return this.categoryModel
            .find({ userId })
            .sort({ type: 1, createdAt: 1 })
            .exec();
    }
    async listCategories(userId, type) {
        const all = await this.getOrCreateCategories(userId);
        return type ? all.filter((c) => c.type === type) : all;
    }
    async createCategory(userId, dto) {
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
    async updateCategory(userId, id, dto) {
        const existing = await this.findOrFail(this.categoryModel.findOne({ _id: id, userId }).exec(), 'Category');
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
                await this.expenseModel.updateMany({ userId, category: existing.name }, { $set: { category: nextName } });
            }
            else {
                await this.billModel.updateMany({ userId, category: existing.name }, { $set: { category: nextName } });
            }
        }
        return this.categoryModel
            .findOneAndUpdate({ _id: id, userId }, {
            $set: {
                ...(dto.name !== undefined ? { name: nextName } : {}),
                ...(dto.icon !== undefined ? { icon: dto.icon } : {}),
                ...(dto.quickAmount !== undefined
                    ? { quickAmount: dto.quickAmount }
                    : {}),
            },
        }, { new: true })
            .exec();
    }
    async deleteCategory(userId, id) {
        await this.findOrFail(this.categoryModel.findOne({ _id: id, userId }).exec(), 'Category');
        await this.categoryModel.findOneAndDelete({ _id: id, userId }).exec();
        return { deleted: true };
    }
    async getOrCreateProfile(userId, ownerName) {
        let profile = await this.profileModel.findOne({ userId }).exec();
        if (!profile) {
            profile = await this.profileModel.create({
                userId,
                ownerName: ownerName ? `${ownerName}'s Vault` : 'Personal Vault',
                currency: 'INR',
                currencySymbol: '₹',
                currentSalary: 0,
                salaryDay: 1,
                currentBankBalance: 0,
                monthlySavingsTarget: 0,
            });
        }
        return profile;
    }
    async updateProfile(userId, dto) {
        await this.getOrCreateProfile(userId);
        return this.profileModel
            .findOneAndUpdate({ userId }, { $set: dto }, { new: true })
            .exec();
    }
    async getDashboard(userId, month, ownerName) {
        const activeMonth = month || this.currentMonthKey();
        const [profile, categories, emis, bills, debts, homeAllowances, expenses, savingsGoals,] = await Promise.all([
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
        ]);
        const activeEmis = emis.filter((e) => e.active);
        const totalMonthlyEmi = activeEmis.reduce((sum, e) => sum + e.monthlyAmount, 0);
        const paidMonthlyEmi = activeEmis
            .filter((e) => e.paidCurrentMonth)
            .reduce((sum, e) => sum + e.monthlyAmount, 0);
        const totalMonthlyBills = bills.reduce((sum, b) => sum + b.amount, 0);
        const paidMonthlyBills = bills
            .filter((b) => b.paidCurrentMonth)
            .reduce((sum, b) => sum + b.amount, 0);
        const totalDebtOwed = debts
            .filter((d) => d.direction === 'OWED' && d.status === 'ACTIVE')
            .reduce((sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount), 0);
        const totalDebtLent = debts
            .filter((d) => d.direction === 'LENT' && d.status === 'ACTIVE')
            .reduce((sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount), 0);
        const activeAllowances = homeAllowances
            .filter((h) => this.isAllowanceActiveInMonth(h, activeMonth))
            .map((h) => this.formatAllowanceForMonth(h, activeMonth))
            .sort((a, b) => Number(a.sentThisMonth) - Number(b.sentThisMonth));
        const totalHomeAllowance = activeAllowances.reduce((sum, h) => sum + h.amount, 0);
        const sentHomeAllowance = activeAllowances
            .filter((h) => h.sentThisMonth)
            .reduce((sum, h) => sum + h.amount, 0);
        const expensesByCategory = {};
        for (const cat of categories) {
            if (cat.type === 'EXPENSE') {
                expensesByCategory[cat.name] = 0;
            }
        }
        let totalMonthExpenses = 0;
        for (const exp of expenses) {
            totalMonthExpenses += exp.amount;
            expensesByCategory[exp.category] =
                (expensesByCategory[exp.category] ?? 0) + exp.amount;
        }
        const totalOutflow = totalMonthlyEmi + totalMonthlyBills + totalHomeAllowance + totalMonthExpenses;
        const projectedMonthlySavings = profile.currentSalary - totalOutflow;
        const savingsRatePercent = profile.currentSalary > 0
            ? Math.round((projectedMonthlySavings / profile.currentSalary) * 100)
            : 0;
        const totalGoalSaved = savingsGoals.reduce((sum, g) => sum + g.savedAmount, 0);
        const totalGoalTarget = savingsGoals.reduce((sum, g) => sum + g.targetAmount, 0);
        return {
            month: activeMonth,
            profile,
            categories,
            emis,
            bills,
            debts,
            homeAllowances: activeAllowances,
            expenses,
            savingsGoals,
            summary: {
                currentSalary: profile.currentSalary,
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
                totalOutflow,
                projectedMonthlySavings,
                savingsRatePercent,
                totalGoalSaved,
                totalGoalTarget,
            },
        };
    }
    listEmis(userId) {
        return this.emiModel.find({ userId }).sort({ dueDay: 1, createdAt: -1 }).exec();
    }
    createEmi(userId, dto) {
        return this.emiModel.create({
            ...dto,
            userId,
            remainingMonths: dto.remainingMonths ?? dto.totalMonths ?? 12,
        });
    }
    async updateEmi(userId, id, dto) {
        await this.findOrFail(this.emiModel.findOne({ _id: id, userId }).exec(), 'EMI');
        return this.emiModel
            .findOneAndUpdate({ _id: id, userId }, { $set: dto }, { new: true })
            .exec();
    }
    async toggleEmiPaid(userId, id, adjustBalance = false) {
        const emi = await this.findOrFail(this.emiModel.findOne({ _id: id, userId }).exec(), 'EMI');
        const nextPaid = !emi.paidCurrentMonth;
        emi.paidCurrentMonth = nextPaid;
        if (nextPaid && emi.remainingMonths > 0) {
            emi.remainingMonths -= 1;
        }
        else if (!nextPaid) {
            emi.remainingMonths += 1;
        }
        await emi.save();
        if (adjustBalance) {
            await this.adjustBankBalance(userId, nextPaid ? -emi.monthlyAmount : emi.monthlyAmount);
        }
        return emi;
    }
    async deleteEmi(userId, id) {
        await this.findOrFail(this.emiModel.findOne({ _id: id, userId }).exec(), 'EMI');
        await this.emiModel.findOneAndDelete({ _id: id, userId }).exec();
        return { deleted: true };
    }
    listBills(userId) {
        return this.billModel.find({ userId }).sort({ dueDay: 1, createdAt: -1 }).exec();
    }
    createBill(userId, dto) {
        return this.billModel.create({ ...dto, userId });
    }
    async updateBill(userId, id, dto) {
        await this.findOrFail(this.billModel.findOne({ _id: id, userId }).exec(), 'Bill');
        return this.billModel
            .findOneAndUpdate({ _id: id, userId }, { $set: dto }, { new: true })
            .exec();
    }
    async toggleBillPaid(userId, id, adjustBalance = false) {
        const bill = await this.findOrFail(this.billModel.findOne({ _id: id, userId }).exec(), 'Bill');
        const nextPaid = !bill.paidCurrentMonth;
        bill.paidCurrentMonth = nextPaid;
        await bill.save();
        if (adjustBalance) {
            await this.adjustBankBalance(userId, nextPaid ? -bill.amount : bill.amount);
        }
        return bill;
    }
    async deleteBill(userId, id) {
        await this.findOrFail(this.billModel.findOne({ _id: id, userId }).exec(), 'Bill');
        await this.billModel.findOneAndDelete({ _id: id, userId }).exec();
        return { deleted: true };
    }
    listDebts(userId) {
        return this.debtModel.find({ userId }).sort({ status: 1, createdAt: -1 }).exec();
    }
    createDebt(userId, dto) {
        const paid = dto.paidAmount ?? 0;
        const status = paid >= dto.totalAmount ? 'SETTLED' : 'ACTIVE';
        return this.debtModel.create({ ...dto, userId, paidAmount: paid, status });
    }
    async updateDebt(userId, id, dto) {
        const existing = await this.findOrFail(this.debtModel.findOne({ _id: id, userId }).exec(), 'Debt');
        const total = dto.totalAmount ?? existing.totalAmount;
        const paid = dto.paidAmount ?? existing.paidAmount;
        const status = dto.status ?? (paid >= total ? 'SETTLED' : 'ACTIVE');
        return this.debtModel
            .findOneAndUpdate({ _id: id, userId }, { $set: { ...dto, status } }, { new: true })
            .exec();
    }
    async repayDebt(userId, id, dto) {
        const debt = await this.findOrFail(this.debtModel.findOne({ _id: id, userId }).exec(), 'Debt');
        debt.paidAmount = Math.min(debt.totalAmount, debt.paidAmount + dto.amount);
        if (debt.paidAmount >= debt.totalAmount) {
            debt.status = 'SETTLED';
        }
        await debt.save();
        if (dto.adjustBalance) {
            const delta = debt.direction === 'OWED' ? -dto.amount : dto.amount;
            await this.adjustBankBalance(userId, delta);
        }
        return debt;
    }
    async deleteDebt(userId, id) {
        await this.findOrFail(this.debtModel.findOne({ _id: id, userId }).exec(), 'Debt');
        await this.debtModel.findOneAndDelete({ _id: id, userId }).exec();
        return { deleted: true };
    }
    async listHomeAllowances(userId, month) {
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
    createHomeAllowance(userId, dto) {
        const frequency = dto.frequency ?? 'MONTHLY';
        const intervalMonths = this.resolveIntervalMonths(frequency, dto.intervalMonths);
        const sentMonths = dto.sentThisMonth ? [dto.month] : [];
        return this.allowanceModel.create({
            ...dto,
            userId,
            frequency,
            intervalMonths,
            sentMonths,
        });
    }
    async updateHomeAllowance(userId, id, dto) {
        const existing = await this.findOrFail(this.allowanceModel.findOne({ _id: id, userId }).exec(), 'Home allowance');
        const nextFreq = dto.frequency ?? existing.frequency;
        const nextInterval = this.resolveIntervalMonths(nextFreq, dto.intervalMonths ?? existing.intervalMonths);
        return this.allowanceModel
            .findOneAndUpdate({ _id: id, userId }, { $set: { ...dto, intervalMonths: nextInterval } }, { new: true })
            .exec();
    }
    async toggleAllowanceSent(userId, id, adjustBalance = false, month) {
        const activeMonth = month || this.currentMonthKey();
        const item = await this.findOrFail(this.allowanceModel.findOne({ _id: id, userId }).exec(), 'Home allowance');
        const sentMonths = new Set(item.sentMonths ?? []);
        const currentlySent = sentMonths.has(activeMonth);
        const nextSent = !currentlySent;
        if (nextSent) {
            sentMonths.add(activeMonth);
        }
        else {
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
    async deleteHomeAllowance(userId, id) {
        await this.findOrFail(this.allowanceModel.findOne({ _id: id, userId }).exec(), 'Home allowance');
        await this.allowanceModel.findOneAndDelete({ _id: id, userId }).exec();
        return { deleted: true };
    }
    listExpenses(userId, month, category) {
        const filter = { userId };
        if (month)
            filter.month = month;
        if (category && category !== 'ALL')
            filter.category = category;
        return this.expenseModel.find(filter).sort({ date: -1, createdAt: -1 }).exec();
    }
    async createExpense(userId, dto) {
        const month = dto.date.slice(0, 7);
        const { deductFromBalance, ...payload } = dto;
        const created = await this.expenseModel.create({ ...payload, userId, month });
        if (deductFromBalance) {
            await this.adjustBankBalance(userId, -dto.amount);
        }
        return created;
    }
    async updateExpense(userId, id, dto) {
        await this.findOrFail(this.expenseModel.findOne({ _id: id, userId }).exec(), 'Expense');
        const updatePayload = { ...dto };
        if (dto.date) {
            updatePayload.month = dto.date.slice(0, 7);
        }
        return this.expenseModel
            .findOneAndUpdate({ _id: id, userId }, { $set: updatePayload }, { new: true })
            .exec();
    }
    async deleteExpense(userId, id) {
        await this.findOrFail(this.expenseModel.findOne({ _id: id, userId }).exec(), 'Expense');
        await this.expenseModel.findOneAndDelete({ _id: id, userId }).exec();
        return { deleted: true };
    }
    listGoals(userId) {
        return this.goalModel.find({ userId }).sort({ priority: 1, createdAt: -1 }).exec();
    }
    createGoal(userId, dto) {
        return this.goalModel.create({ ...dto, userId });
    }
    async updateGoal(userId, id, dto) {
        await this.findOrFail(this.goalModel.findOne({ _id: id, userId }).exec(), 'Savings goal');
        return this.goalModel
            .findOneAndUpdate({ _id: id, userId }, { $set: dto }, { new: true })
            .exec();
    }
    async contributeGoal(userId, id, dto) {
        const goal = await this.findOrFail(this.goalModel.findOne({ _id: id, userId }).exec(), 'Savings goal');
        goal.savedAmount += dto.amount;
        await goal.save();
        if (dto.deductFromBalance) {
            await this.adjustBankBalance(userId, -dto.amount);
        }
        return goal;
    }
    async deleteGoal(userId, id) {
        await this.findOrFail(this.goalModel.findOne({ _id: id, userId }).exec(), 'Savings goal');
        await this.goalModel.findOneAndDelete({ _id: id, userId }).exec();
        return { deleted: true };
    }
    async startNewMonth(userId) {
        await Promise.all([
            this.emiModel.updateMany({ userId }, { $set: { paidCurrentMonth: false } }),
            this.billModel.updateMany({ userId }, { $set: { paidCurrentMonth: false } }),
            this.allowanceModel.updateMany({ userId, frequency: 'MONTHLY' }, { $set: { sentThisMonth: false } }),
        ]);
        return { reset: true };
    }
};
FinanceService = __decorate([
    Injectable(),
    __param(0, InjectConnection()),
    __param(1, InjectModel(Category.name)),
    __param(2, InjectModel(FinanceProfile.name)),
    __param(3, InjectModel(Emi.name)),
    __param(4, InjectModel(Bill.name)),
    __param(5, InjectModel(Debt.name)),
    __param(6, InjectModel(HomeAllowance.name)),
    __param(7, InjectModel(Expense.name)),
    __param(8, InjectModel(SavingsGoal.name)),
    __metadata("design:paramtypes", [Function, Function, Function, Function, Function, Function, Function, Function, Function])
], FinanceService);
export { FinanceService };
//# sourceMappingURL=finance.service.js.map