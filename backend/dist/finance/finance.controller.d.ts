import type { AuthUser } from '../auth/jwt.strategy.js';
import { ContributeGoalDto, CreateBillDto, CreateCategoryDto, CreateDebtDto, CreateEmiDto, CreateExpenseDto, CreateHomeAllowanceDto, CreateSavingsGoalDto, RepayDebtDto, UpdateBillDto, UpdateCategoryDto, UpdateDebtDto, UpdateEmiDto, UpdateExpenseDto, UpdateHomeAllowanceDto, UpdateProfileDto, UpdateSavingsGoalDto } from './dto/finance.dto.js';
import { FinanceService } from './finance.service.js';
export declare class FinanceController {
    private readonly financeService;
    constructor(financeService: FinanceService);
    getDashboard(user: AuthUser, month?: string): Promise<{
        month: string;
        profile: import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").FinanceProfile, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").FinanceProfile & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").FinanceProfile, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").FinanceProfile & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        } & Required<{
            _id: import("mongoose").Types.ObjectId;
        }>;
        categories: (import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Category, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Category & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Category, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Category & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        } & Required<{
            _id: import("mongoose").Types.ObjectId;
        }>)[];
        emis: (import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Emi, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Emi & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Emi, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Emi & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        } & Required<{
            _id: import("mongoose").Types.ObjectId;
        }>)[];
        bills: (import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Bill, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Bill & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Bill, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Bill & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        } & Required<{
            _id: import("mongoose").Types.ObjectId;
        }>)[];
        debts: (import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Debt, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Debt & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Debt, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Debt & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        } & Required<{
            _id: import("mongoose").Types.ObjectId;
        }>)[];
        homeAllowances: {
            intervalMonths: number;
            sentThisMonth: boolean;
            userId: string;
            recipient: string;
            amount: number;
            frequency: import("./schemas/finance.schemas.js").AllowanceFrequency;
            month: string;
            sentMonths: string[];
            note: string;
            _id: import("mongoose").Types.ObjectId;
            __v: number;
        }[];
        expenses: (import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Expense, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Expense & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Expense, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Expense & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        } & Required<{
            _id: import("mongoose").Types.ObjectId;
        }>)[];
        savingsGoals: (import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").SavingsGoal & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").SavingsGoal & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        } & Required<{
            _id: import("mongoose").Types.ObjectId;
        }>)[];
        summary: {
            currentSalary: number;
            currentBankBalance: number;
            monthlySavingsTarget: number;
            totalMonthlyEmi: number;
            paidMonthlyEmi: number;
            pendingMonthlyEmi: number;
            totalMonthlyBills: number;
            paidMonthlyBills: number;
            pendingMonthlyBills: number;
            totalDebtOwed: number;
            totalDebtLent: number;
            totalHomeAllowance: number;
            sentHomeAllowance: number;
            pendingHomeAllowance: number;
            totalMonthExpenses: number;
            expensesByCategory: Record<string, number>;
            totalOutflow: number;
            projectedMonthlySavings: number;
            savingsRatePercent: number;
            totalGoalSaved: number;
            totalGoalTarget: number;
        };
    }>;
    startNewMonth(user: AuthUser): Promise<{
        reset: boolean;
    }>;
    listCategories(user: AuthUser, type?: 'EXPENSE' | 'BILL'): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Category, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Category, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>)[]>;
    createCategory(user: AuthUser, dto: CreateCategoryDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Category, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Category, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateCategory(user: AuthUser, id: string, dto: UpdateCategoryDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Category, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Category, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    deleteCategory(user: AuthUser, id: string): Promise<{
        deleted: boolean;
    }>;
    getProfile(user: AuthUser): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").FinanceProfile, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").FinanceProfile, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateProfile(user: AuthUser, dto: UpdateProfileDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").FinanceProfile, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").FinanceProfile, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    listEmis(user: AuthUser): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Emi, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Emi, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>)[]>;
    createEmi(user: AuthUser, dto: CreateEmiDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Emi, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Emi, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateEmi(user: AuthUser, id: string, dto: UpdateEmiDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Emi, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Emi, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    toggleEmiPaid(user: AuthUser, id: string, adjustBalance?: string): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Emi, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Emi, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    deleteEmi(user: AuthUser, id: string): Promise<{
        deleted: boolean;
    }>;
    listBills(user: AuthUser): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Bill, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Bill, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>)[]>;
    createBill(user: AuthUser, dto: CreateBillDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Bill, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Bill, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateBill(user: AuthUser, id: string, dto: UpdateBillDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Bill, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Bill, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    toggleBillPaid(user: AuthUser, id: string, adjustBalance?: string): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Bill, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Bill, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    deleteBill(user: AuthUser, id: string): Promise<{
        deleted: boolean;
    }>;
    listDebts(user: AuthUser): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Debt, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Debt, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>)[]>;
    createDebt(user: AuthUser, dto: CreateDebtDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Debt, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Debt, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateDebt(user: AuthUser, id: string, dto: UpdateDebtDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Debt, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Debt, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    repayDebt(user: AuthUser, id: string, dto: RepayDebtDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Debt, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Debt, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    deleteDebt(user: AuthUser, id: string): Promise<{
        deleted: boolean;
    }>;
    listHomeAllowances(user: AuthUser, month?: string): Promise<{
        intervalMonths: number;
        sentThisMonth: boolean;
        userId: string;
        recipient: string;
        amount: number;
        frequency: import("./schemas/finance.schemas.js").AllowanceFrequency;
        month: string;
        sentMonths: string[];
        note: string;
        _id: import("mongoose").Types.ObjectId;
        __v: number;
    }[]>;
    createHomeAllowance(user: AuthUser, dto: CreateHomeAllowanceDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").HomeAllowance, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").HomeAllowance, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateHomeAllowance(user: AuthUser, id: string, dto: UpdateHomeAllowanceDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").HomeAllowance, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").HomeAllowance, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    toggleAllowanceSent(user: AuthUser, id: string, adjustBalance?: string, month?: string): Promise<{
        intervalMonths: number;
        sentThisMonth: boolean;
        userId: string;
        recipient: string;
        amount: number;
        frequency: import("./schemas/finance.schemas.js").AllowanceFrequency;
        month: string;
        sentMonths: string[];
        note: string;
        _id: import("mongoose").Types.ObjectId;
        __v: number;
    }>;
    deleteHomeAllowance(user: AuthUser, id: string): Promise<{
        deleted: boolean;
    }>;
    listExpenses(user: AuthUser, month?: string, category?: string): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Expense, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Expense, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>)[]>;
    createExpense(user: AuthUser, dto: CreateExpenseDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Expense, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Expense, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateExpense(user: AuthUser, id: string, dto: UpdateExpenseDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Expense, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").Expense, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    deleteExpense(user: AuthUser, id: string): Promise<{
        deleted: boolean;
    }>;
    listGoals(user: AuthUser): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>)[]>;
    createGoal(user: AuthUser, dto: CreateSavingsGoalDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateGoal(user: AuthUser, id: string, dto: UpdateSavingsGoalDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    contributeGoal(user: AuthUser, id: string, dto: ContributeGoalDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, import("./schemas/finance.schemas.js").SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/finance.schemas.js").SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    deleteGoal(user: AuthUser, id: string): Promise<{
        deleted: boolean;
    }>;
}
