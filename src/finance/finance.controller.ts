import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.strategy.js';
import {
  AnalyzeDebtReceiptDto,
  AskAssistantDto,
  BatchCreateExpensesDto,
  ContributeGoalDto,
  CreateAssetDto,
  CreateBillDto,
  CreateCategoryDto,
  CreateDebtDto,
  CreateEarningDto,
  CreateEmiDto,
  CreateExpenseDto,
  CreateHobbyDto,
  CreateHomeAllowanceDto,
  CreateSavingsGoalDto,
  RepayDebtDto,
  SetCategoryLimitDto,
  SetMonthlyOverrideDto,
  TriggerGdriveBackupDto,
  UpdateAssetDto,
  UpdateBillDto,
  UpdateCategoryDto,
  UpdateDebtDto,
  UpdateEarningDto,
  UpdateEmiDto,
  UpdateExpenseDto,
  UpdateGdriveBackupSettingsDto,
  UpdateHobbyDto,
  UpdateHomeAllowanceDto,
  UpdateProfileDto,
  UpdateSavingsGoalDto,
  UpsertBudgetDto,
} from './dto/finance.dto.js';
import { BackupService } from './backup.service.js';
import { BudgetService } from './budget.service.js';
import { FinanceService } from './finance.service.js';
import { HobbyService } from './hobby.service.js';
import { IntelligenceService } from './intelligence.service.js';
import { ReceiptAnalyzerService } from './receipt-analyzer.service.js';
import type { HobbyCategory, HobbyStatus } from './schemas/finance.schemas.js';

@Controller('api')
@UseGuards(JwtAuthGuard)
export class FinanceController {
  constructor(
    private readonly financeService: FinanceService,
    private readonly budgetService: BudgetService,
    private readonly intelligenceService: IntelligenceService,
    private readonly hobbyService: HobbyService,
    private readonly receiptAnalyzerService: ReceiptAnalyzerService,
    private readonly backupService: BackupService,
  ) {}

  // Hobby Tracker & Live Web Search
  @Get('hobbies/search')
  searchHobbies(
    @Query('q') q?: string,
    @Query('category') category?: HobbyCategory,
  ) {
    return this.hobbyService.searchInternet(q ?? '', category ?? 'MOVIE');
  }

  @Get('hobbies')
  listHobbies(
    @CurrentUser() user: AuthUser,
    @Query('category') category?: HobbyCategory,
    @Query('status') status?: HobbyStatus,
  ) {
    return this.hobbyService.listHobbies(user.userId, category, status);
  }

  @Post('hobbies')
  createHobby(@CurrentUser() user: AuthUser, @Body() dto: CreateHobbyDto) {
    return this.hobbyService.createHobby(user.userId, dto);
  }

  @Patch('hobbies/:id')
  updateHobby(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateHobbyDto,
  ) {
    return this.hobbyService.updateHobby(user.userId, id, dto);
  }

  @Delete('hobbies/:id')
  deleteHobby(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.hobbyService.deleteHobby(user.userId, id);
  }

  @Get('intelligence')
  getIntelligence(
    @CurrentUser() user: AuthUser,
    @Query('month') month?: string,
  ) {
    return this.intelligenceService.getIntelligence(
      user.userId,
      month,
      user.name,
    );
  }

  @Post('assistant/ask')
  askAssistant(
    @CurrentUser() user: AuthUser,
    @Body() dto: AskAssistantDto,
  ) {
    return this.intelligenceService.askAssistant(
      user.userId,
      dto,
      user.name,
    );
  }

  // Assets (for Net Worth tracking)
  @Get('assets')
  listAssets(@CurrentUser() user: AuthUser) {
    return this.intelligenceService.listAssets(user.userId);
  }

  @Post('assets')
  createAsset(@CurrentUser() user: AuthUser, @Body() dto: CreateAssetDto) {
    return this.intelligenceService.createAsset(user.userId, dto);
  }

  @Patch('assets/:id')
  updateAsset(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateAssetDto,
  ) {
    return this.intelligenceService.updateAsset(user.userId, id, dto);
  }

  @Delete('assets/:id')
  deleteAsset(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.intelligenceService.deleteAsset(user.userId, id);
  }

  @Get('dashboard')
  getDashboard(
    @CurrentUser() user: AuthUser,
    @Query('month') month?: string,
  ) {
    return this.financeService.getDashboard(user.userId, month, user.name);
  }

  @Post('dashboard/new-month')
  startNewMonth(@CurrentUser() user: AuthUser) {
    return this.financeService.startNewMonth(user.userId);
  }

  // Dynamic Categories (Expense & Bill)
  @Get('categories')
  listCategories(
    @CurrentUser() user: AuthUser,
    @Query('type') type?: 'EXPENSE' | 'BILL',
  ) {
    return this.financeService.listCategories(user.userId, type);
  }

  @Post('categories')
  createCategory(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateCategoryDto,
  ) {
    return this.financeService.createCategory(user.userId, dto);
  }

  @Patch('categories/:id')
  updateCategory(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.financeService.updateCategory(user.userId, id, dto);
  }

