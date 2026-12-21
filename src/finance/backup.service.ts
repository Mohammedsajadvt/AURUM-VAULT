import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import cron, { type ScheduledTask } from 'node-cron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { User, type UserDocument } from '../auth/schemas/user.schema.js';
import { FinanceService } from './finance.service.js';
import { GdriveService } from './gdrive.service.js';
import {
  buildMonthlyReportPdfBuffer,
  type MonthlyReportDashboardPayload,
} from './monthly-report-pdf.util.js';
import {
  BackupRecord,
  type BackupRecordDocument,
  FinanceProfile,
  type FinanceProfileDocument,
} from './schemas/finance.schemas.js';

export interface RunBackupBatchOptions {
  month?: string;
  userId?: string;
  email?: string;
  outDir?: string;
  source?: 'CLI' | 'CRON';
}

export interface RunBackupBatchResult {
  month: string;
  configuredGdrive: boolean;
  totalUsers: number;
  uploaded: number;
  savedLocal: number;
  skipped: number;
  failed: number;
  results: Array<{
    userId: string;
    email: string;
    fileName: string;
    localPath?: string;
    driveWebViewLink?: string;
    status: 'UPLOADED' | 'LOCAL_ONLY' | 'SKIPPED' | 'FAILED';
    error?: string;
  }>;
}

