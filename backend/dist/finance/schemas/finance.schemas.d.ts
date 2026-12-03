import type { HydratedDocument } from 'mongoose';
export type FinanceProfileDocument = HydratedDocument<FinanceProfile>;
export type CategoryDocument = HydratedDocument<Category>;
export type EmiDocument = HydratedDocument<Emi>;
export type BillDocument = HydratedDocument<Bill>;
export type DebtDocument = HydratedDocument<Debt>;
export type HomeAllowanceDocument = HydratedDocument<HomeAllowance>;
export type ExpenseDocument = HydratedDocument<Expense>;
export type SavingsGoalDocument = HydratedDocument<SavingsGoal>;
export declare const PAYMENT_METHODS: readonly ["UPI", "CASH", "CARD", "BANK"];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export declare class Category {
    userId: string;
    name: string;
    type: 'EXPENSE' | 'BILL';
    icon: string;
    quickAmount: number;
}
export declare const CategorySchema: import("mongoose").Schema<Category, import("mongoose").Model<Category, any, any, any, any, any, Category & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Category, import("mongoose").Document<unknown, {}, Category, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Category & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    userId?: import("mongoose").SchemaDefinitionProperty<string, Category, import("mongoose").Document<unknown, {}, Category, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    name?: import("mongoose").SchemaDefinitionProperty<string, Category, import("mongoose").Document<unknown, {}, Category, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    type?: import("mongoose").SchemaDefinitionProperty<"EXPENSE" | "BILL", Category, import("mongoose").Document<unknown, {}, Category, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    icon?: import("mongoose").SchemaDefinitionProperty<string, Category, import("mongoose").Document<unknown, {}, Category, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    quickAmount?: import("mongoose").SchemaDefinitionProperty<number, Category, import("mongoose").Document<unknown, {}, Category, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Category & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, Category>;
export declare class FinanceProfile {
    userId: string;
    ownerName: string;
    currency: string;
    currencySymbol: string;
    currentSalary: number;
    salaryDay: number;
    currentBankBalance: number;
    monthlySavingsTarget: number;
}
export declare const FinanceProfileSchema: import("mongoose").Schema<FinanceProfile, import("mongoose").Model<FinanceProfile, any, any, any, any, any, FinanceProfile & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, FinanceProfile, import("mongoose").Document<unknown, {}, FinanceProfile, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<FinanceProfile & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    userId?: import("mongoose").SchemaDefinitionProperty<string, FinanceProfile, import("mongoose").Document<unknown, {}, FinanceProfile, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    ownerName?: import("mongoose").SchemaDefinitionProperty<string, FinanceProfile, import("mongoose").Document<unknown, {}, FinanceProfile, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    currency?: import("mongoose").SchemaDefinitionProperty<string, FinanceProfile, import("mongoose").Document<unknown, {}, FinanceProfile, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    currencySymbol?: import("mongoose").SchemaDefinitionProperty<string, FinanceProfile, import("mongoose").Document<unknown, {}, FinanceProfile, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    currentSalary?: import("mongoose").SchemaDefinitionProperty<number, FinanceProfile, import("mongoose").Document<unknown, {}, FinanceProfile, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    salaryDay?: import("mongoose").SchemaDefinitionProperty<number, FinanceProfile, import("mongoose").Document<unknown, {}, FinanceProfile, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    currentBankBalance?: import("mongoose").SchemaDefinitionProperty<number, FinanceProfile, import("mongoose").Document<unknown, {}, FinanceProfile, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    monthlySavingsTarget?: import("mongoose").SchemaDefinitionProperty<number, FinanceProfile, import("mongoose").Document<unknown, {}, FinanceProfile, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<FinanceProfile & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, FinanceProfile>;
export declare class Emi {
    userId: string;
    title: string;
    lender: string;
    monthlyAmount: number;
    totalMonths: number;
    remainingMonths: number;
    dueDay: number;
    paidCurrentMonth: boolean;
    active: boolean;
}
export declare const EmiSchema: import("mongoose").Schema<Emi, import("mongoose").Model<Emi, any, any, any, any, any, Emi & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Emi, import("mongoose").Document<unknown, {}, Emi, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Emi & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    userId?: import("mongoose").SchemaDefinitionProperty<string, Emi, import("mongoose").Document<unknown, {}, Emi, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    title?: import("mongoose").SchemaDefinitionProperty<string, Emi, import("mongoose").Document<unknown, {}, Emi, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    lender?: import("mongoose").SchemaDefinitionProperty<string, Emi, import("mongoose").Document<unknown, {}, Emi, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    monthlyAmount?: import("mongoose").SchemaDefinitionProperty<number, Emi, import("mongoose").Document<unknown, {}, Emi, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    totalMonths?: import("mongoose").SchemaDefinitionProperty<number, Emi, import("mongoose").Document<unknown, {}, Emi, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    remainingMonths?: import("mongoose").SchemaDefinitionProperty<number, Emi, import("mongoose").Document<unknown, {}, Emi, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    dueDay?: import("mongoose").SchemaDefinitionProperty<number, Emi, import("mongoose").Document<unknown, {}, Emi, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    paidCurrentMonth?: import("mongoose").SchemaDefinitionProperty<boolean, Emi, import("mongoose").Document<unknown, {}, Emi, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    active?: import("mongoose").SchemaDefinitionProperty<boolean, Emi, import("mongoose").Document<unknown, {}, Emi, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Emi & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, Emi>;
export declare class Bill {
    userId: string;
    title: string;
    category: string;
    amount: number;
    dueDay: number;
    paidCurrentMonth: boolean;
    autopay: boolean;
}
export declare const BillSchema: import("mongoose").Schema<Bill, import("mongoose").Model<Bill, any, any, any, any, any, Bill & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Bill, import("mongoose").Document<unknown, {}, Bill, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Bill & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    userId?: import("mongoose").SchemaDefinitionProperty<string, Bill, import("mongoose").Document<unknown, {}, Bill, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    title?: import("mongoose").SchemaDefinitionProperty<string, Bill, import("mongoose").Document<unknown, {}, Bill, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    category?: import("mongoose").SchemaDefinitionProperty<string, Bill, import("mongoose").Document<unknown, {}, Bill, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    amount?: import("mongoose").SchemaDefinitionProperty<number, Bill, import("mongoose").Document<unknown, {}, Bill, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    dueDay?: import("mongoose").SchemaDefinitionProperty<number, Bill, import("mongoose").Document<unknown, {}, Bill, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    paidCurrentMonth?: import("mongoose").SchemaDefinitionProperty<boolean, Bill, import("mongoose").Document<unknown, {}, Bill, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    autopay?: import("mongoose").SchemaDefinitionProperty<boolean, Bill, import("mongoose").Document<unknown, {}, Bill, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bill & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, Bill>;
export declare class Debt {
    userId: string;
    personOrEntity: string;
    direction: 'OWED' | 'LENT';
    totalAmount: number;
    paidAmount: number;
    dueDate: string;
    note: string;
    status: 'ACTIVE' | 'SETTLED';
}
export declare const DebtSchema: import("mongoose").Schema<Debt, import("mongoose").Model<Debt, any, any, any, any, any, Debt & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Debt, import("mongoose").Document<unknown, {}, Debt, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Debt & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    userId?: import("mongoose").SchemaDefinitionProperty<string, Debt, import("mongoose").Document<unknown, {}, Debt, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    personOrEntity?: import("mongoose").SchemaDefinitionProperty<string, Debt, import("mongoose").Document<unknown, {}, Debt, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    direction?: import("mongoose").SchemaDefinitionProperty<"OWED" | "LENT", Debt, import("mongoose").Document<unknown, {}, Debt, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    totalAmount?: import("mongoose").SchemaDefinitionProperty<number, Debt, import("mongoose").Document<unknown, {}, Debt, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    paidAmount?: import("mongoose").SchemaDefinitionProperty<number, Debt, import("mongoose").Document<unknown, {}, Debt, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    dueDate?: import("mongoose").SchemaDefinitionProperty<string, Debt, import("mongoose").Document<unknown, {}, Debt, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    note?: import("mongoose").SchemaDefinitionProperty<string, Debt, import("mongoose").Document<unknown, {}, Debt, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    status?: import("mongoose").SchemaDefinitionProperty<"ACTIVE" | "SETTLED", Debt, import("mongoose").Document<unknown, {}, Debt, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Debt & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, Debt>;
export declare const ALLOWANCE_FREQUENCIES: readonly ["MONTHLY", "BI_MONTHLY", "EVERY_3_MONTHS", "CUSTOM", "ONE_TIME"];
export type AllowanceFrequency = (typeof ALLOWANCE_FREQUENCIES)[number];
export declare class HomeAllowance {
    userId: string;
    recipient: string;
    amount: number;
    frequency: AllowanceFrequency;
    intervalMonths: number;
    month: string;
    sentThisMonth: boolean;
    sentMonths: string[];
    note: string;
}
export declare const HomeAllowanceSchema: import("mongoose").Schema<HomeAllowance, import("mongoose").Model<HomeAllowance, any, any, any, any, any, HomeAllowance & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, HomeAllowance, import("mongoose").Document<unknown, {}, HomeAllowance, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<HomeAllowance & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    userId?: import("mongoose").SchemaDefinitionProperty<string, HomeAllowance, import("mongoose").Document<unknown, {}, HomeAllowance, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    recipient?: import("mongoose").SchemaDefinitionProperty<string, HomeAllowance, import("mongoose").Document<unknown, {}, HomeAllowance, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    amount?: import("mongoose").SchemaDefinitionProperty<number, HomeAllowance, import("mongoose").Document<unknown, {}, HomeAllowance, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    frequency?: import("mongoose").SchemaDefinitionProperty<"MONTHLY" | "BI_MONTHLY" | "EVERY_3_MONTHS" | "CUSTOM" | "ONE_TIME", HomeAllowance, import("mongoose").Document<unknown, {}, HomeAllowance, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    intervalMonths?: import("mongoose").SchemaDefinitionProperty<number, HomeAllowance, import("mongoose").Document<unknown, {}, HomeAllowance, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    month?: import("mongoose").SchemaDefinitionProperty<string, HomeAllowance, import("mongoose").Document<unknown, {}, HomeAllowance, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    sentThisMonth?: import("mongoose").SchemaDefinitionProperty<boolean, HomeAllowance, import("mongoose").Document<unknown, {}, HomeAllowance, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    sentMonths?: import("mongoose").SchemaDefinitionProperty<string[], HomeAllowance, import("mongoose").Document<unknown, {}, HomeAllowance, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    note?: import("mongoose").SchemaDefinitionProperty<string, HomeAllowance, import("mongoose").Document<unknown, {}, HomeAllowance, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<HomeAllowance & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, HomeAllowance>;
export declare class Expense {
    userId: string;
    title: string;
    category: string;
    amount: number;
    date: string;
    month: string;
    paymentMethod: PaymentMethod;
    note: string;
}
export declare const ExpenseSchema: import("mongoose").Schema<Expense, import("mongoose").Model<Expense, any, any, any, any, any, Expense & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Expense, import("mongoose").Document<unknown, {}, Expense, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Expense & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    userId?: import("mongoose").SchemaDefinitionProperty<string, Expense, import("mongoose").Document<unknown, {}, Expense, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    title?: import("mongoose").SchemaDefinitionProperty<string, Expense, import("mongoose").Document<unknown, {}, Expense, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    category?: import("mongoose").SchemaDefinitionProperty<string, Expense, import("mongoose").Document<unknown, {}, Expense, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    amount?: import("mongoose").SchemaDefinitionProperty<number, Expense, import("mongoose").Document<unknown, {}, Expense, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    date?: import("mongoose").SchemaDefinitionProperty<string, Expense, import("mongoose").Document<unknown, {}, Expense, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    month?: import("mongoose").SchemaDefinitionProperty<string, Expense, import("mongoose").Document<unknown, {}, Expense, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    paymentMethod?: import("mongoose").SchemaDefinitionProperty<"UPI" | "CASH" | "CARD" | "BANK", Expense, import("mongoose").Document<unknown, {}, Expense, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    note?: import("mongoose").SchemaDefinitionProperty<string, Expense, import("mongoose").Document<unknown, {}, Expense, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Expense & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, Expense>;
export declare class SavingsGoal {
    userId: string;
    title: string;
    targetAmount: number;
    savedAmount: number;
    targetDate: string;
    priority: 'HIGH' | 'MEDIUM' | 'LOW';
    note: string;
}
export declare const SavingsGoalSchema: import("mongoose").Schema<SavingsGoal, import("mongoose").Model<SavingsGoal, any, any, any, any, any, SavingsGoal & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, SavingsGoal, import("mongoose").Document<unknown, {}, SavingsGoal, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<SavingsGoal & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    userId?: import("mongoose").SchemaDefinitionProperty<string, SavingsGoal, import("mongoose").Document<unknown, {}, SavingsGoal, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    title?: import("mongoose").SchemaDefinitionProperty<string, SavingsGoal, import("mongoose").Document<unknown, {}, SavingsGoal, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    targetAmount?: import("mongoose").SchemaDefinitionProperty<number, SavingsGoal, import("mongoose").Document<unknown, {}, SavingsGoal, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    savedAmount?: import("mongoose").SchemaDefinitionProperty<number, SavingsGoal, import("mongoose").Document<unknown, {}, SavingsGoal, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    targetDate?: import("mongoose").SchemaDefinitionProperty<string, SavingsGoal, import("mongoose").Document<unknown, {}, SavingsGoal, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    priority?: import("mongoose").SchemaDefinitionProperty<"HIGH" | "MEDIUM" | "LOW", SavingsGoal, import("mongoose").Document<unknown, {}, SavingsGoal, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    note?: import("mongoose").SchemaDefinitionProperty<string, SavingsGoal, import("mongoose").Document<unknown, {}, SavingsGoal, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<SavingsGoal & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, SavingsGoal>;
