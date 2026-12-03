import { FinanceService } from './finance.service.js';
export declare class HealthController {
    private readonly financeService;
    constructor(financeService: FinanceService);
    health(): {
        status: string;
        database: string;
        dbName: string;
    };
}
