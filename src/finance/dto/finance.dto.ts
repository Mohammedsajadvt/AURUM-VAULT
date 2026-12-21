import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  ALLOWANCE_FREQUENCIES,
  ASSET_CATEGORIES,
  HOBBY_CATEGORIES,
  HOBBY_STATUSES,
  PAYMENT_METHODS,
  type AllowanceFrequency,
  type AssetCategory,
  type HobbyCategory,
  type HobbyStatus,
  type PaymentMethod,
} from '../schemas/finance.schemas.js';

export class CreateCategoryDto {
  @IsString()
  @MinLength(1)
  name: string;

  @IsOptional()
  @IsIn(['EXPENSE', 'BILL'])
  type?: 'EXPENSE' | 'BILL';

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  quickAmount?: number;
}

export class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  quickAmount?: number;
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  ownerName?: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsString()
  currencySymbol?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  currentSalary?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(31)
  salaryDay?: number;

  @IsOptional()
  @IsBoolean()
  salaryIsFlexible?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  currentBankBalance?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthlySavingsTarget?: number;
}

export class CreateEmiDto {
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  lender?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthlyAmount: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  totalMonths?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  remainingMonths?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(31)
  dueDay?: number;

  @IsOptional()
  @IsBoolean()
  paidCurrentMonth?: boolean;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  interestRateAnnual?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  principalAmount?: number;
}

export class UpdateEmiDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  lender?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthlyAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  totalMonths?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  remainingMonths?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(31)
  dueDay?: number;

  @IsOptional()
  @IsBoolean()
  paidCurrentMonth?: boolean;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  interestRateAnnual?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  principalAmount?: number;
}

export class CreateBillDto {
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  category?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(31)
  dueDay?: number;

  @IsOptional()
  @IsBoolean()
  paidCurrentMonth?: boolean;

  @IsOptional()
  @IsBoolean()
  autopay?: boolean;
}

export class UpdateBillDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  category?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(31)
  dueDay?: number;

  @IsOptional()
  @IsBoolean()
  paidCurrentMonth?: boolean;

  @IsOptional()
  @IsBoolean()
  autopay?: boolean;
}

export class CreateDebtDto {
  @IsString()
  personOrEntity: string;

  @IsOptional()
  @IsIn(['OWED', 'LENT'])
  direction?: 'OWED' | 'LENT';

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  totalAmount: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  paidAmount?: number;

  @IsOptional()
  @IsString()
  dueDate?: string;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  whatsappNumber?: string;

  @IsOptional()
  @IsBoolean()
  autoSendWhatsappReceipt?: boolean;
}

export class UpdateDebtDto {
  @IsOptional()
  @IsString()
  personOrEntity?: string;

  @IsOptional()
  @IsIn(['OWED', 'LENT'])
  direction?: 'OWED' | 'LENT';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  totalAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  paidAmount?: number;

  @IsOptional()
  @IsString()
  dueDate?: string;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  whatsappNumber?: string;

  @IsOptional()
  @IsBoolean()
  autoSendWhatsappReceipt?: boolean;

  @IsOptional()
  @IsIn(['ACTIVE', 'SETTLED'])
  status?: 'ACTIVE' | 'SETTLED';
}

export class RepayDebtDto {
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsBoolean()
  adjustBalance?: boolean;

  @IsOptional()
  @IsBoolean()
  sendWhatsappReceipt?: boolean;

  @IsOptional()
  @IsString()
  transactionId?: string;

  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @IsOptional()
  @IsString()
  paymentApp?: string;

  @IsOptional()
  @IsString()
  paymentDate?: string;

  @IsOptional()
  @IsString()
  proofImageDataUrl?: string;
}

export class AnalyzeDebtReceiptDto {
  @IsString()
  imageDataUrl: string;
}

export class CreateHomeAllowanceDto {
  @IsString()
  recipient: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount: number;

  @IsOptional()
  @IsIn(ALLOWANCE_FREQUENCIES)
  frequency?: AllowanceFrequency;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  intervalMonths?: number;

  @IsString()
  month: string;

  @IsOptional()
  @IsBoolean()
  sentThisMonth?: boolean;

  @IsOptional()
  @IsString()
  note?: string;
}

export class UpdateHomeAllowanceDto {
  @IsOptional()
  @IsString()
  recipient?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount?: number;

  @IsOptional()
  @IsIn(ALLOWANCE_FREQUENCIES)
  frequency?: AllowanceFrequency;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  intervalMonths?: number;

  @IsOptional()
  @IsString()
  month?: string;

