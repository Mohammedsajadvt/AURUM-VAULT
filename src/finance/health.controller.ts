import { Controller, Get } from '@nestjs/common';
import { FinanceService } from './finance.service.js';

@Controller('api')
export class HealthController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('health')
  health() {
    return this.financeService.getHealth();
  }
}
