import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type FinanceProfileDocument = HydratedDocument<FinanceProfile>;
export type CategoryDocument = HydratedDocument<Category>;
export type EmiDocument = HydratedDocument<Emi>;
export type BillDocument = HydratedDocument<Bill>;
export type DebtDocument = HydratedDocument<Debt>;
export type HomeAllowanceDocument = HydratedDocument<HomeAllowance>;
export type ExpenseDocument = HydratedDocument<Expense>;
export type SavingsGoalDocument = HydratedDocument<SavingsGoal>;

export const PAYMENT_METHODS = ['UPI', 'CASH', 'CARD', 'BANK'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

@Schema({ timestamps: true, collection: 'categories' })
export class Category {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ type: String, required: true, enum: ['EXPENSE', 'BILL'], default: 'EXPENSE' })
  type: 'EXPENSE' | 'BILL';

  @Prop({ default: 'tag', trim: true })
  icon: string;

  @Prop({ default: 0, min: 0 })
  quickAmount: number;
}
export const CategorySchema = SchemaFactory.createForClass(Category);
CategorySchema.index({ userId: 1, type: 1, name: 1 }, { unique: true });

@Schema({ timestamps: true, collection: 'finance_profiles' })
export class FinanceProfile {
  @Prop({ required: true, unique: true, index: true })
  userId: string;

  @Prop({ required: true, default: 'Personal Vault' })
  ownerName: string;

  @Prop({ required: true, default: 'INR' })
  currency: string;

  @Prop({ required: true, default: '₹' })
  currencySymbol: string;

  @Prop({ required: true, default: 0, min: 0 })
  currentSalary: number;

  @Prop({ required: true, default: 1, min: 1, max: 31 })
  salaryDay: number;

  @Prop({ required: true, default: 0 })
  currentBankBalance: number;

  @Prop({ required: true, default: 0, min: 0 })
  monthlySavingsTarget: number;
}
export const FinanceProfileSchema =
  SchemaFactory.createForClass(FinanceProfile);

@Schema({ timestamps: true, collection: 'emis' })
export class Emi {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ default: '', trim: true })
  lender: string;

  @Prop({ required: true, min: 0 })
  monthlyAmount: number;

  @Prop({ default: 12, min: 1 })
  totalMonths: number;

  @Prop({ default: 12, min: 0 })
  remainingMonths: number;

  @Prop({ default: 5, min: 1, max: 31 })
  dueDay: number;

  @Prop({ default: false })
  paidCurrentMonth: boolean;

  @Prop({ default: true })
  active: boolean;
}
export const EmiSchema = SchemaFactory.createForClass(Emi);

@Schema({ timestamps: true, collection: 'bills' })
export class Bill {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ required: true, trim: true, default: 'Utility' })
  category: string;

  @Prop({ required: true, min: 0 })
  amount: number;

  @Prop({ default: 10, min: 1, max: 31 })
  dueDay: number;

  @Prop({ default: false })
  paidCurrentMonth: boolean;

  @Prop({ default: false })
  autopay: boolean;
}
export const BillSchema = SchemaFactory.createForClass(Bill);

@Schema({ timestamps: true, collection: 'debts' })
export class Debt {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, trim: true })
  personOrEntity: string;

  @Prop({ type: String, required: true, enum: ['OWED', 'LENT'], default: 'OWED' })
  direction: 'OWED' | 'LENT';

  @Prop({ required: true, min: 0 })
  totalAmount: number;

  @Prop({ default: 0, min: 0 })
  paidAmount: number;

  @Prop({ default: '' })
  dueDate: string;

  @Prop({ default: '' })
  note: string;

  @Prop({ type: String, required: true, enum: ['ACTIVE', 'SETTLED'], default: 'ACTIVE' })
  status: 'ACTIVE' | 'SETTLED';
}
export const DebtSchema = SchemaFactory.createForClass(Debt);

export const ALLOWANCE_FREQUENCIES = [
  'MONTHLY',
  'BI_MONTHLY',
  'EVERY_3_MONTHS',
  'CUSTOM',
  'ONE_TIME',
] as const;
export type AllowanceFrequency = (typeof ALLOWANCE_FREQUENCIES)[number];

@Schema({ timestamps: true, collection: 'home_allowances' })
export class HomeAllowance {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, trim: true })
  recipient: string;

  @Prop({ required: true, min: 0 })
  amount: number;

  @Prop({
    type: String,
    required: true,
    enum: ALLOWANCE_FREQUENCIES,
    default: 'MONTHLY',
  })
  frequency: AllowanceFrequency;

  @Prop({ default: 1, min: 1, max: 24 })
  intervalMonths: number;

  @Prop({ required: true })
  month: string;

  @Prop({ default: false })
  sentThisMonth: boolean;

  @Prop({ type: [String], default: [] })
  sentMonths: string[];

  @Prop({ default: '' })
  note: string;
}
export const HomeAllowanceSchema = SchemaFactory.createForClass(HomeAllowance);

@Schema({ timestamps: true, collection: 'expenses' })
export class Expense {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ required: true, trim: true, default: 'Other' })
  category: string;

  @Prop({ required: true, min: 0 })
  amount: number;

  @Prop({ required: true })
  date: string;

  @Prop({ required: true, index: true })
  month: string;

  @Prop({ type: String, required: true, enum: PAYMENT_METHODS, default: 'UPI' })
  paymentMethod: PaymentMethod;

  @Prop({ default: '' })
  note: string;
}
export const ExpenseSchema = SchemaFactory.createForClass(Expense);

@Schema({ timestamps: true, collection: 'savings_goals' })
export class SavingsGoal {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ required: true, min: 1 })
  targetAmount: number;

  @Prop({ default: 0, min: 0 })
  savedAmount: number;

  @Prop({ default: '' })
  targetDate: string;

  @Prop({ type: String, required: true, enum: ['HIGH', 'MEDIUM', 'LOW'], default: 'MEDIUM' })
  priority: 'HIGH' | 'MEDIUM' | 'LOW';

  @Prop({ default: '' })
  note: string;
}
export const SavingsGoalSchema = SchemaFactory.createForClass(SavingsGoal);
