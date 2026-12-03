import { type AllowanceFrequency, type PaymentMethod } from '../schemas/finance.schemas.js';
export declare class CreateCategoryDto {
    name: string;
    type?: 'EXPENSE' | 'BILL';
    icon?: string;
    quickAmount?: number;
}
export declare class UpdateCategoryDto {
    name?: string;
    icon?: string;
    quickAmount?: number;
}
export declare class UpdateProfileDto {
    ownerName?: string;
    currency?: string;
    currencySymbol?: string;
    currentSalary?: number;
    salaryDay?: number;
    currentBankBalance?: number;
    monthlySavingsTarget?: number;
}
export declare class CreateEmiDto {
    title: string;
    lender?: string;
    monthlyAmount: number;
    totalMonths?: number;
    remainingMonths?: number;
    dueDay?: number;
    paidCurrentMonth?: boolean;
    active?: boolean;
}
export declare class UpdateEmiDto {
    title?: string;
    lender?: string;
    monthlyAmount?: number;
    totalMonths?: number;
    remainingMonths?: number;
    dueDay?: number;
    paidCurrentMonth?: boolean;
    active?: boolean;
}
export declare class CreateBillDto {
    title: string;
    category?: string;
    amount: number;
    dueDay?: number;
    paidCurrentMonth?: boolean;
    autopay?: boolean;
}
export declare class UpdateBillDto {
    title?: string;
    category?: string;
    amount?: number;
    dueDay?: number;
    paidCurrentMonth?: boolean;
    autopay?: boolean;
}
export declare class CreateDebtDto {
    personOrEntity: string;
    direction?: 'OWED' | 'LENT';
    totalAmount: number;
    paidAmount?: number;
    dueDate?: string;
    note?: string;
}
export declare class UpdateDebtDto {
    personOrEntity?: string;
    direction?: 'OWED' | 'LENT';
    totalAmount?: number;
    paidAmount?: number;
    dueDate?: string;
    note?: string;
    status?: 'ACTIVE' | 'SETTLED';
}
export declare class RepayDebtDto {
    amount: number;
    adjustBalance?: boolean;
}
export declare class CreateHomeAllowanceDto {
    recipient: string;
    amount: number;
    frequency?: AllowanceFrequency;
    intervalMonths?: number;
    month: string;
    sentThisMonth?: boolean;
    note?: string;
}
export declare class UpdateHomeAllowanceDto {
    recipient?: string;
    amount?: number;
    frequency?: AllowanceFrequency;
    intervalMonths?: number;
    month?: string;
    sentThisMonth?: boolean;
    note?: string;
}
export declare class CreateExpenseDto {
    title: string;
    category: string;
    amount: number;
    date: string;
    paymentMethod?: PaymentMethod;
    note?: string;
    deductFromBalance?: boolean;
}
export declare class UpdateExpenseDto {
    title?: string;
    category?: string;
    amount?: number;
    date?: string;
    paymentMethod?: PaymentMethod;
    note?: string;
}
export declare class CreateSavingsGoalDto {
    title: string;
    targetAmount: number;
    savedAmount?: number;
    targetDate?: string;
    priority?: 'HIGH' | 'MEDIUM' | 'LOW';
    note?: string;
}
export declare class UpdateSavingsGoalDto {
    title?: string;
    targetAmount?: number;
    savedAmount?: number;
    targetDate?: string;
    priority?: 'HIGH' | 'MEDIUM' | 'LOW';
    note?: string;
}
export declare class ContributeGoalDto {
    amount: number;
    deductFromBalance?: boolean;
}
