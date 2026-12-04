import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import {
  ALLOWANCE_FREQUENCIES,
  ASSET_CATEGORIES,
  PAYMENT_METHODS,
  type AllowanceFrequency,
  type AssetCategory,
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

  @IsString()
  date: string;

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
