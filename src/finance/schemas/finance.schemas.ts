import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type FinanceProfileDocument = HydratedDocument<FinanceProfile>;
export type CategoryDocument = HydratedDocument<Category>;
export type EmiDocument = HydratedDocument<Emi>;
export type BillDocument = HydratedDocument<Bill>;
export type DebtDocument = HydratedDocument<Debt>;
export type HomeAllowanceDocument = HydratedDocument<HomeAllowance>;
export type ExpenseDocument = HydratedDocument<Expense>;
export type EarningDocument = HydratedDocument<Earning>;
export type SavingsGoalDocument = HydratedDocument<SavingsGoal>;
export type AssetDocument = HydratedDocument<Asset>;
export type NetWorthSnapshotDocument = HydratedDocument<NetWorthSnapshot>;
export type HobbyItemDocument = HydratedDocument<HobbyItem>;
export type BudgetDocument = HydratedDocument<Budget>;
export type BackupLogDocument = HydratedDocument<BackupLog>;
export type DriveConnectionDocument = HydratedDocument<DriveConnection>;

export const HOBBY_CATEGORIES = [
  'MOVIE',
  'TRAVEL',
  'SERIES',
  'BOOK',
  'GAME',
  'OTHER',
] as const;
export type HobbyCategory = (typeof HOBBY_CATEGORIES)[number];

export const HOBBY_STATUSES = ['COMPLETED', 'IN_PROGRESS', 'WISHLIST'] as const;
export type HobbyStatus = (typeof HOBBY_STATUSES)[number];

export const PAYMENT_METHODS = ['UPI', 'CASH', 'CARD', 'BANK'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const EARNING_CATEGORIES = [
  'UPI Cashback',
  'Incentive',
  'Bonus',
  'Refund',
  'Freelance',
  'Interest',
  'Gift',
  'Other',
] as const;
export type EarningCategory = (typeof EARNING_CATEGORIES)[number];

export const ASSET_CATEGORIES = [
  'CASH',
  'BANK',
  'INVESTMENT',
  'GOLD',
  'PROPERTY',
  'OTHER',
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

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

  @Prop({ required: true, default: 5, min: 1, max: 31 })
  salaryDay: number;

  @Prop({ default: true })
  salaryIsFlexible: boolean;

  @Prop({ type: [String], default: [] })
  salaryCreditedMonths: string[];

  @Prop({
    type: [
      {
        month: { type: String, required: true },
        creditedDate: { type: String, required: true },
        amount: { type: Number, required: true },
      },
    ],
    default: [],
  })
  salaryCreditLogs: Array<{
    month: string;
    creditedDate: string;
    amount: number;
  }>;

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

  @Prop({ default: 0, min: 0, max: 100 })
  interestRateAnnual: number;

  @Prop({ default: 0, min: 0 })
  principalAmount: number;

  @Prop({
    type: [
      {
        date: { type: String, required: true },
        month: { type: String, required: true },
        amount: { type: Number, required: true },
        principalPaid: { type: Number, required: true },
        interestPaid: { type: Number, required: true },
      },
    ],
    default: [],
  })
  paymentHistory: Array<{
    date: string;
    month: string;
    amount: number;
    principalPaid: number;
    interestPaid: number;
  }>;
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

  @Prop({ default: 0, min: 0, max: 31 })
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

  @Prop({ default: true })
  deductedFromBalance: boolean;

  @Prop({ default: '' })
  note: string;
}
export const ExpenseSchema = SchemaFactory.createForClass(Expense);

@Schema({ timestamps: true, collection: 'earnings' })
export class Earning {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ required: true, trim: true, default: 'UPI Cashback' })
  category: string;

  @Prop({ required: true, min: 0 })
  amount: number;

  @Prop({ required: true })
  date: string;

  @Prop({ required: true, index: true })
  month: string;

  @Prop({ type: String, required: true, enum: PAYMENT_METHODS, default: 'UPI' })
  paymentMethod: PaymentMethod;

  @Prop({ default: true })
  creditedToBalance: boolean;

  @Prop({ default: '' })
  note: string;
}
export const EarningSchema = SchemaFactory.createForClass(Earning);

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

  @Prop({ default: false })
  isEmergencyFund: boolean;

  @Prop({ default: '' })
  note: string;
}
export const SavingsGoalSchema = SchemaFactory.createForClass(SavingsGoal);

@Schema({ timestamps: true, collection: 'assets' })
export class Asset {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({
    type: String,
    required: true,
    enum: ASSET_CATEGORIES,
    default: 'BANK',
  })
  category: AssetCategory;

  @Prop({ required: true, min: 0 })
  value: number;

  @Prop({ default: '' })
  note: string;
}
export const AssetSchema = SchemaFactory.createForClass(Asset);

@Schema({ timestamps: true, collection: 'net_worth_snapshots' })
export class NetWorthSnapshot {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true })
  month: string;

  @Prop({ required: true, default: 0 })
  bankBalance: number;

  @Prop({ required: true, default: 0 })
  assetsTotal: number;

  @Prop({ required: true, default: 0 })
  receivables: number;

  @Prop({ required: true, default: 0 })
  liabilitiesTotal: number;

  @Prop({ required: true, default: 0 })
  netWorth: number;
}
export const NetWorthSnapshotSchema =
  SchemaFactory.createForClass(NetWorthSnapshot);
