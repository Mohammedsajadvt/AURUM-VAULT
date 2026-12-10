import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { BudgetService } from './budget.service.js';
import { BackupController } from './backup.controller.js';
import { DriveBackupService } from './drive-backup.service.js';
import { FinanceController } from './finance.controller.js';
import { FinanceService } from './finance.service.js';
import { HealthController } from './health.controller.js';
import { HobbyService } from './hobby.service.js';
import { IntelligenceService } from './intelligence.service.js';
import { User, UserSchema } from '../auth/schemas/user.schema.js';
import {
  Asset,
  AssetSchema,
  BackupLog,
  BackupLogSchema,
  Bill,
  BillSchema,
  Budget,
  BudgetSchema,
  Category,
  CategorySchema,
  Debt,
  DebtSchema,
  DriveConnection,
  DriveConnectionSchema,
  Earning,
  EarningSchema,
  Emi,
  EmiSchema,
  Expense,
  ExpenseSchema,
  FinanceProfile,
  FinanceProfileSchema,
  HobbyItem,
  HobbyItemSchema,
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
      { name: Earning.name, schema: EarningSchema },
      { name: SavingsGoal.name, schema: SavingsGoalSchema },
      { name: Asset.name, schema: AssetSchema },
      { name: NetWorthSnapshot.name, schema: NetWorthSnapshotSchema },
      { name: HobbyItem.name, schema: HobbyItemSchema },
      { name: Budget.name, schema: BudgetSchema },
      { name: BackupLog.name, schema: BackupLogSchema },
      { name: DriveConnection.name, schema: DriveConnectionSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [HealthController, FinanceController, BackupController],
  providers: [
    FinanceService,
    BudgetService,
    IntelligenceService,
    HobbyService,
    DriveBackupService,
  ],
  exports: [
    FinanceService,
    BudgetService,
    IntelligenceService,
    HobbyService,
    DriveBackupService,
  ],
})
export class FinanceModule {}