  @Delete('categories/:id')
  deleteCategory(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.financeService.deleteCategory(user.userId, id);
  }

  // Profile (Current Salary & Bank Balance)
  @Get('profile')
  getProfile(@CurrentUser() user: AuthUser) {
    return this.financeService.getOrCreateProfile(user.userId, user.name);
  }

  @Patch('profile')
  updateProfile(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.financeService.updateProfile(user.userId, dto);
  }

  @Patch('profile/toggle-salary-credited')
  toggleSalaryCredited(
    @CurrentUser() user: AuthUser,
    @Query('month') month?: string,
    @Query('adjustBalance') adjustBalance?: string,
  ) {
    return this.financeService.toggleSalaryCredited(
      user.userId,
      month,
      adjustBalance !== 'false',
      user.name,
    );
  }

  // EMIs
  @Get('emis')
  listEmis(@CurrentUser() user: AuthUser) {
    return this.financeService.listEmis(user.userId);
  }

  @Post('emis')
  createEmi(@CurrentUser() user: AuthUser, @Body() dto: CreateEmiDto) {
    return this.financeService.createEmi(user.userId, dto);
  }

  @Patch('emis/:id')
  updateEmi(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateEmiDto,
  ) {
    return this.financeService.updateEmi(user.userId, id, dto);
  }

  @Patch('emis/:id/toggle-paid')
  toggleEmiPaid(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('adjustBalance') adjustBalance?: string,
  ) {
    return this.financeService.toggleEmiPaid(
      user.userId,
      id,
      adjustBalance === 'true',
    );
  }

  @Delete('emis/:id')
  deleteEmi(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.financeService.deleteEmi(user.userId, id);
  }

  // Bills
  @Get('bills')
  listBills(@CurrentUser() user: AuthUser) {
    return this.financeService.listBills(user.userId);
  }

  @Post('bills')
  createBill(@CurrentUser() user: AuthUser, @Body() dto: CreateBillDto) {
    return this.financeService.createBill(user.userId, dto);
  }

  @Patch('bills/:id')
  updateBill(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateBillDto,
  ) {
    return this.financeService.updateBill(user.userId, id, dto);
  }

  @Patch('bills/:id/toggle-paid')
  toggleBillPaid(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('adjustBalance') adjustBalance?: string,
  ) {
    return this.financeService.toggleBillPaid(
      user.userId,
      id,
      adjustBalance === 'true',
    );
  }

  @Delete('bills/:id')
  deleteBill(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.financeService.deleteBill(user.userId, id);
  }

  // Debts
  @Get('debts')
  listDebts(@CurrentUser() user: AuthUser) {
    return this.financeService.listDebts(user.userId);
  }

  @Post('debts/analyze-receipt')
  analyzeDebtReceipt(@Body() dto: AnalyzeDebtReceiptDto) {
    return this.receiptAnalyzerService.analyzeReceiptScreenshot(
      dto.imageDataUrl,
    );
  }

  @Post('debts')
  createDebt(@CurrentUser() user: AuthUser, @Body() dto: CreateDebtDto) {
    return this.financeService.createDebt(user.userId, dto);
  }

  @Patch('debts/:id')
  updateDebt(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateDebtDto,
  ) {
    return this.financeService.updateDebt(user.userId, id, dto);
  }

  @Post('debts/:id/repay')
  repayDebt(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: RepayDebtDto,
  ) {
    return this.financeService.repayDebt(user.userId, id, dto, user.name);
  }

  @Post('debts/:id/send-whatsapp')
  sendDebtWhatsappReceipt(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.financeService.sendDebtWhatsappReceipt(
      user.userId,
      id,
      user.name,
    );
  }

  @Delete('debts/:id')
  deleteDebt(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.financeService.deleteDebt(user.userId, id);
  }

  // Home Allowances
  @Get('home-allowances')
  listHomeAllowances(
    @CurrentUser() user: AuthUser,
    @Query('month') month?: string,
  ) {
    return this.financeService.listHomeAllowances(user.userId, month);
  }

  @Post('home-allowances')
  createHomeAllowance(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateHomeAllowanceDto,
  ) {
    return this.financeService.createHomeAllowance(user.userId, dto);
  }

  @Patch('home-allowances/:id')
  updateHomeAllowance(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateHomeAllowanceDto,
  ) {
    return this.financeService.updateHomeAllowance(user.userId, id, dto);
  }

  @Patch('home-allowances/:id/toggle-sent')
  toggleAllowanceSent(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('adjustBalance') adjustBalance?: string,
    @Query('month') month?: string,
  ) {
    return this.financeService.toggleAllowanceSent(
      user.userId,
      id,
      adjustBalance === 'true',
      month,
    );
  }

  @Delete('home-allowances/:id')
  deleteHomeAllowance(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.financeService.deleteHomeAllowance(user.userId, id);
  }

  // Personal Expenses
  @Get('expenses')
  listExpenses(
    @CurrentUser() user: AuthUser,
    @Query('month') month?: string,
    @Query('category') category?: string,
  ) {
    return this.financeService.listExpenses(user.userId, month, category);
  }

