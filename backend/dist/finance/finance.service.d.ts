import { type OnModuleInit } from '@nestjs/common';
import type { Connection, Model } from 'mongoose';
import { ContributeGoalDto, CreateBillDto, CreateCategoryDto, CreateDebtDto, CreateEmiDto, CreateExpenseDto, CreateHomeAllowanceDto, CreateSavingsGoalDto, RepayDebtDto, UpdateBillDto, UpdateCategoryDto, UpdateDebtDto, UpdateEmiDto, UpdateExpenseDto, UpdateHomeAllowanceDto, UpdateProfileDto, UpdateSavingsGoalDto } from './dto/finance.dto.js';
import { Bill, BillDocument, Category, CategoryDocument, Debt, DebtDocument, Emi, EmiDocument, Expense, ExpenseDocument, FinanceProfile, FinanceProfileDocument, HomeAllowance, HomeAllowanceDocument, SavingsGoal, SavingsGoalDocument } from './schemas/finance.schemas.js';
export declare class FinanceService implements OnModuleInit {
    private readonly connection;
    private readonly categoryModel;
    private readonly profileModel;
    private readonly emiModel;
    private readonly billModel;
    private readonly debtModel;
    private readonly allowanceModel;
    private readonly expenseModel;
    private readonly goalModel;
    constructor(connection: Connection, categoryModel: Model<CategoryDocument>, profileModel: Model<FinanceProfileDocument>, emiModel: Model<EmiDocument>, billModel: Model<BillDocument>, debtModel: Model<DebtDocument>, allowanceModel: Model<HomeAllowanceDocument>, expenseModel: Model<ExpenseDocument>, goalModel: Model<SavingsGoalDocument>);
    onModuleInit(): Promise<void>;
    private currentMonthKey;
    private monthDiff;
    private resolveIntervalMonths;
    private isAllowanceActiveInMonth;
    private formatAllowanceForMonth;
    private adjustBankBalance;
    private findOrFail;
    getHealth(): {
        status: string;
        database: string;
        dbName: string;
    };
    getOrCreateCategories(userId: string): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Category, {}, import("mongoose").DefaultSchemaOptions> & Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Category, {}, import("mongoose").DefaultSchemaOptions> & Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>)[]>;
    listCategories(userId: string, type?: 'EXPENSE' | 'BILL'): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Category, {}, import("mongoose").DefaultSchemaOptions> & Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Category, {}, import("mongoose").DefaultSchemaOptions> & Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>)[]>;
    createCategory(userId: string, dto: CreateCategoryDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Category, {}, import("mongoose").DefaultSchemaOptions> & Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Category, {}, import("mongoose").DefaultSchemaOptions> & Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateCategory(userId: string, id: string, dto: UpdateCategoryDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Category, {}, import("mongoose").DefaultSchemaOptions> & Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Category, {}, import("mongoose").DefaultSchemaOptions> & Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    deleteCategory(userId: string, id: string): Promise<{
        deleted: boolean;
    }>;
    getOrCreateProfile(userId: string, ownerName?: string): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, FinanceProfile, {}, import("mongoose").DefaultSchemaOptions> & FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, FinanceProfile, {}, import("mongoose").DefaultSchemaOptions> & FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateProfile(userId: string, dto: UpdateProfileDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, FinanceProfile, {}, import("mongoose").DefaultSchemaOptions> & FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, FinanceProfile, {}, import("mongoose").DefaultSchemaOptions> & FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    getDashboard(userId: string, month?: string, ownerName?: string): Promise<{
        month: string;
        profile: import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, FinanceProfile, {}, import("mongoose").DefaultSchemaOptions> & FinanceProfile & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, FinanceProfile, {}, import("mongoose").DefaultSchemaOptions> & FinanceProfile & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        } & Required<{
            _id: import("mongoose").Types.ObjectId;
        }>;
        categories: (import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Category, {}, import("mongoose").DefaultSchemaOptions> & Category & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Category, {}, import("mongoose").DefaultSchemaOptions> & Category & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        } & Required<{
            _id: import("mongoose").Types.ObjectId;
        }>)[];
        emis: (import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Emi, {}, import("mongoose").DefaultSchemaOptions> & Emi & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Emi, {}, import("mongoose").DefaultSchemaOptions> & Emi & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        } & Required<{
            _id: import("mongoose").Types.ObjectId;
        }>)[];
        bills: (import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Bill, {}, import("mongoose").DefaultSchemaOptions> & Bill & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Bill, {}, import("mongoose").DefaultSchemaOptions> & Bill & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        } & Required<{
            _id: import("mongoose").Types.ObjectId;
        }>)[];
        debts: (import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Debt, {}, import("mongoose").DefaultSchemaOptions> & Debt & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Debt, {}, import("mongoose").DefaultSchemaOptions> & Debt & {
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
        expenses: (import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Expense, {}, import("mongoose").DefaultSchemaOptions> & Expense & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Expense, {}, import("mongoose").DefaultSchemaOptions> & Expense & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        } & Required<{
            _id: import("mongoose").Types.ObjectId;
        }>)[];
        savingsGoals: (import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & SavingsGoal & {
            _id: import("mongoose").Types.ObjectId;
        } & {
            __v: number;
        } & {
            id: string;
        }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & SavingsGoal & {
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
    listEmis(userId: string): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Emi, {}, import("mongoose").DefaultSchemaOptions> & Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Emi, {}, import("mongoose").DefaultSchemaOptions> & Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>)[]>;
    createEmi(userId: string, dto: CreateEmiDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Emi, {}, import("mongoose").DefaultSchemaOptions> & Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Emi, {}, import("mongoose").DefaultSchemaOptions> & Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateEmi(userId: string, id: string, dto: UpdateEmiDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Emi, {}, import("mongoose").DefaultSchemaOptions> & Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Emi, {}, import("mongoose").DefaultSchemaOptions> & Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    toggleEmiPaid(userId: string, id: string, adjustBalance?: boolean): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Emi, {}, import("mongoose").DefaultSchemaOptions> & Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Emi, {}, import("mongoose").DefaultSchemaOptions> & Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    deleteEmi(userId: string, id: string): Promise<{
        deleted: boolean;
    }>;
    listBills(userId: string): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Bill, {}, import("mongoose").DefaultSchemaOptions> & Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Bill, {}, import("mongoose").DefaultSchemaOptions> & Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>)[]>;
    createBill(userId: string, dto: CreateBillDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Bill, {}, import("mongoose").DefaultSchemaOptions> & Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Bill, {}, import("mongoose").DefaultSchemaOptions> & Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateBill(userId: string, id: string, dto: UpdateBillDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Bill, {}, import("mongoose").DefaultSchemaOptions> & Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Bill, {}, import("mongoose").DefaultSchemaOptions> & Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    toggleBillPaid(userId: string, id: string, adjustBalance?: boolean): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Bill, {}, import("mongoose").DefaultSchemaOptions> & Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Bill, {}, import("mongoose").DefaultSchemaOptions> & Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    deleteBill(userId: string, id: string): Promise<{
        deleted: boolean;
    }>;
    listDebts(userId: string): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Debt, {}, import("mongoose").DefaultSchemaOptions> & Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Debt, {}, import("mongoose").DefaultSchemaOptions> & Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>)[]>;
    createDebt(userId: string, dto: CreateDebtDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Debt, {}, import("mongoose").DefaultSchemaOptions> & Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Debt, {}, import("mongoose").DefaultSchemaOptions> & Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateDebt(userId: string, id: string, dto: UpdateDebtDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Debt, {}, import("mongoose").DefaultSchemaOptions> & Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Debt, {}, import("mongoose").DefaultSchemaOptions> & Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    repayDebt(userId: string, id: string, dto: RepayDebtDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Debt, {}, import("mongoose").DefaultSchemaOptions> & Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Debt, {}, import("mongoose").DefaultSchemaOptions> & Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    deleteDebt(userId: string, id: string): Promise<{
        deleted: boolean;
    }>;
    listHomeAllowances(userId: string, month?: string): Promise<{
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
    createHomeAllowance(userId: string, dto: CreateHomeAllowanceDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, HomeAllowance, {}, import("mongoose").DefaultSchemaOptions> & HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, HomeAllowance, {}, import("mongoose").DefaultSchemaOptions> & HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateHomeAllowance(userId: string, id: string, dto: UpdateHomeAllowanceDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, HomeAllowance, {}, import("mongoose").DefaultSchemaOptions> & HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, HomeAllowance, {}, import("mongoose").DefaultSchemaOptions> & HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    toggleAllowanceSent(userId: string, id: string, adjustBalance?: boolean, month?: string): Promise<{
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
    deleteHomeAllowance(userId: string, id: string): Promise<{
        deleted: boolean;
    }>;
    listExpenses(userId: string, month?: string, category?: string): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Expense, {}, import("mongoose").DefaultSchemaOptions> & Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Expense, {}, import("mongoose").DefaultSchemaOptions> & Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>)[]>;
    createExpense(userId: string, dto: CreateExpenseDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Expense, {}, import("mongoose").DefaultSchemaOptions> & Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Expense, {}, import("mongoose").DefaultSchemaOptions> & Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateExpense(userId: string, id: string, dto: UpdateExpenseDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, Expense, {}, import("mongoose").DefaultSchemaOptions> & Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, Expense, {}, import("mongoose").DefaultSchemaOptions> & Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    deleteExpense(userId: string, id: string): Promise<{
        deleted: boolean;
    }>;
    listGoals(userId: string): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>)[]>;
    createGoal(userId: string, dto: CreateSavingsGoalDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    updateGoal(userId: string, id: string, dto: UpdateSavingsGoalDto): Promise<(import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>) | null>;
    contributeGoal(userId: string, id: string, dto: ContributeGoalDto): Promise<import("mongoose").Document<unknown, {}, import("mongoose").Document<unknown, {}, SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    }, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").Document<unknown, {}, SavingsGoal, {}, import("mongoose").DefaultSchemaOptions> & SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    } & Required<{
        _id: import("mongoose").Types.ObjectId;
    }>>;
    deleteGoal(userId: string, id: string): Promise<{
        deleted: boolean;
    }>;
    startNewMonth(userId: string): Promise<{
        reset: boolean;
    }>;
}
