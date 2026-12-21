import {
  Controller,
  Headers,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BackupService } from './backup.service.js';

@Controller('api/cron')
export class BackupCronController {
  constructor(
    private readonly backupService: BackupService,
    private readonly configService: ConfigService,
  ) {}

  @Post('monthly-pdf-backup')
  async runMonthlyPdfBackupCron(
    @Headers('x-cron-secret') headerSecret?: string,
    @Query('secret') querySecret?: string,
    @Query('month') month?: string,
  ) {
    const expected = this.configService.get<string>('BACKUP_CRON_SECRET')?.trim();
    const provided = (headerSecret || querySecret || '').trim();
    if (!expected || provided !== expected) {
      throw new UnauthorizedException('Invalid or missing cron secret.');
    }

    return this.backupService.runScheduledBackups({
      month: month || this.backupService.getPreviousMonthKey(),
      source: 'CRON',
    });
  }
}