  @Post('expenses')
  createExpense(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateExpenseDto,
  ) {
    return this.financeService.createExpense(user.userId, dto);
  }

  @Post('expenses/batch')
  createExpensesBatch(
    @CurrentUser() user: AuthUser,
    @Body() dto: BatchCreateExpensesDto,
  ) {
    return this.financeService.createExpensesBatch(user.userId, dto);
  }

  @Patch('expenses/:id')
  updateExpense(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.financeService.updateExpense(user.userId, id, dto);
  }

  @Delete('expenses/:id')
  deleteExpense(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.financeService.deleteExpense(user.userId, id);
  }

  // Earnings (Cashback, Incentives & Extra Income)
  @Get('earnings')
  listEarnings(
    @CurrentUser() user: AuthUser,
    @Query('month') month?: string,
    @Query('category') category?: string,
  ) {
    return this.financeService.listEarnings(user.userId, month, category);
  }

  @Post('earnings')
  createEarning(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateEarningDto,
  ) {
    return this.financeService.createEarning(user.userId, dto);
  }

  @Patch('earnings/:id')
  updateEarning(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateEarningDto,
  ) {
    return this.financeService.updateEarning(user.userId, id, dto);
  }

  @Delete('earnings/:id')
  deleteEarning(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.financeService.deleteEarning(user.userId, id);
  }

  // Savings Goals
  @Get('goals')
  listGoals(@CurrentUser() user: AuthUser) {
    return this.financeService.listGoals(user.userId);
  }

  @Post('goals')
  createGoal(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSavingsGoalDto,
  ) {
    return this.financeService.createGoal(user.userId, dto);
  }

  @Patch('goals/:id')
  updateGoal(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateSavingsGoalDto,
  ) {
    return this.financeService.updateGoal(user.userId, id, dto);
  }

  @Post('goals/:id/contribute')
  contributeGoal(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: ContributeGoalDto,
  ) {
    return this.financeService.contributeGoal(user.userId, id, dto);
  }

  @Delete('goals/:id')
  deleteGoal(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.financeService.deleteGoal(user.userId, id);
  }

  // Advanced Budgeting
  @Get('budgets')
  getBudgetSummary(
    @CurrentUser() user: AuthUser,
    @Query('month') month?: string,
  ) {
    return this.budgetService.getBudgetSummary(user.userId, month, user.name);
  }

  @Put('budgets')
  upsertBudget(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpsertBudgetDto,
    @Query('month') month?: string,
  ) {
    return this.budgetService.upsertBudget(user.userId, dto, month);
  }

  @Put('budgets/category-limit')
  setCategoryLimit(
    @CurrentUser() user: AuthUser,
    @Body() dto: SetCategoryLimitDto,
    @Query('month') month?: string,
  ) {
    return this.budgetService.setCategoryLimit(user.userId, dto, month);
  }

  @Put('budgets/override')
  setMonthlyOverride(
    @CurrentUser() user: AuthUser,
    @Body() dto: SetMonthlyOverrideDto,
  ) {
    return this.budgetService.setMonthlyOverride(user.userId, dto);
  }

  @Delete('budgets/override/:month')
  clearMonthlyOverride(
    @CurrentUser() user: AuthUser,
    @Param('month') month: string,
  ) {
    return this.budgetService.clearMonthlyOverride(user.userId, month);
  }

  @Post('budgets/apply-recommended')
  applyRecommendedBudget(
    @CurrentUser() user: AuthUser,
    @Query('month') month?: string,
    @Query('includeCategories') includeCategories?: string,
  ) {
    return this.budgetService.applyRecommendedBudget(
      user.userId,
      month,
      includeCategories !== 'false',
    );
  }

  // Monthly Report PDF -> Google Drive Backups (Web App + Cron + CLI)
  @Get('backups/gdrive')
  getGdriveBackupStatus(@CurrentUser() user: AuthUser) {
    return this.backupService.getGdriveBackupStatusWithCatchUp(user.userId);
  }

  @Post('backups/gdrive/monthly-pdf')
  triggerGdriveMonthlyPdfBackup(
    @CurrentUser() user: AuthUser,
    @Body() dto: TriggerGdriveBackupDto,
    @Query('month') monthQuery?: string,
  ) {
    return this.backupService.backupUserMonthlyPdf(
      user.userId,
      dto.month || monthQuery,
      'WEB',
    );
  }

  @Patch('backups/gdrive/settings')
  updateGdriveBackupSettings(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateGdriveBackupSettingsDto,
  ) {
    return this.backupService.updateBackupSettings(user.userId, {
      autoBackupEnabled: dto.autoBackupEnabled,
      gdriveFolderUrl: dto.gdriveFolderUrl,
    });
  }

  @Get('backups/gdrive/download')
  async downloadMonthlyReportPdf(
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
    @Query('month') month?: string,
  ) {
    const { fileName, buffer } = await this.backupService.buildUserMonthlyPdf(
      user.userId,
      month,
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buffer);
  }
}