@Injectable()
export class BackupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BackupService.name);
  private cronTask: ScheduledTask | null = null;
  private catchUpTimer: NodeJS.Timeout | null = null;
  private readonly inFlightCatchUp = new Set<string>();

  constructor(
    @InjectModel(BackupRecord.name)
    private readonly backupModel: Model<BackupRecordDocument>,
    @InjectModel(FinanceProfile.name)
    private readonly profileModel: Model<FinanceProfileDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly financeService: FinanceService,
    private readonly gdriveService: GdriveService,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') {
      return;
    }
    const enabled =
      this.configService.get<string>('BACKUP_CRON_ENABLED') !== 'false';
    if (!enabled) {
      this.logger.log('Monthly PDF backup cron disabled (BACKUP_CRON_ENABLED=false).');
      return;
    }

    const expr = this.getCronExpression();
    if (!cron.validate(expr)) {
      this.logger.warn(`Invalid BACKUP_CRON_EXPRESSION "${expr}"; cron not started.`);
      return;
    }

    const timezone = this.getCronTimezone();
    this.cronTask = cron.schedule(
      expr,
      () => {
        void this.handleCronTick();
      },
      { timezone, noOverlap: true },
    );
    this.logger.log(
      `Scheduled monthly PDF backup cron active (${expr}, timezone=${timezone}).`,
    );

    // Catch up previous month backup if the container was asleep at scheduled tick.
    this.catchUpTimer = setTimeout(() => {
      void this.handleCronTick();
    }, 12000);
    this.catchUpTimer.unref();
  }

  onModuleDestroy() {
    if (this.catchUpTimer) {
      clearTimeout(this.catchUpTimer);
      this.catchUpTimer = null;
    }
    if (this.cronTask) {
      void this.cronTask.stop();
      this.cronTask = null;
    }
  }

  getCronExpression(): string {
    return (
      this.configService.get<string>('BACKUP_CRON_EXPRESSION')?.trim() ||
      '0 2 1 * *'
    );
  }

  getCronTimezone(): string {
    return (
      this.configService.get<string>('BACKUP_CRON_TIMEZONE')?.trim() ||
      'Asia/Kolkata'
    );
  }

  isCronEnabled(): boolean {
    return (
      this.configService.get<string>('BACKUP_CRON_ENABLED') !== 'false' &&
      cron.validate(this.getCronExpression())
    );
  }

  private getCurrentMonthKey(): string {
    const now = new Date();
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  getPreviousMonthKey(): string {
    const now = new Date();
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  private async hasUploadedBackup(userId: string, month: string): Promise<boolean> {
    if (typeof this.backupModel.findOne !== 'function') {
      return false;
    }
    const existing = await this.backupModel
      .findOne({ userId, month, status: 'UPLOADED' })
      .exec();
    return Boolean(existing);
  }

  async ensurePreviousMonthBackupForUser(userId: string): Promise<void> {
    if (!this.gdriveService.isConfigured() || !this.isCronEnabled()) return;
    const targetMonth = this.getPreviousMonthKey();
    const lockKey = `${userId}:${targetMonth}`;
    if (this.inFlightCatchUp.has(lockKey)) return;

    this.inFlightCatchUp.add(lockKey);
    try {
      const profile = await this.financeService.getOrCreateProfile(userId);
      if (profile.autoBackupMonthlyGdrive === false) return;
      if (await this.hasUploadedBackup(userId, targetMonth)) return;
      await this.backupUserMonthlyPdf(userId, targetMonth, 'CRON');
    } catch (err) {
      this.logger.warn(
        `Catch-up monthly PDF backup failed for ${userId} (${targetMonth}): ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      this.inFlightCatchUp.delete(lockKey);
    }
  }

  private async handleCronTick() {
    if (!this.gdriveService.isConfigured()) {
      this.logger.warn(
        'Monthly PDF backup cron ticked, but Google Drive credentials are not configured.',
      );
      return;
    }
    const targetMonth = this.getPreviousMonthKey();
    this.logger.log(`Running scheduled monthly PDF backup for ${targetMonth}...`);
    try {
      const summary = await this.runScheduledBackups({
        month: targetMonth,
        source: 'CRON',
      });
      this.logger.log(
        `Scheduled backup finished (${targetMonth}): ${summary.uploaded} uploaded, ${summary.failed} failed.`,
      );
    } catch (err) {
      this.logger.error(
        `Scheduled backup run failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private buildReportFileName(userId: string, month: string): string {
    const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, '').slice(-8) || 'vault';
    return `aurum-vault-monthly-report-${month}-${safeUser}.pdf`;
  }

  async getGdriveBackupStatus(userId: string) {
    const [profile, backups] = await Promise.all([
      this.financeService.getOrCreateProfile(userId),
      this.backupModel
        .find({ userId })
        .sort({ backedUpAt: -1 })
        .limit(12)
        .exec(),
    ]);

    const latestUploaded =
      backups.find((b) => b.status === 'UPLOADED' && b.driveWebViewLink) ?? null;
    const savedLink = profile.gdriveFolderUrl?.trim() || '';
    const envFolderUrl = this.gdriveService.getFolderUrl();

    return {
      configured: this.gdriveService.isConfigured(),
      serviceAccountEmail: this.gdriveService.getServiceAccountEmail(),
      cronEnabled: this.isCronEnabled(),
      cronExpression: this.getCronExpression(),
      cronTimezone: this.getCronTimezone(),
      autoBackupEnabled: profile.autoBackupMonthlyGdrive !== false,
      userGdriveLink: savedLink,
      folderUrl: savedLink || envFolderUrl,
      latestBackup: latestUploaded ?? backups[0] ?? null,
      backups,
    };
  }

  async getGdriveBackupStatusWithCatchUp(userId: string) {
    await this.ensurePreviousMonthBackupForUser(userId);
    return this.getGdriveBackupStatus(userId);
  }

  async updateBackupSettings(
    userId: string,
    settings: { autoBackupEnabled?: boolean; gdriveFolderUrl?: string },
  ) {
    const profile = await this.financeService.getOrCreateProfile(userId);
    if (settings.autoBackupEnabled !== undefined) {
      profile.autoBackupMonthlyGdrive = settings.autoBackupEnabled;
    }
    if (settings.gdriveFolderUrl !== undefined) {
      const trimmed = settings.gdriveFolderUrl.trim();
      if (trimmed && !/^https?:\/\//i.test(trimmed)) {
        throw new BadRequestException(
          'Please enter a valid Google Drive URL starting with https://',
        );
      }
      profile.gdriveFolderUrl = trimmed;
    }
    await profile.save();
    return this.getGdriveBackupStatus(userId);
  }

  async buildUserMonthlyPdf(userId: string, month?: string) {
    const targetMonth = month || this.getCurrentMonthKey();
    const user = await this.userModel.findById(userId).exec().catch(() => null);
    const dashboard: MonthlyReportDashboardPayload =
      await this.financeService.getDashboard(
        userId,
        targetMonth,
        user?.name,
      );

    const buffer = await buildMonthlyReportPdfBuffer(dashboard, {
      name: user?.name || dashboard.profile?.ownerName,
      email: user?.email,
    });
    const fileName = this.buildReportFileName(userId, targetMonth);
    return {
      month: targetMonth,
      fileName,
      buffer,
      email: user?.email || '',
    };
  }

  async backupUserMonthlyPdf(
    userId: string,
    month?: string,
    source: 'WEB' | 'CLI' | 'CRON' = 'WEB',
  ) {
    const targetMonth = month || this.getCurrentMonthKey();
    if (!this.gdriveService.isConfigured()) {
      throw new BadRequestException(
        'Google Drive backup is not configured on the server yet. Set GDRIVE_SERVICE_ACCOUNT_JSON (or GDRIVE_KEY_FILE) and GDRIVE_FOLDER_ID.',
      );
    }

    const { fileName, buffer, email } = await this.buildUserMonthlyPdf(
      userId,
      targetMonth,
    );
    const profile = await this.financeService.getOrCreateProfile(userId);
    const savedLink = profile.gdriveFolderUrl?.trim() || '';
    const backedUpAt = new Date().toISOString();

    try {
      const uploaded = await this.gdriveService.uploadPdfBuffer({
        fileName,
        buffer,
        description: `Aurum Vault Monthly Financial Report (${targetMonth}) for ${email || userId}`,
        ...(savedLink ? { folderIdOverride: savedLink } : {}),
      });

      const record = await this.backupModel.create({
        userId,
        month: targetMonth,
        fileName: uploaded.fileName,
        driveFileId: uploaded.fileId,
        driveWebViewLink: uploaded.webViewLink,
        driveDownloadLink: uploaded.webContentLink,
        folderUrl: savedLink || uploaded.folderUrl,
        fileSizeBytes: uploaded.sizeBytes,
        source,
        status: 'UPLOADED',
        errorMessage: '',
        backedUpAt,
      });

      return {
        record,
        status: await this.getGdriveBackupStatus(userId),
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await this.backupModel.create({
        userId,
        month: targetMonth,
        fileName,
        driveFileId: '',
        driveWebViewLink: '',
        driveDownloadLink: '',
        folderUrl: this.gdriveService.getFolderUrl(),
        fileSizeBytes: buffer.byteLength,
        source,
        status: 'FAILED',
        errorMessage: message,
        backedUpAt,
      });
      throw new BadRequestException(`Google Drive upload failed: ${message}`);
    }
  }

  async runScheduledBackups(
    options: RunBackupBatchOptions = {},
  ): Promise<RunBackupBatchResult> {
    const source = options.source ?? 'CLI';
    const targetMonth =
      options.month ||
      (source === 'CRON' ? this.getPreviousMonthKey() : this.getCurrentMonthKey());
    const configuredGdrive = this.gdriveService.isConfigured();

    let users: Array<{ _id: unknown; email?: string; name?: string }> = [];
    if (options.userId) {
      const found = await this.userModel.findById(options.userId).exec();
      if (found) users = [found];
    } else if (options.email) {
      const found = await this.userModel
        .findOne({ email: options.email.trim().toLowerCase() })
        .exec();
      if (found) users = [found];
    } else {
      users = await this.userModel.find().select({ _id: 1, email: 1, name: 1 }).exec();
    }

    if (options.outDir) {
      await fs.mkdir(options.outDir, { recursive: true });
    }

    let uploaded = 0;
    let savedLocal = 0;
    let skipped = 0;
    let failed = 0;
    const results: RunBackupBatchResult['results'] = [];

    for (const u of users) {
      const uid = String(u._id);
      const email = u.email || '';

      try {
        const profile = await this.profileModel.findOne({ userId: uid }).exec();
        if (
          !options.userId &&
          !options.email &&
          profile?.autoBackupMonthlyGdrive === false
        ) {
          skipped += 1;
          results.push({
            userId: uid,
            email,
            fileName: this.buildReportFileName(uid, targetMonth),
            status: 'SKIPPED',
          });
          continue;
        }

        if (
          source === 'CRON' &&
          configuredGdrive &&
          (await this.hasUploadedBackup(uid, targetMonth))
        ) {
          skipped += 1;
          results.push({
            userId: uid,
            email,
            fileName: this.buildReportFileName(uid, targetMonth),
            status: 'SKIPPED',
          });
          continue;
        }

        const built = await this.buildUserMonthlyPdf(uid, targetMonth);
        let localPath: string | undefined;
        if (options.outDir) {
          localPath = path.join(options.outDir, built.fileName);
          await fs.writeFile(localPath, built.buffer);
          savedLocal += 1;
        }

        if (!configuredGdrive) {
          results.push({
            userId: uid,
            email,
            fileName: built.fileName,
            ...(localPath ? { localPath } : {}),
            status: localPath ? 'LOCAL_ONLY' : 'SKIPPED',
          });
          if (!localPath) skipped += 1;
          continue;
        }

        const res = await this.backupUserMonthlyPdf(uid, targetMonth, source);
        uploaded += 1;
        results.push({
          userId: uid,
          email,
          fileName: res.record.fileName,
          ...(localPath ? { localPath } : {}),
          driveWebViewLink: res.record.driveWebViewLink,
          status: 'UPLOADED',
        });
      } catch (err) {
        failed += 1;
        results.push({
          userId: uid,
          email,
          fileName: this.buildReportFileName(uid, targetMonth),
          status: 'FAILED',
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return {
      month: targetMonth,
      configuredGdrive,
      totalUsers: users.length,
      uploaded,
      savedLocal,
      skipped,
      failed,
      results,
    };
  }
}
