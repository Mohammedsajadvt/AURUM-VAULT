import { createHmac, createSign, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import PDFDocument from 'pdfkit';
import { User, type UserDocument } from '../auth/schemas/user.schema.js';
import type { UpsertDriveConnectionDto } from './dto/finance.dto.js';
import { FinanceService } from './finance.service.js';
import {
  BackupLog,
  type BackupLogDocument,
  DriveConnection,
  type DriveConnectionDocument,
  type DriveConnectionMode,
} from './schemas/finance.schemas.js';

export const DEFAULT_DRIVE_BACKUP_FOLDER_ID =
  '1OIqi7_zP7auHgQoGJP0YYMLIB_KTTKdf';

type DriveAuthMode = 'OAUTH2' | 'SERVICE_ACCOUNT' | 'WEBHOOK' | 'NONE';

interface EffectiveDriveTarget {
  configured: boolean;
  source: 'USER' | 'SERVER' | 'NONE';
  authMode: DriveAuthMode;
  connectionMode: DriveConnectionMode | null;
  targetFolderId: string;
  directFolder: boolean;
  connectedEmail: string;
  folderName: string;
  oauthClientId?: string;
  oauthClientSecret?: string;
  oauthRefreshToken?: string;
  webhookUrl?: string;
  webhookSecret?: string;
}

interface DashboardSnapshot {
  month: string;
  profile: {
    ownerName: string;
    currency: string;
    currencySymbol: string;
    currentSalary: number;
    currentBankBalance: number;
    monthlySavingsTarget: number;
  };
  emis: Array<{
    title: string;
    lender: string;
    monthlyAmount: number;
    dueDay: number;
    totalMonths: number;
    remainingMonths: number;
    paidCurrentMonth: boolean;
  }>;
  bills: Array<{
    title: string;
    category: string;
    amount: number;
    dueDay: number;
    autopay: boolean;
    paidCurrentMonth: boolean;
  }>;
  debts: Array<{
    personOrEntity: string;
    direction: string;
    totalAmount: number;
    paidAmount: number;
    dueDate: string;
    status: string;
  }>;
  homeAllowances: Array<{
    recipient: string;
    frequency: string;
    amount: number;
    sentThisMonth: boolean;
  }>;
  expenses: Array<{
    title: string;
    category: string;
    amount: number;
    date: string;
    paymentMethod: string;
    note: string;
  }>;
  earnings?: Array<{
    title: string;
    category: string;
    amount: number;
    date: string;
    paymentMethod: string;
    note: string;
  }>;
  savingsGoals: Array<{
    title: string;
    priority: string;
    savedAmount: number;
    targetAmount: number;
    targetDate: string;
  }>;
  summary: {
    currentSalary: number;
    currentBankBalance: number;
    totalMonthlyEmi: number;
    totalMonthlyBills: number;
    totalHomeAllowance: number;
    totalMonthExpenses: number;
    totalMonthEarnings?: number;
    totalOutflow: number;
    projectedMonthlySavings: number;
    savingsRatePercent: number;
  };
}

export interface UserBackupResult {
  userId: string;
  email: string;
  name: string;
  month: string;
  status: 'SUCCESS' | 'SKIPPED' | 'FAILED';
  userFolderId?: string;
  monthFolderId?: string;
  drivePdfFileId?: string;
  driveCsvFileId?: string;
  drivePdfLink?: string;
  errorMessage?: string;
}

@Injectable()
export class DriveBackupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DriveBackupService.name);
  private intervalHandle: ReturnType<typeof setInterval> | null = null;
  private startupHandle: ReturnType<typeof setTimeout> | null = null;
  private runningSweep = false;

  constructor(
    private readonly financeService: FinanceService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(BackupLog.name)
    private readonly backupLogModel: Model<BackupLogDocument>,
    @Optional() private readonly customFetch?: typeof fetch,
    @Optional()
    @InjectModel(DriveConnection.name)
    private readonly driveConnectionModel?: Model<DriveConnectionDocument>,
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test' || process.env.VITEST) {
      return;
    }

    // Run a non-blocking check shortly after startup (catches Day 1-5 on Render cold starts)
    this.startupHandle = setTimeout(() => {
      void this.runMonthlyAutoCheck();
    }, 15_000);
    this.startupHandle.unref?.();

    // Check every 6 hours so an always-on instance automatically triggers on Day 1
    this.intervalHandle = setInterval(() => {
      void this.runMonthlyAutoCheck();
    }, 6 * 60 * 60 * 1000);
    this.intervalHandle.unref?.();
  }

  onModuleDestroy(): void {
    if (this.startupHandle) clearTimeout(this.startupHandle);
    if (this.intervalHandle) clearInterval(this.intervalHandle);
  }

  getRootFolderId(): string {
    return (
      process.env.GOOGLE_DRIVE_BACKUP_FOLDER_ID?.trim() ||
      DEFAULT_DRIVE_BACKUP_FOLDER_ID
    );
  }

  getRootFolderUrl(): string {
    return `https://drive.google.com/drive/folders/${this.getRootFolderId()}`;
  }

  getTimezone(): string {
    return process.env.BACKUP_TIMEZONE?.trim() || 'Asia/Kolkata';
  }

  getAuthMode(): DriveAuthMode {
    if (
      process.env.GOOGLE_DRIVE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim() &&
      process.env.GOOGLE_DRIVE_REFRESH_TOKEN?.trim()
    ) {
      return 'OAUTH2';
    }
    if (
      process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON?.trim() ||
      (process.env.GOOGLE_DRIVE_CLIENT_EMAIL?.trim() &&
        process.env.GOOGLE_DRIVE_PRIVATE_KEY?.trim())
    ) {
      return 'SERVICE_ACCOUNT';
    }
    if (process.env.GOOGLE_DRIVE_WEBHOOK_URL?.trim()) {
      return 'WEBHOOK';
    }
    return 'NONE';
  }

  isConfigured(): boolean {
    return this.getAuthMode() !== 'NONE';
  }

  isServerOAuthAvailable(): boolean {
    return Boolean(
      process.env.GOOGLE_DRIVE_CLIENT_ID?.trim() &&
        process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim(),
    );
  }

  getServiceAccountEmail(): string | null {
    if (this.getAuthMode() !== 'SERVICE_ACCOUNT') return null;
    try {
      return this.resolveServiceAccountCreds().clientEmail;
    } catch {
      return null;
    }
  }

  extractDriveFolderId(rawInput?: string): string {
    const trimmed = (rawInput ?? '').trim();
    if (!trimmed) return '';

    const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
    if (folderMatch?.[1]) return folderMatch[1];

    const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    if (idParamMatch?.[1]) return idParamMatch[1];

    if (/^[a-zA-Z0-9_-]{10,}$/.test(trimmed)) {
      return trimmed;
    }

    throw new BadRequestException(
      'Invalid Google Drive folder URL or ID. Paste a Drive folder link like https://drive.google.com/drive/folders/... or a valid folder ID.',
    );
  }

  private validateWebhookUrl(rawUrl?: string): string {
    const trimmed = (rawUrl ?? '').trim();
    if (!trimmed) return '';
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new BadRequestException('Invalid Apps Script webhook URL.');
    }
    if (parsed.protocol !== 'https:') {
      throw new BadRequestException(
        'Webhook URL must use https:// (for example https://script.google.com/macros/s/.../exec).',
      );
    }
    return parsed.toString();
  }

  private getStateSigningSecret(): string {
    return (
      process.env.JWT_SECRET?.trim() ||
      process.env.BACKUP_CRON_SECRET?.trim() ||
      'dev-aurum-vault-secret-change-me'
    );
  }

  private signOAuthState(payload: {
    userId: string;
    folderId: string;
    origin: string;
    redirectUri: string;
    exp: number;
  }): string {
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString(
      'base64url',
    );
    const sig = createHmac('sha256', this.getStateSigningSecret())
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${sig}`;
  }

  private verifyOAuthState(token: string): {
    userId: string;
    folderId: string;
    origin: string;
    redirectUri: string;
    exp: number;
  } {
    const [encoded, sig] = (token || '').split('.');
    if (!encoded || !sig) {
      throw new BadRequestException('Invalid OAuth state parameter.');
    }
    const expectedSig = createHmac('sha256', this.getStateSigningSecret())
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new BadRequestException('OAuth state signature verification failed.');
    }
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as {
      userId: string;
      folderId: string;
      origin: string;
      redirectUri: string;
      exp: number;
    };
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) {
      throw new BadRequestException('OAuth state expired. Please try again.');
    }
    return parsed;
  }

  private async getUserConnectionDoc(
    userId: string,
  ): Promise<DriveConnectionDocument | null> {
    if (!this.driveConnectionModel) return null;
    return this.driveConnectionModel.findOne({ userId }).exec();
  }

  private buildEffectiveTarget(
    conn: DriveConnectionDocument | null,
  ): EffectiveDriveTarget {
    if (conn && conn.enabled !== false) {
      if (conn.connectionMode === 'WEBHOOK' && conn.webhookUrl?.trim()) {
        return {
          configured: true,
          source: 'USER',
          authMode: 'WEBHOOK',
          connectionMode: 'WEBHOOK',
          targetFolderId: conn.folderId?.trim() || '',
          directFolder: true,
          connectedEmail: conn.connectedEmail || '',
          folderName: conn.folderName || '',
          webhookUrl: conn.webhookUrl.trim(),
          webhookSecret: conn.webhookSecret?.trim() || '',
        };
      }

      const clientId =
        conn.oauthClientId?.trim() ||
        process.env.GOOGLE_DRIVE_CLIENT_ID?.trim() ||
        '';
      const clientSecret =
        conn.oauthClientSecret?.trim() ||
        process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim() ||
        '';
      if (
        conn.connectionMode === 'OAUTH2' &&
        conn.oauthRefreshToken?.trim() &&
        clientId &&
        clientSecret
      ) {
        return {
          configured: true,
          source: 'USER',
          authMode: 'OAUTH2',
          connectionMode: 'OAUTH2',
          targetFolderId: conn.folderId?.trim() || '',
          directFolder: true,
          connectedEmail: conn.connectedEmail || '',
          folderName: conn.folderName || '',
          oauthClientId: clientId,
          oauthClientSecret: clientSecret,
          oauthRefreshToken: conn.oauthRefreshToken.trim(),
        };
      }

      if (
        conn.connectionMode === 'SERVER_FOLDER' &&
        conn.folderId?.trim() &&
        this.isConfigured()
      ) {
        return {
          configured: true,
          source: 'USER',
          authMode: this.getAuthMode(),
          connectionMode: 'SERVER_FOLDER',
          targetFolderId: conn.folderId.trim(),
          directFolder: true,
          connectedEmail: conn.connectedEmail || '',
          folderName: conn.folderName || '',
        };
      }
    }

    if (this.isConfigured()) {
      return {
        configured: true,
        source: 'SERVER',
        authMode: this.getAuthMode(),
        connectionMode: null,
        targetFolderId: this.getRootFolderId(),
        directFolder: false,
        connectedEmail: '',
        folderName: '',
      };
    }

    return {
      configured: false,
      source: 'NONE',
      authMode: 'NONE',
      connectionMode: conn?.connectionMode ?? null,
      targetFolderId: conn?.folderId?.trim() || '',
      directFolder: Boolean(conn?.folderId?.trim()),
      connectedEmail: conn?.connectedEmail || '',
      folderName: conn?.folderName || '',
    };
  }

  async resolveEffectiveTarget(userId: string): Promise<EffectiveDriveTarget> {
    const conn = await this.getUserConnectionDoc(userId);
    return this.buildEffectiveTarget(conn);
  }

  async upsertUserConnection(userId: string, dto: UpsertDriveConnectionDto) {
    if (!this.driveConnectionModel) {
      throw new ServiceUnavailableException(
        'Drive connection storage is not available.',
      );
    }

    const existing = await this.driveConnectionModel.findOne({ userId }).exec();
    const folderId =
      dto.folderInput !== undefined
        ? this.extractDriveFolderId(dto.folderInput)
        : existing?.folderId ?? '';
    const webhookUrl =
      dto.webhookUrl !== undefined
        ? this.validateWebhookUrl(dto.webhookUrl)
        : existing?.webhookUrl ?? '';

    const mode: DriveConnectionMode =
      dto.connectionMode ??
      (webhookUrl
        ? 'WEBHOOK'
        : dto.oauthRefreshToken?.trim()
          ? 'OAUTH2'
          : existing?.connectionMode ?? 'WEBHOOK');

    if (mode === 'WEBHOOK' && !webhookUrl) {
      throw new BadRequestException(
        'Please paste your Google Apps Script Web App URL to connect via Webhook.',
      );
    }
    if (mode === 'SERVER_FOLDER') {
      if (!this.isConfigured()) {
        throw new BadRequestException(
          'Server-wide Google Drive credentials are not configured. Connect using Personal Apps Script Webhook or Google OAuth2 instead.',
        );
      }
      if (!folderId) {
        throw new BadRequestException(
          'Please paste your Google Drive Folder URL or Folder ID.',
        );
      }
    }
    if (mode === 'OAUTH2') {
      const nextRefresh =
        dto.oauthRefreshToken?.trim() || existing?.oauthRefreshToken || '';
      const nextClientId =
        dto.oauthClientId?.trim() ||
        existing?.oauthClientId ||
        process.env.GOOGLE_DRIVE_CLIENT_ID?.trim() ||
        '';
      const nextClientSecret =
        dto.oauthClientSecret?.trim() ||
        existing?.oauthClientSecret ||
        process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim() ||
        '';
      if (!nextRefresh || !nextClientId || !nextClientSecret) {
        throw new BadRequestException(
          'OAuth2 requires Client ID, Client Secret, and Refresh Token (or sign in with Google OAuth).',
        );
      }
    }

    const updateSet: Record<string, unknown> = {
      enabled: dto.enabled ?? true,
      connectionMode: mode,
      folderId,
    };

    if (dto.folderName !== undefined) {
      updateSet.folderName = dto.folderName.trim();
    }
    if (dto.webhookUrl !== undefined) {
      updateSet.webhookUrl = webhookUrl;
    }
    if (dto.webhookSecret !== undefined) {
      updateSet.webhookSecret = dto.webhookSecret.trim();
    }
    if (dto.oauthClientId !== undefined) {
      updateSet.oauthClientId = dto.oauthClientId.trim();
    }
    if (dto.oauthClientSecret !== undefined) {
      updateSet.oauthClientSecret = dto.oauthClientSecret.trim();
    }
    if (dto.oauthRefreshToken !== undefined && dto.oauthRefreshToken.trim()) {
      updateSet.oauthRefreshToken = dto.oauthRefreshToken.trim();
    }

    await this.driveConnectionModel
      .findOneAndUpdate(
        { userId },
        { $set: updateSet },
        { upsert: true, new: true },
      )
      .exec();

    return this.getStatusForUser(userId);
  }

  async disconnectUserConnection(userId: string) {
    if (this.driveConnectionModel) {
      await this.driveConnectionModel.findOneAndDelete({ userId }).exec();
    }
    return this.getStatusForUser(userId);
  }

  async createOAuthUrl(
    userId: string,
    params: {
      folderInput?: string;
      origin?: string;
      redirectUri: string;
      clientId?: string;
      clientSecret?: string;
    },
  ): Promise<{ url: string }> {
    const existing = await this.getUserConnectionDoc(userId);
    const clientId =
      params.clientId?.trim() ||
      existing?.oauthClientId?.trim() ||
      process.env.GOOGLE_DRIVE_CLIENT_ID?.trim() ||
      '';
    const clientSecret =
      params.clientSecret?.trim() ||
      existing?.oauthClientSecret?.trim() ||
      process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim() ||
      '';

    if (!clientId || !clientSecret) {
      throw new BadRequestException(
        'Google OAuth2 Client ID & Secret are not configured. Either use Personal Apps Script Webhook or enter your Google OAuth2 Client ID & Secret.',
      );
    }

    const folderId =
      params.folderInput !== undefined
        ? this.extractDriveFolderId(params.folderInput)
        : existing?.folderId ?? '';

    if (
      this.driveConnectionModel &&
      (params.clientId?.trim() || params.clientSecret?.trim() || folderId)
    ) {
      const preSave: Record<string, unknown> = { folderId };
      if (params.clientId?.trim()) preSave.oauthClientId = params.clientId.trim();
      if (params.clientSecret?.trim())
        preSave.oauthClientSecret = params.clientSecret.trim();
      await this.driveConnectionModel
        .findOneAndUpdate(
          { userId },
          { $set: preSave, $setOnInsert: { connectionMode: 'OAUTH2', enabled: false } },
          { upsert: true },
        )
        .exec();
    }

    const state = this.signOAuthState({
      userId,
      folderId,
      origin: params.origin?.trim() || process.env.FRONTEND_URL?.split(',')[0]?.trim() || 'http://localhost:3000',
      redirectUri: params.redirectUri,
      exp: Date.now() + 15 * 60 * 1000,
    });

    const query = new URLSearchParams({
      client_id: clientId,
      redirect_uri: params.redirectUri,
      response_type: 'code',
      scope:
        'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email',
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state,
    });

    return {
      url: `https://accounts.google.com/o/oauth2/v2/auth?${query.toString()}`,
    };
  }

  async handleOAuthCallback(
    code: string,
    stateToken: string,
  ): Promise<{ email: string; origin: string; folderId: string }> {
    const state = this.verifyOAuthState(stateToken);
    const existing = await this.getUserConnectionDoc(state.userId);
    const clientId =
      existing?.oauthClientId?.trim() ||
      process.env.GOOGLE_DRIVE_CLIENT_ID?.trim() ||
      '';
    const clientSecret =
      existing?.oauthClientSecret?.trim() ||
      process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim() ||
      '';

    if (!clientId || !clientSecret) {
      throw new BadRequestException('Google OAuth2 client credentials missing.');
    }

    const tokenRes = await this.httpFetch(
      'https://oauth2.googleapis.com/token',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: state.redirectUri,
          grant_type: 'authorization_code',
        }).toString(),
      },
    );

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      throw new BadRequestException(
        `Google OAuth2 token exchange failed: ${errText}`,
      );
    }

    const tokens = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
    };
    const refreshToken =
      tokens.refresh_token?.trim() || existing?.oauthRefreshToken?.trim() || '';
    if (!refreshToken) {
      throw new BadRequestException(
        'Google did not return a refresh token. Please remove app access in Google Account permissions and try connecting again.',
      );
    }

    let email = existing?.connectedEmail || '';
    if (tokens.access_token) {
      try {
        const userInfoRes = await this.httpFetch(
          'https://www.googleapis.com/oauth2/v2/userinfo',
          {
            headers: { Authorization: `Bearer ${tokens.access_token}` },
          },
        );
        if (userInfoRes.ok) {
          const info = (await userInfoRes.json()) as { email?: string };
          if (info.email) email = info.email;
        }
      } catch {
        // Non-fatal: email is just a display label
      }
    }

    if (this.driveConnectionModel) {
      await this.driveConnectionModel
        .findOneAndUpdate(
          { userId: state.userId },
          {
            $set: {
              enabled: true,
              connectionMode: 'OAUTH2',
              folderId: state.folderId || existing?.folderId || '',
              oauthRefreshToken: refreshToken,
              connectedEmail: email,
            },
          },
          { upsert: true, new: true },
        )
        .exec();
    }

    return {
      email,
      origin: state.origin,
      folderId: state.folderId || existing?.folderId || '',
    };
  }

  /**
   * Computes current date parts in the configured timezone and returns the
   * previous calendar month key (`YYYY-MM`) that should be backed up on Day 1.
   */
  getMonthContext(
    now: Date = new Date(),
    timeZone: string = this.getTimezone(),
  ): {
    year: number;
    month: number;
    day: number;
    currentMonth: string;
    previousMonth: string;
  } {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);

    const year = Number(
      parts.find((p) => p.type === 'year')?.value ?? now.getUTCFullYear(),
    );
    const month = Number(
      parts.find((p) => p.type === 'month')?.value ?? now.getUTCMonth() + 1,
    );
    const day = Number(
      parts.find((p) => p.type === 'day')?.value ?? now.getUTCDate(),
    );

    const currentMonth = `${year}-${String(month).padStart(2, '0')}`;
    const prevDate = new Date(Date.UTC(year, month - 2, 1));
    const previousMonth = `${prevDate.getUTCFullYear()}-${String(
      prevDate.getUTCMonth() + 1,
    ).padStart(2, '0')}`;

    return { year, month, day, currentMonth, previousMonth };
  }

  verifyCronSecret(provided?: string): boolean {
    const expected =
      process.env.BACKUP_CRON_SECRET?.trim() ||
      process.env.CRON_SECRET?.trim();
    if (!expected) return true;
    if (!provided) return false;
    const clean = provided.replace(/^Bearer\s+/i, '').trim();
    const a = Buffer.from(clean);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }

  async runMonthlyAutoCheck(now: Date = new Date()): Promise<void> {
    if (this.runningSweep) return;

    const hasUserConnections = this.driveConnectionModel
      ? (await this.driveConnectionModel.countDocuments({ enabled: true }).exec()) > 0
      : false;
    if (!this.isConfigured() && !hasUserConnections) {
      return;
    }

    const { day, previousMonth } = this.getMonthContext(now);
    const catchUpWindowDays = Math.max(
      1,
      Number(process.env.BACKUP_CATCHUP_DAYS ?? 5),
    );
    if (day > catchUpWindowDays) {
      return;
    }

    this.runningSweep = true;
    try {
      const summary = await this.backupAllUsersForMonth(previousMonth, {
        force: false,
      });
      this.logger.log(
        `Auto-backup check for ${previousMonth} (day ${day}): ${summary.succeeded} succeeded, ${summary.skipped} skipped, ${summary.failed} failed`,
      );
    } catch (err) {
      this.logger.error(
        `Monthly auto-backup failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      this.runningSweep = false;
    }
  }

  async backupAllUsersForMonth(
    targetMonth?: string,
    options: { force?: boolean } = {},
  ): Promise<{
    month: string;
    rootFolderId: string;
    rootFolderUrl: string;
    authMode: DriveAuthMode;
    totalUsers: number;
    succeeded: number;
    skipped: number;
    failed: number;
    results: UserBackupResult[];
  }> {
    const enabledUserConnections = this.driveConnectionModel
      ? await this.driveConnectionModel.find({ enabled: true }).exec()
      : [];
    const connectionByUserId = new Map(
      enabledUserConnections.map((c) => [c.userId, c]),
    );

    if (!this.isConfigured() && enabledUserConnections.length === 0) {
      throw new ServiceUnavailableException(
        'No Google Drive backup connections are configured yet.',
      );
    }

    const month = targetMonth || this.getMonthContext().previousMonth;
    const users = await this.userModel.find().sort({ createdAt: 1 }).exec();
    const results: UserBackupResult[] = [];

    for (const user of users) {
      const uid = user._id.toString();
      const target = this.buildEffectiveTarget(connectionByUserId.get(uid) ?? null);
      if (!target.configured) {
        results.push({
          userId: uid,
          email: user.email,
          name: user.name,
          month,
          status: 'SKIPPED',
          errorMessage: 'User has not connected Google Drive yet.',
        });
        continue;
      }

      const res = await this.backupUserForMonth(
        {
          userId: uid,
          name: user.name,
          email: user.email,
        },
        month,
        options,
        target,
      );
      results.push(res);
    }

    return {
      month,
      rootFolderId: this.getRootFolderId(),
      rootFolderUrl: this.getRootFolderUrl(),
      authMode: this.getAuthMode(),
      totalUsers: users.length,
      succeeded: results.filter((r) => r.status === 'SUCCESS').length,
      skipped: results.filter((r) => r.status === 'SKIPPED').length,
      failed: results.filter((r) => r.status === 'FAILED').length,
      results,
    };
  }

  async backupSingleUserById(
    userId: string,
    targetMonth?: string,
    force = true,
  ): Promise<UserBackupResult> {
    const target = await this.resolveEffectiveTarget(userId);
    if (!target.configured) {
      throw new ServiceUnavailableException(
        'Google Drive is not connected yet. Connect your Google Drive folder below to enable backups.',
      );
    }
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new ServiceUnavailableException('User account not found');
    }
    const month = targetMonth || this.getMonthContext().previousMonth;
    return this.backupUserForMonth(
      { userId: user._id.toString(), name: user.name, email: user.email },
      month,
      { force },
      target,
    );
  }

  async getStatusForUser(userId: string) {
    const [logs, conn] = await Promise.all([
      this.backupLogModel
        .find({ userId })
        .sort({ month: -1, backedUpAt: -1 })
        .limit(24)
        .exec(),
      this.getUserConnectionDoc(userId),
    ]);

    const target = this.buildEffectiveTarget(conn);
    const ctx = this.getMonthContext();
    const lastSuccessLog = logs.find((l) => l.status === 'SUCCESS');

    const folderId =
      target.targetFolderId || lastSuccessLog?.userFolderId || '';
    const folderUrl = folderId
      ? `https://drive.google.com/drive/folders/${folderId}`
      : '';

    return {
      configured: target.configured,
      userConfigured: target.source === 'USER',
      serverConfigured: this.isConfigured(),
      serverOAuthAvailable: this.isServerOAuthAvailable(),
      serviceAccountEmail: this.getServiceAccountEmail(),
      authMode: target.authMode,
      connectionMode: conn?.connectionMode ?? null,
      connectedEmail: conn?.connectedEmail ?? '',
      folderId: conn?.folderId ?? '',
      folderName: conn?.folderName ?? '',
      folderUrl,
      webhookUrl: conn?.webhookUrl ?? '',
      hasWebhookSecret: Boolean(conn?.webhookSecret),
      hasCustomOAuthApp: Boolean(
        conn?.oauthClientId && conn?.oauthClientSecret,
      ),
      rootFolderId: target.source === 'SERVER' ? this.getRootFolderId() : folderId,
      rootFolderUrl: folderUrl,
      timezone: this.getTimezone(),
      currentMonth: ctx.currentMonth,
      previousMonth: ctx.previousMonth,
      logs,
    };
  }

  async backupUserForMonth(
    user: { userId: string; name: string; email: string },
    month: string,
    options: { force?: boolean } = {},
    preResolvedTarget?: EffectiveDriveTarget,
  ): Promise<UserBackupResult> {
    const target =
      preResolvedTarget ?? (await this.resolveEffectiveTarget(user.userId));
    const rootFolderId = target.targetFolderId;

    if (!options.force) {
      const existing = await this.backupLogModel
        .findOne({ userId: user.userId, month, status: 'SUCCESS' })
        .exec();
      if (existing) {
        return {
          userId: user.userId,
          email: user.email,
          name: user.name,
          month,
          status: 'SKIPPED',
          userFolderId: existing.userFolderId,
          monthFolderId: existing.monthFolderId,
          drivePdfFileId: existing.drivePdfFileId,
          driveCsvFileId: existing.driveCsvFileId,
          drivePdfLink: existing.drivePdfLink,
        };
      }
    }

    try {
      const dashboard = (await this.financeService.getDashboard(
        user.userId,
        month,
        user.name,
      )) as unknown as DashboardSnapshot;

      const pdfBuffer = await this.buildInvoicePdfBuffer(dashboard, user);
      const csvContent = this.buildStatementCsv(dashboard, user);

      const safeUserFolderName = this.sanitizeFolderName(
        `${user.name || 'User'} (${user.email})`,
      );
      const pdfFileName = `aurum-vault-${month}-invoice.pdf`;
      const csvFileName = `aurum-vault-${month}-statement.csv`;

      const upload = await this.uploadToDrive({
        target,
        rootFolderId,
        userFolderName: safeUserFolderName,
        month,
        pdfBuffer,
        pdfFileName,
        csvContent,
        csvFileName,
      });

      await this.backupLogModel
        .findOneAndUpdate(
          { userId: user.userId, month },
          {
            $set: {
              userEmail: user.email,
              userName: user.name,
              rootFolderId,
              userFolderId: upload.userFolderId,
              monthFolderId: upload.monthFolderId,
              drivePdfFileId: upload.pdfFileId,
              driveCsvFileId: upload.csvFileId,
              drivePdfLink: upload.pdfLink,
              status: 'SUCCESS',
              errorMessage: '',
              expenseCount: dashboard.expenses.length,
              totalExpenses: dashboard.summary.totalMonthExpenses,
              backedUpAt: new Date(),
            },
          },
          { upsert: true, new: true },
        )
        .exec();

      return {
        userId: user.userId,
        email: user.email,
        name: user.name,
        month,
        status: 'SUCCESS',
        userFolderId: upload.userFolderId,
        monthFolderId: upload.monthFolderId,
        drivePdfFileId: upload.pdfFileId,
        driveCsvFileId: upload.csvFileId,
        drivePdfLink: upload.pdfLink,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await this.backupLogModel
        .findOneAndUpdate(
          { userId: user.userId, month },
          {
            $set: {
              userEmail: user.email,
              userName: user.name,
              rootFolderId,
              status: 'FAILED',
              errorMessage: message,
              backedUpAt: new Date(),
            },
          },
          { upsert: true, new: true },
        )
        .exec();

      return {
        userId: user.userId,
        email: user.email,
        name: user.name,
        month,
        status: 'FAILED',
        errorMessage: message,
      };
    }
  }

  private sanitizeFolderName(raw: string): string {
    return raw.replace(/[\\/:*?"<>|]/g, '-').trim().slice(0, 120) || 'Vault-User';
  }

  private pdfCurrencySymbol(symbol: string): string {
    if (!symbol || symbol === '₹') return 'INR ';
    return symbol;
  }

  private fmtPdfMoney(amount: number, symbol: string): string {
    const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
    const prefix = this.pdfCurrencySymbol(symbol);
    const formatted = new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: 0,
    }).format(Math.abs(safe));
    return safe < 0 ? `-${prefix}${formatted}` : `${prefix}${formatted}`;
  }

  async buildInvoicePdfBuffer(
    data: DashboardSnapshot,
    user: { name: string; email: string },
  ): Promise<Buffer> {
    const doc = new PDFDocument({ size: 'A4', margin: 36 });
    const chunks: Buffer[] = [];

    return new Promise<Buffer>((resolve, reject) => {
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const sym = data.profile.currencySymbol || '₹';
      const gold = '#B8921E';
      const dark = '#18181B';
      const muted = '#52525B';

      // Header
      doc
        .fontSize(18)
        .fillColor(dark)
        .text('AURUM VAULT', { continued: false });
      doc
        .fontSize(10)
        .fillColor(muted)
        .text(
          `Monthly Financial Statement & Expense Invoice (${data.month})`,
        );
      doc
        .fontSize(9)
        .fillColor(muted)
        .text(
          `Account: ${data.profile.ownerName || user.name} (${user.email}) · Auto-Backed Up: ${new Date().toISOString().slice(0, 10)}`,
        );
      doc
        .moveTo(36, doc.y + 8)
        .lineTo(559, doc.y + 8)
        .strokeColor(gold)
        .lineWidth(1.5)
        .stroke();
      doc.moveDown(1.2);

      // Summary KPIs
      doc.fontSize(11).fillColor(dark).text('MONTHLY SUMMARY', { underline: true });
      doc.moveDown(0.3);
      const summaryLines = [
        `Current Salary: ${this.fmtPdfMoney(data.summary.currentSalary, sym)}`,
        `Bank Balance: ${this.fmtPdfMoney(data.summary.currentBankBalance, sym)}`,
        `Month Earnings / Cashback: ${this.fmtPdfMoney(data.summary.totalMonthEarnings ?? 0, sym)}`,
        `Total Monthly EMIs: ${this.fmtPdfMoney(data.summary.totalMonthlyEmi, sym)}`,
        `Total Monthly Bills: ${this.fmtPdfMoney(data.summary.totalMonthlyBills, sym)}`,
        `Home Allowance: ${this.fmtPdfMoney(data.summary.totalHomeAllowance, sym)}`,
        `Personal Expenses (${data.expenses.length}): ${this.fmtPdfMoney(data.summary.totalMonthExpenses, sym)}`,
        `Total Outflow: ${this.fmtPdfMoney(data.summary.totalOutflow, sym)}`,
        `Projected Monthly Savings: ${this.fmtPdfMoney(data.summary.projectedMonthlySavings, sym)} (${data.summary.savingsRatePercent}%)`,
      ];
      doc.fontSize(9.5).fillColor(dark);
      for (const line of summaryLines) {
        doc.text(`• ${line}`);
      }
      doc.moveDown(0.9);

      const writeSection = (
        heading: string,
        lines: string[],
        emptyText: string,
      ) => {
        if (doc.y > 740) doc.addPage();
        doc.fontSize(11).fillColor(dark).text(heading, { underline: true });
        doc.moveDown(0.25);
        doc.fontSize(9).fillColor(lines.length ? dark : muted);
        if (lines.length === 0) {
          doc.text(emptyText);
        } else {
          for (const l of lines) {
            if (doc.y > 760) doc.addPage();
            doc.text(l);
          }
        }
        doc.moveDown(0.7);
      };

      writeSection(
        `PERSONAL EXPENSES (${data.month})`,
        data.expenses.map(
          (e) =>
            `${e.date} | ${e.title} [${e.category}] (${e.paymentMethod}) — ${this.fmtPdfMoney(e.amount, sym)}${e.note ? ` · ${e.note}` : ''}`,
        ),
        'No personal expenses recorded for this month.',
      );

      writeSection(
        `EARNINGS & CASHBACK (${data.month})`,
        (data.earnings ?? []).map(
          (e) =>
            `${e.date} | ${e.title} [${e.category}] (${e.paymentMethod}) — +${this.fmtPdfMoney(e.amount, sym)}`,
        ),
        'No extra earnings or cashback recorded for this month.',
      );

      writeSection(
        'EMIS & MONTHLY BILLS',
        [
          ...data.emis.map(
            (e) =>
              `EMI: ${e.title} (${e.lender || 'Lender'}) · Day ${e.dueDay} · ${e.remainingMonths}/${e.totalMonths} mo left · ${this.fmtPdfMoney(e.monthlyAmount, sym)} [${e.paidCurrentMonth ? 'PAID' : 'PENDING'}]`,
          ),
          ...data.bills.map(
            (b) =>
              `BILL: ${b.title} [${b.category}] · ${b.dueDay > 0 ? `Day ${b.dueDay}` : 'Flexible'} · ${this.fmtPdfMoney(b.amount, sym)} [${b.paidCurrentMonth ? 'PAID' : 'PENDING'}]`,
          ),
        ],
        'No EMIs or bills recorded.',
      );

      writeSection(
        'HOME ALLOWANCE & DEBTS',
        [
          ...data.homeAllowances.map(
            (h) =>
              `HOME: ${h.recipient} (${h.frequency}) — ${this.fmtPdfMoney(h.amount, sym)} [${h.sentThisMonth ? 'SENT' : 'PENDING'}]`,
          ),
          ...data.debts.map(
            (d) =>
              `DEBT (${d.direction}): ${d.personOrEntity} — Paid ${this.fmtPdfMoney(d.paidAmount, sym)} / ${this.fmtPdfMoney(d.totalAmount, sym)} [${d.status}]`,
          ),
        ],
        'No home allowances or debts recorded.',
      );

      writeSection(
        'SAVINGS GOALS',
        data.savingsGoals.map((g) => {
          const pct = Math.min(
            100,
            Math.round((g.savedAmount / Math.max(1, g.targetAmount)) * 100),
          );
          return `${g.title} [${g.priority}] — ${this.fmtPdfMoney(g.savedAmount, sym)} / ${this.fmtPdfMoney(g.targetAmount, sym)} (${pct}%)${g.targetDate ? ` · Target ${g.targetDate}` : ''}`;
        }),
        'No savings goals created yet.',
      );

      doc.end();
    });
  }

  buildStatementCsv(
    data: DashboardSnapshot,
    user: { name: string; email: string },
  ): string {
    const csvCell = (val: unknown): string => {
      const s = String(val ?? '');
      if (s.includes(',') || s.includes('"') || s.includes('\n')) {
        return `"${s.replaceAll('"', '""')}"`;
      }
      return s;
    };

    const sym = data.profile.currencySymbol || '₹';
    const rows: Array<Array<string | number>> = [
      ['AURUM VAULT BACKUP STATEMENT', data.month, user.name, user.email],
      [],
      ['SUMMARY', `Amount (${sym})`],
      ['Current Salary', data.summary.currentSalary],
      ['Current Bank Balance', data.summary.currentBankBalance],
      ['Total Monthly EMI', data.summary.totalMonthlyEmi],
      ['Total Monthly Bills', data.summary.totalMonthlyBills],
      ['Total Home Allowance', data.summary.totalHomeAllowance],
      ['Total Month Expenses', data.summary.totalMonthExpenses],
      ['Total Month Earnings', data.summary.totalMonthEarnings ?? 0],
      ['Total Outflow', data.summary.totalOutflow],
      ['Projected Monthly Savings', data.summary.projectedMonthlySavings],
      [],
      ['EXPENSES', 'Category', 'Date', 'Payment Method', 'Amount', 'Note'],
      ...data.expenses.map((e) => [
        e.title,
        e.category,
        e.date,
        e.paymentMethod,
        e.amount,
        e.note,
      ]),
      [],
      ['EARNINGS', 'Category', 'Date', 'Payment Method', 'Amount', 'Note'],
      ...(data.earnings ?? []).map((e) => [
        e.title,
        e.category,
        e.date,
        e.paymentMethod,
        e.amount,
        e.note,
      ]),
      [],
      ['SAVINGS GOALS', 'Priority', 'Saved', 'Target', 'Target Date'],
      ...data.savingsGoals.map((g) => [
        g.title,
        g.priority,
        g.savedAmount,
        g.targetAmount,
        g.targetDate,
      ]),
    ];

    return rows.map((r) => r.map(csvCell).join(',')).join('\n');
  }

  private get httpFetch(): typeof fetch {
    return this.customFetch ?? globalThis.fetch;
  }

  private async uploadToDrive(params: {
    target: EffectiveDriveTarget;
    rootFolderId: string;
    userFolderName: string;
    month: string;
    pdfBuffer: Buffer;
    pdfFileName: string;
    csvContent: string;
    csvFileName: string;
  }): Promise<{
    userFolderId: string;
    monthFolderId: string;
    pdfFileId: string;
    csvFileId: string;
    pdfLink: string;
  }> {
    const mode = params.target.authMode;

    if (mode === 'WEBHOOK') {
      const webhookUrl =
        params.target.webhookUrl || process.env.GOOGLE_DRIVE_WEBHOOK_URL!.trim();
      const webhookSecret =
        params.target.webhookSecret !== undefined
          ? params.target.webhookSecret
          : process.env.GOOGLE_DRIVE_WEBHOOK_SECRET?.trim() || '';

      const res = await this.httpFetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: webhookSecret,
          rootFolderId: params.rootFolderId,
          directFolder: params.target.directFolder,
          userFolderName: params.userFolderName,
          month: params.month,
          pdfFileName: params.pdfFileName,
          pdfBase64: params.pdfBuffer.toString('base64'),
          csvFileName: params.csvFileName,
          csvContent: params.csvContent,
        }),
      });
      const rawText = await res.text();
      if (!res.ok) {
        throw new Error(`Apps Script webhook error (${res.status}): ${rawText}`);
      }
      let data: Record<string, string>;
      try {
        data = JSON.parse(rawText) as Record<string, string>;
      } catch {
        throw new Error(
          'Apps Script webhook did not return valid JSON. Make sure it is deployed as a Web App with "Execute as: Me" and "Who has access: Anyone".',
        );
      }
      if (data.error) {
        throw new Error(`Apps Script webhook rejected request: ${data.error}`);
      }
      return {
        userFolderId: data.userFolderId || params.rootFolderId || '',
        monthFolderId: data.monthFolderId ?? '',
        pdfFileId: data.pdfFileId ?? '',
        csvFileId: data.csvFileId ?? '',
        pdfLink: data.pdfLink ?? '',
      };
    }

    const accessToken = await this.getGoogleAccessToken(params.target);

    // If user connected their own Drive folder directly, place month folder inside it;
    // if user uses OAuth2 without specifying a folder, create/reuse "Aurum Vault Backups" in My Drive root;
    // otherwise (server shared folder) create per-user subfolder inside rootFolderId.
    let userFolderId: string;
    if (params.target.directFolder) {
      userFolderId = params.rootFolderId
        ? params.rootFolderId
        : await this.findOrCreateDriveFolder(
            accessToken,
            'Aurum Vault Backups',
            'root',
          );
    } else {
      userFolderId = await this.findOrCreateDriveFolder(
        accessToken,
        params.userFolderName,
        params.rootFolderId,
      );
    }

    // 2. Month subfolder inside user folder (YYYY-MM)
    const monthFolderId = await this.findOrCreateDriveFolder(
      accessToken,
      params.month,
      userFolderId,
    );

    // 3. Upsert PDF invoice + CSV statement inside user/month folder
    const pdfRes = await this.upsertDriveFile(
      accessToken,
      params.pdfFileName,
      'application/pdf',
      params.pdfBuffer,
      monthFolderId,
    );
    const csvRes = await this.upsertDriveFile(
      accessToken,
      params.csvFileName,
      'text/csv',
      Buffer.from(params.csvContent, 'utf8'),
      monthFolderId,
    );

    return {
      userFolderId,
      monthFolderId,
      pdfFileId: pdfRes.id,
      csvFileId: csvRes.id,
      pdfLink:
        pdfRes.webViewLink ||
        `https://drive.google.com/file/d/${pdfRes.id}/view`,
    };
  }

  private async getGoogleAccessToken(
    target?: EffectiveDriveTarget,
  ): Promise<string> {
    const mode = target?.authMode ?? this.getAuthMode();
    if (mode === 'OAUTH2') {
      const clientId =
        target?.oauthClientId || process.env.GOOGLE_DRIVE_CLIENT_ID!.trim();
      const clientSecret =
        target?.oauthClientSecret ||
        process.env.GOOGLE_DRIVE_CLIENT_SECRET!.trim();
      const refreshToken =
        target?.oauthRefreshToken ||
        process.env.GOOGLE_DRIVE_REFRESH_TOKEN!.trim();

      const body = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      });
      const res = await this.httpFetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Google OAuth2 token error (${res.status}): ${errText}`);
      }
      const data = (await res.json()) as { access_token: string };
      return data.access_token;
    }

    if (mode === 'SERVICE_ACCOUNT') {
      const { clientEmail, privateKey } = this.resolveServiceAccountCreds();
      const now = Math.floor(Date.now() / 1000);
      const header = Buffer.from(
        JSON.stringify({ alg: 'RS256', typ: 'JWT' }),
      ).toString('base64url');
      const claim = Buffer.from(
        JSON.stringify({
          iss: clientEmail,
          scope: 'https://www.googleapis.com/auth/drive',
          aud: 'https://oauth2.googleapis.com/token',
          exp: now + 3600,
          iat: now,
        }),
      ).toString('base64url');
      const signingInput = `${header}.${claim}`;
      const signer = createSign('RSA-SHA256');
      signer.update(signingInput);
      const signature = signer.sign(privateKey).toString('base64url');
      const assertion = `${signingInput}.${signature}`;

      const body = new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      });
      const res = await this.httpFetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(
          `Google Service Account token error (${res.status}): ${errText}`,
        );
      }
      const data = (await res.json()) as { access_token: string };
      return data.access_token;
    }

    throw new Error('No Google Drive credentials configured');
  }

  private resolveServiceAccountCreds(): {
    clientEmail: string;
    privateKey: string;
  } {
    const rawJson = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON?.trim();
    if (rawJson) {
      const decoded = rawJson.startsWith('{')
        ? rawJson
        : Buffer.from(rawJson, 'base64').toString('utf8');
      const parsed = JSON.parse(decoded) as {
        client_email?: string;
        private_key?: string;
      };
      if (!parsed.client_email || !parsed.private_key) {
        throw new Error('Invalid GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON');
      }
      return {
        clientEmail: parsed.client_email,
        privateKey: parsed.private_key.replace(/\\n/g, '\n'),
      };
    }

    return {
      clientEmail: process.env.GOOGLE_DRIVE_CLIENT_EMAIL!.trim(),
      privateKey: process.env.GOOGLE_DRIVE_PRIVATE_KEY!.replace(/\\n/g, '\n'),
    };
  }

  private async findOrCreateDriveFolder(
    accessToken: string,
    folderName: string,
    parentId: string,
  ): Promise<string> {
    const escaped = folderName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const q = `name = '${escaped}' and '${parentId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
    const listUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q,
    )}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`;

    const listRes = await this.httpFetch(listUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!listRes.ok) {
      const errText = await listRes.text();
      throw new Error(
        `Drive folder lookup failed (${listRes.status}): ${errText}`,
      );
    }
    const listData = (await listRes.json()) as {
      files?: Array<{ id: string; name: string }>;
    };
    if (listData.files && listData.files.length > 0) {
      return listData.files[0].id;
    }

    const createRes = await this.httpFetch(
      'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: folderName,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [parentId],
        }),
      },
    );
    if (!createRes.ok) {
      const errText = await createRes.text();
      throw new Error(
        `Drive folder creation failed (${createRes.status}): ${errText}`,
      );
    }
    const created = (await createRes.json()) as { id: string };
    return created.id;
  }

  private async upsertDriveFile(
    accessToken: string,
    fileName: string,
    mimeType: string,
    content: Buffer,
    parentFolderId: string,
  ): Promise<{ id: string; webViewLink?: string }> {
    const escaped = fileName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const q = `name = '${escaped}' and '${parentFolderId}' in parents and trashed = false`;
    const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q,
    )}&fields=files(id,webViewLink)&supportsAllDrives=true&includeItemsFromAllDrives=true`;

    const searchRes = await this.httpFetch(searchUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const searchData = searchRes.ok
      ? ((await searchRes.json()) as {
          files?: Array<{ id: string; webViewLink?: string }>;
        })
      : { files: [] };
    const existingId = searchData.files?.[0]?.id;

    const boundary = `aurum_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const metadata = existingId
      ? { name: fileName }
      : { name: fileName, parents: [parentFolderId] };

    const head = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
        metadata,
      )}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
      'utf8',
    );
    const tail = Buffer.from(`\r\n--${boundary}--`, 'utf8');
    const multipartBody = Buffer.concat([head, content, tail]);

    const uploadUrl = existingId
      ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart&supportsAllDrives=true&fields=id,webViewLink`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,webViewLink';

    const uploadRes = await this.httpFetch(uploadUrl, {
      method: existingId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      throw new Error(
        `Drive file upload failed (${uploadRes.status}): ${errText}`,
      );
    }

    return (await uploadRes.json()) as { id: string; webViewLink?: string };
  }
}
