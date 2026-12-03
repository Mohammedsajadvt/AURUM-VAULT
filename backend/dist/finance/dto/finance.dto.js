var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, Min, MinLength, } from 'class-validator';
import { ALLOWANCE_FREQUENCIES, PAYMENT_METHODS, } from '../schemas/finance.schemas.js';
export class CreateCategoryDto {
    name;
    type;
    icon;
    quickAmount;
}
__decorate([
    IsString(),
    MinLength(1),
    __metadata("design:type", String)
], CreateCategoryDto.prototype, "name", void 0);
__decorate([
    IsOptional(),
    IsIn(['EXPENSE', 'BILL']),
    __metadata("design:type", String)
], CreateCategoryDto.prototype, "type", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], CreateCategoryDto.prototype, "icon", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], CreateCategoryDto.prototype, "quickAmount", void 0);
export class UpdateCategoryDto {
    name;
    icon;
    quickAmount;
}
__decorate([
    IsOptional(),
    IsString(),
    MinLength(1),
    __metadata("design:type", String)
], UpdateCategoryDto.prototype, "name", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateCategoryDto.prototype, "icon", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], UpdateCategoryDto.prototype, "quickAmount", void 0);
export class UpdateProfileDto {
    ownerName;
    currency;
    currencySymbol;
    currentSalary;
    salaryDay;
    currentBankBalance;
    monthlySavingsTarget;
}
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateProfileDto.prototype, "ownerName", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateProfileDto.prototype, "currency", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateProfileDto.prototype, "currencySymbol", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], UpdateProfileDto.prototype, "currentSalary", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    Max(31),
    __metadata("design:type", Number)
], UpdateProfileDto.prototype, "salaryDay", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    __metadata("design:type", Number)
], UpdateProfileDto.prototype, "currentBankBalance", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], UpdateProfileDto.prototype, "monthlySavingsTarget", void 0);
export class CreateEmiDto {
    title;
    lender;
    monthlyAmount;
    totalMonths;
    remainingMonths;
    dueDay;
    paidCurrentMonth;
    active;
}
__decorate([
    IsString(),
    __metadata("design:type", String)
], CreateEmiDto.prototype, "title", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], CreateEmiDto.prototype, "lender", void 0);
__decorate([
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], CreateEmiDto.prototype, "monthlyAmount", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    __metadata("design:type", Number)
], CreateEmiDto.prototype, "totalMonths", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(0),
    __metadata("design:type", Number)
], CreateEmiDto.prototype, "remainingMonths", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    Max(31),
    __metadata("design:type", Number)
], CreateEmiDto.prototype, "dueDay", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], CreateEmiDto.prototype, "paidCurrentMonth", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], CreateEmiDto.prototype, "active", void 0);
export class UpdateEmiDto {
    title;
    lender;
    monthlyAmount;
    totalMonths;
    remainingMonths;
    dueDay;
    paidCurrentMonth;
    active;
}
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateEmiDto.prototype, "title", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateEmiDto.prototype, "lender", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], UpdateEmiDto.prototype, "monthlyAmount", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    __metadata("design:type", Number)
], UpdateEmiDto.prototype, "totalMonths", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(0),
    __metadata("design:type", Number)
], UpdateEmiDto.prototype, "remainingMonths", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    Max(31),
    __metadata("design:type", Number)
], UpdateEmiDto.prototype, "dueDay", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], UpdateEmiDto.prototype, "paidCurrentMonth", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], UpdateEmiDto.prototype, "active", void 0);
export class CreateBillDto {
    title;
    category;
    amount;
    dueDay;
    paidCurrentMonth;
    autopay;
}
__decorate([
    IsString(),
    __metadata("design:type", String)
], CreateBillDto.prototype, "title", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MinLength(1),
    __metadata("design:type", String)
], CreateBillDto.prototype, "category", void 0);
__decorate([
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], CreateBillDto.prototype, "amount", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    Max(31),
    __metadata("design:type", Number)
], CreateBillDto.prototype, "dueDay", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], CreateBillDto.prototype, "paidCurrentMonth", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], CreateBillDto.prototype, "autopay", void 0);
export class UpdateBillDto {
    title;
    category;
    amount;
    dueDay;
    paidCurrentMonth;
    autopay;
}
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateBillDto.prototype, "title", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MinLength(1),
    __metadata("design:type", String)
], UpdateBillDto.prototype, "category", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], UpdateBillDto.prototype, "amount", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    Max(31),
    __metadata("design:type", Number)
], UpdateBillDto.prototype, "dueDay", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], UpdateBillDto.prototype, "paidCurrentMonth", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], UpdateBillDto.prototype, "autopay", void 0);
export class CreateDebtDto {
    personOrEntity;
    direction;
    totalAmount;
    paidAmount;
    dueDate;
    note;
}
__decorate([
    IsString(),
    __metadata("design:type", String)
], CreateDebtDto.prototype, "personOrEntity", void 0);
__decorate([
    IsOptional(),
    IsIn(['OWED', 'LENT']),
    __metadata("design:type", String)
], CreateDebtDto.prototype, "direction", void 0);
__decorate([
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], CreateDebtDto.prototype, "totalAmount", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], CreateDebtDto.prototype, "paidAmount", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], CreateDebtDto.prototype, "dueDate", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], CreateDebtDto.prototype, "note", void 0);
export class UpdateDebtDto {
    personOrEntity;
    direction;
    totalAmount;
    paidAmount;
    dueDate;
    note;
    status;
}
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateDebtDto.prototype, "personOrEntity", void 0);
__decorate([
    IsOptional(),
    IsIn(['OWED', 'LENT']),
    __metadata("design:type", String)
], UpdateDebtDto.prototype, "direction", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], UpdateDebtDto.prototype, "totalAmount", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], UpdateDebtDto.prototype, "paidAmount", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateDebtDto.prototype, "dueDate", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateDebtDto.prototype, "note", void 0);
__decorate([
    IsOptional(),
    IsIn(['ACTIVE', 'SETTLED']),
    __metadata("design:type", String)
], UpdateDebtDto.prototype, "status", void 0);
export class RepayDebtDto {
    amount;
    adjustBalance;
}
__decorate([
    Type(() => Number),
    IsNumber(),
    Min(0.01),
    __metadata("design:type", Number)
], RepayDebtDto.prototype, "amount", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], RepayDebtDto.prototype, "adjustBalance", void 0);
export class CreateHomeAllowanceDto {
    recipient;
    amount;
    frequency;
    intervalMonths;
    month;
    sentThisMonth;
    note;
}
__decorate([
    IsString(),
    __metadata("design:type", String)
], CreateHomeAllowanceDto.prototype, "recipient", void 0);
__decorate([
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], CreateHomeAllowanceDto.prototype, "amount", void 0);
__decorate([
    IsOptional(),
    IsIn(ALLOWANCE_FREQUENCIES),
    __metadata("design:type", String)
], CreateHomeAllowanceDto.prototype, "frequency", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    Max(24),
    __metadata("design:type", Number)
], CreateHomeAllowanceDto.prototype, "intervalMonths", void 0);
__decorate([
    IsString(),
    __metadata("design:type", String)
], CreateHomeAllowanceDto.prototype, "month", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], CreateHomeAllowanceDto.prototype, "sentThisMonth", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], CreateHomeAllowanceDto.prototype, "note", void 0);
export class UpdateHomeAllowanceDto {
    recipient;
    amount;
    frequency;
    intervalMonths;
    month;
    sentThisMonth;
    note;
}
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateHomeAllowanceDto.prototype, "recipient", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], UpdateHomeAllowanceDto.prototype, "amount", void 0);
__decorate([
    IsOptional(),
    IsIn(ALLOWANCE_FREQUENCIES),
    __metadata("design:type", String)
], UpdateHomeAllowanceDto.prototype, "frequency", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsInt(),
    Min(1),
    Max(24),
    __metadata("design:type", Number)
], UpdateHomeAllowanceDto.prototype, "intervalMonths", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateHomeAllowanceDto.prototype, "month", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], UpdateHomeAllowanceDto.prototype, "sentThisMonth", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateHomeAllowanceDto.prototype, "note", void 0);
export class CreateExpenseDto {
    title;
    category;
    amount;
    date;
    paymentMethod;
    note;
    deductFromBalance;
}
__decorate([
    IsString(),
    __metadata("design:type", String)
], CreateExpenseDto.prototype, "title", void 0);
__decorate([
    IsString(),
    MinLength(1),
    __metadata("design:type", String)
], CreateExpenseDto.prototype, "category", void 0);
__decorate([
    Type(() => Number),
    IsNumber(),
    Min(0.01),
    __metadata("design:type", Number)
], CreateExpenseDto.prototype, "amount", void 0);
__decorate([
    IsString(),
    __metadata("design:type", String)
], CreateExpenseDto.prototype, "date", void 0);
__decorate([
    IsOptional(),
    IsIn(PAYMENT_METHODS),
    __metadata("design:type", String)
], CreateExpenseDto.prototype, "paymentMethod", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], CreateExpenseDto.prototype, "note", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], CreateExpenseDto.prototype, "deductFromBalance", void 0);
export class UpdateExpenseDto {
    title;
    category;
    amount;
    date;
    paymentMethod;
    note;
}
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateExpenseDto.prototype, "title", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MinLength(1),
    __metadata("design:type", String)
], UpdateExpenseDto.prototype, "category", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(0.01),
    __metadata("design:type", Number)
], UpdateExpenseDto.prototype, "amount", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateExpenseDto.prototype, "date", void 0);
__decorate([
    IsOptional(),
    IsIn(PAYMENT_METHODS),
    __metadata("design:type", String)
], UpdateExpenseDto.prototype, "paymentMethod", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateExpenseDto.prototype, "note", void 0);
export class CreateSavingsGoalDto {
    title;
    targetAmount;
    savedAmount;
    targetDate;
    priority;
    note;
}
__decorate([
    IsString(),
    __metadata("design:type", String)
], CreateSavingsGoalDto.prototype, "title", void 0);
__decorate([
    Type(() => Number),
    IsNumber(),
    Min(1),
    __metadata("design:type", Number)
], CreateSavingsGoalDto.prototype, "targetAmount", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], CreateSavingsGoalDto.prototype, "savedAmount", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], CreateSavingsGoalDto.prototype, "targetDate", void 0);
__decorate([
    IsOptional(),
    IsIn(['HIGH', 'MEDIUM', 'LOW']),
    __metadata("design:type", String)
], CreateSavingsGoalDto.prototype, "priority", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], CreateSavingsGoalDto.prototype, "note", void 0);
export class UpdateSavingsGoalDto {
    title;
    targetAmount;
    savedAmount;
    targetDate;
    priority;
    note;
}
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateSavingsGoalDto.prototype, "title", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(1),
    __metadata("design:type", Number)
], UpdateSavingsGoalDto.prototype, "targetAmount", void 0);
__decorate([
    IsOptional(),
    Type(() => Number),
    IsNumber(),
    Min(0),
    __metadata("design:type", Number)
], UpdateSavingsGoalDto.prototype, "savedAmount", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateSavingsGoalDto.prototype, "targetDate", void 0);
__decorate([
    IsOptional(),
    IsIn(['HIGH', 'MEDIUM', 'LOW']),
    __metadata("design:type", String)
], UpdateSavingsGoalDto.prototype, "priority", void 0);
__decorate([
    IsOptional(),
    IsString(),
    __metadata("design:type", String)
], UpdateSavingsGoalDto.prototype, "note", void 0);
export class ContributeGoalDto {
    amount;
    deductFromBalance;
}
__decorate([
    Type(() => Number),
    IsNumber(),
    Min(0.01),
    __metadata("design:type", Number)
], ContributeGoalDto.prototype, "amount", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], ContributeGoalDto.prototype, "deductFromBalance", void 0);
//# sourceMappingURL=finance.dto.js.map