import {
  Controller,
  Get,
  Headers,
  Post,
  Query,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { DriveBackupService } from './drive-backup.service.js';

@Controller('api/backup')
export class BackupController {
  constructor(private readonly driveBackupService: DriveBackupService) {}

  @Get('status')
  @UseGuards(JwtAuthGuard)
  getStatus(@CurrentUser() user: AuthUser) {
    return this.driveBackupService.getStatusForUser(user.userId);
  }

  @Post('run-now')
  @UseGuards(JwtAuthGuard)
  runNowForUser(
    @CurrentUser() user: AuthUser,
    @Query('month') month?: string,
  ) {
    return this.driveBackupService.backupSingleUserById(
      user.userId,
      month,
      true,
    );
  }

  @Post('cron/monthly-drive')
  runMonthlyCronBackup(
    @Headers('x-cron-secret') cronSecretHeader?: string,
    @Headers('authorization') authHeader?: string,
    @Query('month') month?: string,
    @Query('force') force?: string,
  ) {
    const provided = cronSecretHeader || authHeader;
    if (!this.driveBackupService.verifyCronSecret(provided)) {
      throw new UnauthorizedException('Invalid backup cron secret');
    }
    return this.driveBackupService.backupAllUsersForMonth(month, {
      force: force === 'true',
    });
  }
}
