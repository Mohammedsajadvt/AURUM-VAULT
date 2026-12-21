import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { User, UserSchema } from '../auth/schemas/user.schema.js';
import { WhatsAppModule } from '../whatsapp/whatsapp.module.js';
import { BackupCronController } from './backup-cron.controller.js';
import { BackupService } from './backup.service.js';
import { BudgetService } from './budget.service.js';
import { FinanceController } from './finance.controller.js';
import { FinanceService } from './finance.service.js';
import { GdriveService } from './gdrive.service.js';
import { HealthController } from './health.controller.js';
import { HobbyService } from './hobby.service.js';
import { IntelligenceService } from './intelligence.service.js';
import { ReceiptAnalyzerService } from './receipt-analyzer.service.js';
import {
  Asset,
  AssetSchema,
  BackupRecord,
  BackupRecordSchema,
  Bill,
  BillSchema,
  Budget,
  BudgetSchema,
  Category,
  CategorySchema,
  Debt,
  DebtSchema,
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
    WhatsAppModule,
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
      { name: BackupRecord.name, schema: BackupRecordSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [HealthController, FinanceController, BackupCronController],
  providers: [
    FinanceService,
    BudgetService,
    IntelligenceService,
    HobbyService,
    ReceiptAnalyzerService,
    GdriveService,
    BackupService,
  ],
  exports: [
    FinanceService,
    BudgetService,
    IntelligenceService,
    HobbyService,
    ReceiptAnalyzerService,
    GdriveService,
    BackupService,
  ],
})
export class FinanceModule {}