  @IsOptional()
  @IsBoolean()
  sentThisMonth?: boolean;

  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateExpenseDto {
  @IsString()
  title: string;

  @IsString()
  @MinLength(1)
  category: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsIn(PAYMENT_METHODS)
  paymentMethod?: PaymentMethod;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsBoolean()
  deductFromBalance?: boolean;
}

export class BatchCreateExpensesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => CreateExpenseDto)
  items: CreateExpenseDto[];
}

export class UpdateExpenseDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  category?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount?: number;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsIn(PAYMENT_METHODS)
  paymentMethod?: PaymentMethod;

  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateEarningDto {
  @IsString()
  @MinLength(1)
  title: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  category?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsIn(PAYMENT_METHODS)
  paymentMethod?: PaymentMethod;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsBoolean()
  creditToBalance?: boolean;
}

export class UpdateEarningDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  category?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount?: number;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsIn(PAYMENT_METHODS)
  paymentMethod?: PaymentMethod;

  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateSavingsGoalDto {
  @IsString()
  title: string;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  targetAmount: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  savedAmount?: number;

  @IsOptional()
  @IsString()
  targetDate?: string;

  @IsOptional()
  @IsIn(['HIGH', 'MEDIUM', 'LOW'])
  priority?: 'HIGH' | 'MEDIUM' | 'LOW';

  @IsOptional()
  @IsBoolean()
  isEmergencyFund?: boolean;

  @IsOptional()
  @IsString()
  note?: string;
}

export class UpdateSavingsGoalDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  targetAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  savedAmount?: number;

  @IsOptional()
  @IsString()
  targetDate?: string;

  @IsOptional()
  @IsIn(['HIGH', 'MEDIUM', 'LOW'])
  priority?: 'HIGH' | 'MEDIUM' | 'LOW';

  @IsOptional()
  @IsBoolean()
  isEmergencyFund?: boolean;

  @IsOptional()
  @IsString()
  note?: string;
}

export class ContributeGoalDto {
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsBoolean()
  deductFromBalance?: boolean;
}

export class CreateAssetDto {
  @IsString()
  @MinLength(1)
  name: string;

  @IsOptional()
  @IsIn(ASSET_CATEGORIES)
  category?: AssetCategory;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  value: number;

  @IsOptional()
  @IsString()
  note?: string;
}

export class UpdateAssetDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsIn(ASSET_CATEGORIES)
  category?: AssetCategory;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  value?: number;

  @IsOptional()
  @IsString()
  note?: string;
}

export class AskAssistantDto {
  @IsString()
  @MinLength(1)
  question: string;

  @IsOptional()
  @IsString()
  month?: string;
}

export class CreateHobbyDto {
  @IsString()
  @MinLength(1)
  title: string;

  @IsOptional()
  @IsIn(HOBBY_CATEGORIES)
  category?: HobbyCategory;

  @IsOptional()
  @IsIn(HOBBY_STATUSES)
  status?: HobbyStatus;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsString()
  subtitle?: string;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  rating?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  spentAmount?: number;

  @IsOptional()
  @IsString()
  sourceUrl?: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class UpdateHobbyDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsIn(HOBBY_CATEGORIES)
  category?: HobbyCategory;

  @IsOptional()
  @IsIn(HOBBY_STATUSES)
  status?: HobbyStatus;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsString()
  subtitle?: string;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  rating?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  spentAmount?: number;

  @IsOptional()
  @IsString()
  sourceUrl?: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class CategoryLimitItemDto {
  @IsString()
  @MinLength(1)
  category: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthlyLimit: number;

  @IsOptional()
  @IsBoolean()
  rolloverEnabled?: boolean;
}

export class MonthlyOverrideItemDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}$/)
  month: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthlyBudget: number;
}

export class UpsertBudgetDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthlyBudget?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  yearlyBudget?: number;

  @IsOptional()
  @IsBoolean()
  rolloverEnabled?: boolean;

  @IsOptional()
  @IsString()
  rolloverStartMonth?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(10)
  @Max(100)
  alertThresholdPercent?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(90)
  savingsTargetPercent?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CategoryLimitItemDto)
  categoryLimits?: CategoryLimitItemDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MonthlyOverrideItemDto)
  monthlyOverrides?: MonthlyOverrideItemDto[];
}

export class SetCategoryLimitDto {
  @IsString()
  @MinLength(1)
  category: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthlyLimit: number;

  @IsOptional()
  @IsBoolean()
  rolloverEnabled?: boolean;
}

export class SetMonthlyOverrideDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}$/)
  month: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthlyBudget: number;
}

export class TriggerGdriveBackupDto {
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}$/)
  month?: string;
}

export class UpdateGdriveBackupSettingsDto {
  @IsOptional()
  @IsBoolean()
  autoBackupEnabled?: boolean;

  @IsOptional()
  @IsString()
  gdriveFolderUrl?: string;
}
