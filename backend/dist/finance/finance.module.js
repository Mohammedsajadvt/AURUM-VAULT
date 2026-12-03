var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { FinanceController } from './finance.controller.js';
import { FinanceService } from './finance.service.js';
import { HealthController } from './health.controller.js';
import { Bill, BillSchema, Category, CategorySchema, Debt, DebtSchema, Emi, EmiSchema, Expense, ExpenseSchema, FinanceProfile, FinanceProfileSchema, HomeAllowance, HomeAllowanceSchema, SavingsGoal, SavingsGoalSchema, } from './schemas/finance.schemas.js';
let FinanceModule = class FinanceModule {
};
FinanceModule = __decorate([
    Module({
        imports: [
            AuthModule,
            MongooseModule.forFeature([
                { name: Category.name, schema: CategorySchema },
                { name: FinanceProfile.name, schema: FinanceProfileSchema },
                { name: Emi.name, schema: EmiSchema },
                { name: Bill.name, schema: BillSchema },
                { name: Debt.name, schema: DebtSchema },
                { name: HomeAllowance.name, schema: HomeAllowanceSchema },
                { name: Expense.name, schema: ExpenseSchema },
                { name: SavingsGoal.name, schema: SavingsGoalSchema },
            ]),
        ],
        controllers: [HealthController, FinanceController],
        providers: [FinanceService],
        exports: [FinanceService],
    })
], FinanceModule);
export { FinanceModule };
//# sourceMappingURL=finance.module.js.map