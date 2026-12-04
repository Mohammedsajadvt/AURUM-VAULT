import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { FinanceController } from './finance.controller.js';
import { FinanceService } from './finance.service.js';
import { HealthController } from './health.controller.js';
import { IntelligenceService } from './intelligence.service.js';
import {
  Asset,
  AssetSchema,
  Bill,
  BillSchema,
  Category,
  CategorySchema,
  Debt,
  DebtSchema,
  Emi,
  EmiSchema,
  Expense,
  ExpenseSchema,
  FinanceProfile,
  FinanceProfileSchema,
  HomeAllowance,
  HomeAllowanceSchema,
  NetWorthSnapshot,
  NetWorthSnapshotSchema,
  SavingsGoal,
  SavingsGoalSchema,
} from './schemas/finance.schemas.js';

@Module({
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
      { name: Asset.name, schema: AssetSchema },
      { name: NetWorthSnapshot.name, schema: NetWorthSnapshotSchema },
    ]),
  ],
  controllers: [HealthController, FinanceController],
  providers: [FinanceService, IntelligenceService],
  exports: [FinanceService, IntelligenceService],
})
export class FinanceModule {}
