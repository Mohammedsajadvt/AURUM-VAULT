var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
export const PAYMENT_METHODS = ['UPI', 'CASH', 'CARD', 'BANK'];
let Category = class Category {
    userId;
    name;
    type;
    icon;
    quickAmount;
};
__decorate([
    Prop({ required: true, index: true }),
    __metadata("design:type", String)
], Category.prototype, "userId", void 0);
__decorate([
    Prop({ required: true, trim: true }),
    __metadata("design:type", String)
], Category.prototype, "name", void 0);
__decorate([
    Prop({ type: String, required: true, enum: ['EXPENSE', 'BILL'], default: 'EXPENSE' }),
    __metadata("design:type", String)
], Category.prototype, "type", void 0);
__decorate([
    Prop({ default: 'tag', trim: true }),
    __metadata("design:type", String)
], Category.prototype, "icon", void 0);
__decorate([
    Prop({ default: 0, min: 0 }),
    __metadata("design:type", Number)
], Category.prototype, "quickAmount", void 0);
Category = __decorate([
    Schema({ timestamps: true, collection: 'categories' })
], Category);
export { Category };
export const CategorySchema = SchemaFactory.createForClass(Category);
CategorySchema.index({ userId: 1, type: 1, name: 1 }, { unique: true });
let FinanceProfile = class FinanceProfile {
    userId;
    ownerName;
    currency;
    currencySymbol;
    currentSalary;
    salaryDay;
    currentBankBalance;
    monthlySavingsTarget;
};
__decorate([
    Prop({ required: true, unique: true, index: true }),
    __metadata("design:type", String)
], FinanceProfile.prototype, "userId", void 0);
__decorate([
    Prop({ required: true, default: 'Personal Vault' }),
    __metadata("design:type", String)
], FinanceProfile.prototype, "ownerName", void 0);
__decorate([
    Prop({ required: true, default: 'INR' }),
    __metadata("design:type", String)
], FinanceProfile.prototype, "currency", void 0);
__decorate([
    Prop({ required: true, default: '₹' }),
    __metadata("design:type", String)
], FinanceProfile.prototype, "currencySymbol", void 0);
__decorate([
    Prop({ required: true, default: 0, min: 0 }),
    __metadata("design:type", Number)
], FinanceProfile.prototype, "currentSalary", void 0);
__decorate([
    Prop({ required: true, default: 1, min: 1, max: 31 }),
    __metadata("design:type", Number)
], FinanceProfile.prototype, "salaryDay", void 0);
__decorate([
    Prop({ required: true, default: 0 }),
    __metadata("design:type", Number)
], FinanceProfile.prototype, "currentBankBalance", void 0);
__decorate([
    Prop({ required: true, default: 0, min: 0 }),
    __metadata("design:type", Number)
], FinanceProfile.prototype, "monthlySavingsTarget", void 0);
FinanceProfile = __decorate([
    Schema({ timestamps: true, collection: 'finance_profiles' })
], FinanceProfile);
export { FinanceProfile };
export const FinanceProfileSchema = SchemaFactory.createForClass(FinanceProfile);
let Emi = class Emi {
    userId;
    title;
    lender;
    monthlyAmount;
    totalMonths;
    remainingMonths;
    dueDay;
    paidCurrentMonth;
    active;
};
__decorate([
    Prop({ required: true, index: true }),
    __metadata("design:type", String)
], Emi.prototype, "userId", void 0);
__decorate([
    Prop({ required: true, trim: true }),
    __metadata("design:type", String)
], Emi.prototype, "title", void 0);
__decorate([
    Prop({ default: '', trim: true }),
    __metadata("design:type", String)
], Emi.prototype, "lender", void 0);
__decorate([
    Prop({ required: true, min: 0 }),
    __metadata("design:type", Number)
], Emi.prototype, "monthlyAmount", void 0);
__decorate([
    Prop({ default: 12, min: 1 }),
    __metadata("design:type", Number)
], Emi.prototype, "totalMonths", void 0);
__decorate([
    Prop({ default: 12, min: 0 }),
    __metadata("design:type", Number)
], Emi.prototype, "remainingMonths", void 0);
__decorate([
    Prop({ default: 5, min: 1, max: 31 }),
    __metadata("design:type", Number)
], Emi.prototype, "dueDay", void 0);
__decorate([
    Prop({ default: false }),
    __metadata("design:type", Boolean)
], Emi.prototype, "paidCurrentMonth", void 0);
__decorate([
    Prop({ default: true }),
    __metadata("design:type", Boolean)
], Emi.prototype, "active", void 0);
Emi = __decorate([
    Schema({ timestamps: true, collection: 'emis' })
], Emi);
export { Emi };
export const EmiSchema = SchemaFactory.createForClass(Emi);
let Bill = class Bill {
    userId;
    title;
    category;
    amount;
    dueDay;
    paidCurrentMonth;
    autopay;
};
__decorate([
    Prop({ required: true, index: true }),
    __metadata("design:type", String)
], Bill.prototype, "userId", void 0);
__decorate([
    Prop({ required: true, trim: true }),
    __metadata("design:type", String)
], Bill.prototype, "title", void 0);
__decorate([
    Prop({ required: true, trim: true, default: 'Utility' }),
    __metadata("design:type", String)
], Bill.prototype, "category", void 0);
__decorate([
    Prop({ required: true, min: 0 }),
    __metadata("design:type", Number)
], Bill.prototype, "amount", void 0);
__decorate([
    Prop({ default: 10, min: 1, max: 31 }),
    __metadata("design:type", Number)
], Bill.prototype, "dueDay", void 0);
__decorate([
    Prop({ default: false }),
    __metadata("design:type", Boolean)
], Bill.prototype, "paidCurrentMonth", void 0);
__decorate([
    Prop({ default: false }),
    __metadata("design:type", Boolean)
], Bill.prototype, "autopay", void 0);
Bill = __decorate([
    Schema({ timestamps: true, collection: 'bills' })
], Bill);
export { Bill };
export const BillSchema = SchemaFactory.createForClass(Bill);
let Debt = class Debt {
    userId;
    personOrEntity;
    direction;
    totalAmount;
    paidAmount;
    dueDate;
    note;
    status;
};
__decorate([
    Prop({ required: true, index: true }),
    __metadata("design:type", String)
], Debt.prototype, "userId", void 0);
__decorate([
    Prop({ required: true, trim: true }),
    __metadata("design:type", String)
], Debt.prototype, "personOrEntity", void 0);
__decorate([
    Prop({ type: String, required: true, enum: ['OWED', 'LENT'], default: 'OWED' }),
    __metadata("design:type", String)
], Debt.prototype, "direction", void 0);
__decorate([
    Prop({ required: true, min: 0 }),
    __metadata("design:type", Number)
], Debt.prototype, "totalAmount", void 0);
__decorate([
    Prop({ default: 0, min: 0 }),
    __metadata("design:type", Number)
], Debt.prototype, "paidAmount", void 0);
__decorate([
    Prop({ default: '' }),
    __metadata("design:type", String)
], Debt.prototype, "dueDate", void 0);
__decorate([
    Prop({ default: '' }),
    __metadata("design:type", String)
], Debt.prototype, "note", void 0);
__decorate([
    Prop({ type: String, required: true, enum: ['ACTIVE', 'SETTLED'], default: 'ACTIVE' }),
    __metadata("design:type", String)
], Debt.prototype, "status", void 0);
Debt = __decorate([
    Schema({ timestamps: true, collection: 'debts' })
], Debt);
export { Debt };
export const DebtSchema = SchemaFactory.createForClass(Debt);
export const ALLOWANCE_FREQUENCIES = [
    'MONTHLY',
    'BI_MONTHLY',
    'EVERY_3_MONTHS',
    'CUSTOM',
    'ONE_TIME',
];
let HomeAllowance = class HomeAllowance {
    userId;
    recipient;
    amount;
    frequency;
    intervalMonths;
    month;
    sentThisMonth;
    sentMonths;
    note;
};
__decorate([
    Prop({ required: true, index: true }),
    __metadata("design:type", String)
], HomeAllowance.prototype, "userId", void 0);
__decorate([
    Prop({ required: true, trim: true }),
    __metadata("design:type", String)
], HomeAllowance.prototype, "recipient", void 0);
__decorate([
    Prop({ required: true, min: 0 }),
    __metadata("design:type", Number)
], HomeAllowance.prototype, "amount", void 0);
__decorate([
    Prop({
        type: String,
        required: true,
        enum: ALLOWANCE_FREQUENCIES,
        default: 'MONTHLY',
    }),
    __metadata("design:type", String)
], HomeAllowance.prototype, "frequency", void 0);
__decorate([
    Prop({ default: 1, min: 1, max: 24 }),
    __metadata("design:type", Number)
], HomeAllowance.prototype, "intervalMonths", void 0);
__decorate([
    Prop({ required: true }),
    __metadata("design:type", String)
], HomeAllowance.prototype, "month", void 0);
__decorate([
    Prop({ default: false }),
    __metadata("design:type", Boolean)
], HomeAllowance.prototype, "sentThisMonth", void 0);
__decorate([
    Prop({ type: [String], default: [] }),
    __metadata("design:type", Array)
], HomeAllowance.prototype, "sentMonths", void 0);
__decorate([
    Prop({ default: '' }),
    __metadata("design:type", String)
], HomeAllowance.prototype, "note", void 0);
HomeAllowance = __decorate([
    Schema({ timestamps: true, collection: 'home_allowances' })
], HomeAllowance);
export { HomeAllowance };
export const HomeAllowanceSchema = SchemaFactory.createForClass(HomeAllowance);
let Expense = class Expense {
    userId;
    title;
    category;
    amount;
    date;
    month;
    paymentMethod;
    note;
};
__decorate([
    Prop({ required: true, index: true }),
    __metadata("design:type", String)
], Expense.prototype, "userId", void 0);
__decorate([
    Prop({ required: true, trim: true }),
    __metadata("design:type", String)
], Expense.prototype, "title", void 0);
__decorate([
    Prop({ required: true, trim: true, default: 'Other' }),
    __metadata("design:type", String)
], Expense.prototype, "category", void 0);
__decorate([
    Prop({ required: true, min: 0 }),
    __metadata("design:type", Number)
], Expense.prototype, "amount", void 0);
__decorate([
    Prop({ required: true }),
    __metadata("design:type", String)
], Expense.prototype, "date", void 0);
__decorate([
    Prop({ required: true, index: true }),
    __metadata("design:type", String)
], Expense.prototype, "month", void 0);
__decorate([
    Prop({ type: String, required: true, enum: PAYMENT_METHODS, default: 'UPI' }),
    __metadata("design:type", String)
], Expense.prototype, "paymentMethod", void 0);
__decorate([
    Prop({ default: '' }),
    __metadata("design:type", String)
], Expense.prototype, "note", void 0);
Expense = __decorate([
    Schema({ timestamps: true, collection: 'expenses' })
], Expense);
export { Expense };
export const ExpenseSchema = SchemaFactory.createForClass(Expense);
let SavingsGoal = class SavingsGoal {
    userId;
    title;
    targetAmount;
    savedAmount;
    targetDate;
    priority;
    note;
};
__decorate([
    Prop({ required: true, index: true }),
    __metadata("design:type", String)
], SavingsGoal.prototype, "userId", void 0);
__decorate([
    Prop({ required: true, trim: true }),
    __metadata("design:type", String)
], SavingsGoal.prototype, "title", void 0);
__decorate([
    Prop({ required: true, min: 1 }),
    __metadata("design:type", Number)
], SavingsGoal.prototype, "targetAmount", void 0);
__decorate([
    Prop({ default: 0, min: 0 }),
    __metadata("design:type", Number)
], SavingsGoal.prototype, "savedAmount", void 0);
__decorate([
    Prop({ default: '' }),
    __metadata("design:type", String)
], SavingsGoal.prototype, "targetDate", void 0);
__decorate([
    Prop({ type: String, required: true, enum: ['HIGH', 'MEDIUM', 'LOW'], default: 'MEDIUM' }),
    __metadata("design:type", String)
], SavingsGoal.prototype, "priority", void 0);
__decorate([
    Prop({ default: '' }),
    __metadata("design:type", String)
], SavingsGoal.prototype, "note", void 0);
SavingsGoal = __decorate([
    Schema({ timestamps: true, collection: 'savings_goals' })
], SavingsGoal);
export { SavingsGoal };
export const SavingsGoalSchema = SchemaFactory.createForClass(SavingsGoal);
//# sourceMappingURL=finance.schemas.js.map