NetWorthSnapshotSchema.index({ userId: 1, month: 1 }, { unique: true });

@Schema({ timestamps: true, collection: 'hobby_items' })
export class HobbyItem {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({
    type: String,
    required: true,
    enum: HOBBY_CATEGORIES,
    default: 'MOVIE',
  })
  category: HobbyCategory;

  @Prop({
    type: String,
    required: true,
    enum: HOBBY_STATUSES,
    default: 'COMPLETED',
  })
  status: HobbyStatus;

  @Prop({ default: '' })
  imageUrl: string;

  @Prop({ default: '' })
  subtitle: string;

  @Prop({ default: '' })
  date: string;

  @Prop({ default: 0, min: 0, max: 5 })
  rating: number;

  @Prop({ default: 0, min: 0 })
  spentAmount: number;

  @Prop({ default: '' })
  sourceUrl: string;

  @Prop({ default: '' })
  note: string;
}
export const HobbyItemSchema = SchemaFactory.createForClass(HobbyItem);

@Schema({ timestamps: true, collection: 'budgets' })
export class Budget {
  @Prop({ required: true, unique: true, index: true })
  userId: string;

  @Prop({ required: true, default: 0, min: 0 })
  monthlyBudget: number;

  @Prop({ required: true, default: 0, min: 0 })
  yearlyBudget: number;

  @Prop({ default: true })
  rolloverEnabled: boolean;

  @Prop({ default: '' })
  rolloverStartMonth: string;

  @Prop({ default: 80, min: 10, max: 100 })
  alertThresholdPercent: number;

  @Prop({ default: 20, min: 0, max: 90 })
  savingsTargetPercent: number;

  @Prop({
    type: [
      {
        month: { type: String, required: true },
        monthlyBudget: { type: Number, required: true, min: 0 },
      },
    ],
    default: [],
  })
  monthlyOverrides: Array<{
    month: string;
    monthlyBudget: number;
  }>;

  @Prop({
    type: [
      {
        category: { type: String, required: true, trim: true },
        monthlyLimit: { type: Number, required: true, min: 0 },
        rolloverEnabled: { type: Boolean, default: true },
      },
    ],
    default: [],
  })
  categoryLimits: Array<{
    category: string;
    monthlyLimit: number;
    rolloverEnabled: boolean;
  }>;
}
export const BudgetSchema = SchemaFactory.createForClass(Budget);

@Schema({ timestamps: true, collection: 'backup_logs' })
export class BackupLog {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true })
  userEmail: string;

  @Prop({ required: true })
  userName: string;

  @Prop({ required: true, index: true })
  month: string;

  @Prop({ required: true })
  rootFolderId: string;

  @Prop({ default: '' })
  userFolderId: string;

  @Prop({ default: '' })
  monthFolderId: string;

  @Prop({ default: '' })
  drivePdfFileId: string;

  @Prop({ default: '' })
  driveCsvFileId: string;

  @Prop({ default: '' })
  drivePdfLink: string;

  @Prop({
    type: String,
    required: true,
    enum: ['SUCCESS', 'FAILED', 'SKIPPED'],
    default: 'SUCCESS',
  })
  status: 'SUCCESS' | 'FAILED' | 'SKIPPED';

  @Prop({ default: '' })
  errorMessage: string;

  @Prop({ default: 0 })
  expenseCount: number;

  @Prop({ default: 0 })
  totalExpenses: number;

  @Prop({ type: Date, default: Date.now })
  backedUpAt: Date;
}
export const BackupLogSchema = SchemaFactory.createForClass(BackupLog);
BackupLogSchema.index({ userId: 1, month: 1 }, { unique: true });

export const DRIVE_CONNECTION_MODES = [
  'OAUTH2',
  'WEBHOOK',
  'SERVER_FOLDER',
] as const;
export type DriveConnectionMode = (typeof DRIVE_CONNECTION_MODES)[number];

@Schema({ timestamps: true, collection: 'drive_connections' })
export class DriveConnection {
  @Prop({ required: true, unique: true, index: true })
  userId: string;

  @Prop({ default: true })
  enabled: boolean;

  @Prop({
    type: String,
    required: true,
    enum: DRIVE_CONNECTION_MODES,
    default: 'WEBHOOK',
  })
  connectionMode: DriveConnectionMode;

  @Prop({ default: '', trim: true })
  folderId: string;

  @Prop({ default: '', trim: true })
  folderName: string;

  @Prop({ default: '', trim: true })
  connectedEmail: string;

  @Prop({ default: '', trim: true })
  oauthClientId: string;

  @Prop({ default: '', trim: true })
  oauthClientSecret: string;

  @Prop({ default: '', trim: true })
  oauthRefreshToken: string;

  @Prop({ default: '', trim: true })
  webhookUrl: string;

  @Prop({ default: '', trim: true })
  webhookSecret: string;
}
export const DriveConnectionSchema =
  SchemaFactory.createForClass(DriveConnection);
