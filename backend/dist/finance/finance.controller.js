var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards, } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { ContributeGoalDto, CreateBillDto, CreateCategoryDto, CreateDebtDto, CreateEmiDto, CreateExpenseDto, CreateHomeAllowanceDto, CreateSavingsGoalDto, RepayDebtDto, UpdateBillDto, UpdateCategoryDto, UpdateDebtDto, UpdateEmiDto, UpdateExpenseDto, UpdateHomeAllowanceDto, UpdateProfileDto, UpdateSavingsGoalDto, } from './dto/finance.dto.js';
import { FinanceService } from './finance.service.js';
let FinanceController = class FinanceController {
    financeService;
    constructor(financeService) {
        this.financeService = financeService;
    }
    getDashboard(user, month) {
        return this.financeService.getDashboard(user.userId, month, user.name);
    }
    startNewMonth(user) {
        return this.financeService.startNewMonth(user.userId);
    }
    listCategories(user, type) {
        return this.financeService.listCategories(user.userId, type);
    }
    createCategory(user, dto) {
        return this.financeService.createCategory(user.userId, dto);
    }
    updateCategory(user, id, dto) {
        return this.financeService.updateCategory(user.userId, id, dto);
    }
    deleteCategory(user, id) {
        return this.financeService.deleteCategory(user.userId, id);
    }
    getProfile(user) {
        return this.financeService.getOrCreateProfile(user.userId, user.name);
    }
    updateProfile(user, dto) {
        return this.financeService.updateProfile(user.userId, dto);
    }
    listEmis(user) {
        return this.financeService.listEmis(user.userId);
    }
    createEmi(user, dto) {
        return this.financeService.createEmi(user.userId, dto);
    }
    updateEmi(user, id, dto) {
        return this.financeService.updateEmi(user.userId, id, dto);
    }
    toggleEmiPaid(user, id, adjustBalance) {
        return this.financeService.toggleEmiPaid(user.userId, id, adjustBalance === 'true');
    }
    deleteEmi(user, id) {
        return this.financeService.deleteEmi(user.userId, id);
    }
    listBills(user) {
        return this.financeService.listBills(user.userId);
    }
    createBill(user, dto) {
        return this.financeService.createBill(user.userId, dto);
    }
    updateBill(user, id, dto) {
        return this.financeService.updateBill(user.userId, id, dto);
    }
    toggleBillPaid(user, id, adjustBalance) {
        return this.financeService.toggleBillPaid(user.userId, id, adjustBalance === 'true');
    }
    deleteBill(user, id) {
        return this.financeService.deleteBill(user.userId, id);
    }
    listDebts(user) {
        return this.financeService.listDebts(user.userId);
    }
    createDebt(user, dto) {
        return this.financeService.createDebt(user.userId, dto);
    }
    updateDebt(user, id, dto) {
        return this.financeService.updateDebt(user.userId, id, dto);
    }
    repayDebt(user, id, dto) {
        return this.financeService.repayDebt(user.userId, id, dto);
    }
    deleteDebt(user, id) {
        return this.financeService.deleteDebt(user.userId, id);
    }
    listHomeAllowances(user, month) {
        return this.financeService.listHomeAllowances(user.userId, month);
    }
    createHomeAllowance(user, dto) {
        return this.financeService.createHomeAllowance(user.userId, dto);
    }
    updateHomeAllowance(user, id, dto) {
        return this.financeService.updateHomeAllowance(user.userId, id, dto);
    }
    toggleAllowanceSent(user, id, adjustBalance, month) {
        return this.financeService.toggleAllowanceSent(user.userId, id, adjustBalance === 'true', month);
    }
    deleteHomeAllowance(user, id) {
        return this.financeService.deleteHomeAllowance(user.userId, id);
    }
    listExpenses(user, month, category) {
        return this.financeService.listExpenses(user.userId, month, category);
    }
    createExpense(user, dto) {
        return this.financeService.createExpense(user.userId, dto);
    }
    updateExpense(user, id, dto) {
        return this.financeService.updateExpense(user.userId, id, dto);
    }
    deleteExpense(user, id) {
        return this.financeService.deleteExpense(user.userId, id);
    }
    listGoals(user) {
        return this.financeService.listGoals(user.userId);
    }
    createGoal(user, dto) {
        return this.financeService.createGoal(user.userId, dto);
    }
    updateGoal(user, id, dto) {
        return this.financeService.updateGoal(user.userId, id, dto);
    }
    contributeGoal(user, id, dto) {
        return this.financeService.contributeGoal(user.userId, id, dto);
    }
    deleteGoal(user, id) {
        return this.financeService.deleteGoal(user.userId, id);
    }
};
__decorate([
    Get('dashboard'),
    __param(0, CurrentUser()),
    __param(1, Query('month')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "getDashboard", null);
__decorate([
    Post('dashboard/new-month'),
    __param(0, CurrentUser()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "startNewMonth", null);
__decorate([
    Get('categories'),
    __param(0, CurrentUser()),
    __param(1, Query('type')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "listCategories", null);
__decorate([
    Post('categories'),
    __param(0, CurrentUser()),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateCategoryDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "createCategory", null);
__decorate([
    Patch('categories/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __param(2, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, UpdateCategoryDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "updateCategory", null);
__decorate([
    Delete('categories/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "deleteCategory", null);
__decorate([
    Get('profile'),
    __param(0, CurrentUser()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "getProfile", null);
__decorate([
    Patch('profile'),
    __param(0, CurrentUser()),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, UpdateProfileDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "updateProfile", null);
__decorate([
    Get('emis'),
    __param(0, CurrentUser()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "listEmis", null);
__decorate([
    Post('emis'),
    __param(0, CurrentUser()),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateEmiDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "createEmi", null);
__decorate([
    Patch('emis/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __param(2, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, UpdateEmiDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "updateEmi", null);
__decorate([
    Patch('emis/:id/toggle-paid'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __param(2, Query('adjustBalance')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "toggleEmiPaid", null);
__decorate([
    Delete('emis/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "deleteEmi", null);
__decorate([
    Get('bills'),
    __param(0, CurrentUser()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "listBills", null);
__decorate([
    Post('bills'),
    __param(0, CurrentUser()),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateBillDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "createBill", null);
__decorate([
    Patch('bills/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __param(2, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, UpdateBillDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "updateBill", null);
__decorate([
    Patch('bills/:id/toggle-paid'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __param(2, Query('adjustBalance')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "toggleBillPaid", null);
__decorate([
    Delete('bills/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "deleteBill", null);
__decorate([
    Get('debts'),
    __param(0, CurrentUser()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "listDebts", null);
__decorate([
    Post('debts'),
    __param(0, CurrentUser()),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateDebtDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "createDebt", null);
__decorate([
    Patch('debts/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __param(2, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, UpdateDebtDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "updateDebt", null);
__decorate([
    Post('debts/:id/repay'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __param(2, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, RepayDebtDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "repayDebt", null);
__decorate([
    Delete('debts/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "deleteDebt", null);
__decorate([
    Get('home-allowances'),
    __param(0, CurrentUser()),
    __param(1, Query('month')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "listHomeAllowances", null);
__decorate([
    Post('home-allowances'),
    __param(0, CurrentUser()),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateHomeAllowanceDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "createHomeAllowance", null);
__decorate([
    Patch('home-allowances/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __param(2, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, UpdateHomeAllowanceDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "updateHomeAllowance", null);
__decorate([
    Patch('home-allowances/:id/toggle-sent'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __param(2, Query('adjustBalance')),
    __param(3, Query('month')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "toggleAllowanceSent", null);
__decorate([
    Delete('home-allowances/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "deleteHomeAllowance", null);
__decorate([
    Get('expenses'),
    __param(0, CurrentUser()),
    __param(1, Query('month')),
    __param(2, Query('category')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "listExpenses", null);
__decorate([
    Post('expenses'),
    __param(0, CurrentUser()),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateExpenseDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "createExpense", null);
__decorate([
    Patch('expenses/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __param(2, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, UpdateExpenseDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "updateExpense", null);
__decorate([
    Delete('expenses/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "deleteExpense", null);
__decorate([
    Get('goals'),
    __param(0, CurrentUser()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "listGoals", null);
__decorate([
    Post('goals'),
    __param(0, CurrentUser()),
    __param(1, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateSavingsGoalDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "createGoal", null);
__decorate([
    Patch('goals/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __param(2, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, UpdateSavingsGoalDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "updateGoal", null);
__decorate([
    Post('goals/:id/contribute'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __param(2, Body()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, ContributeGoalDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "contributeGoal", null);
__decorate([
    Delete('goals/:id'),
    __param(0, CurrentUser()),
    __param(1, Param('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "deleteGoal", null);
FinanceController = __decorate([
    Controller('api'),
    UseGuards(JwtAuthGuard),
    __metadata("design:paramtypes", [FinanceService])
], FinanceController);
export { FinanceController };
//# sourceMappingURL=finance.controller.js.map