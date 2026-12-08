import { createSign, timingSafeEqual } from 'node:crypto';
import {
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
import { FinanceService } from './finance.service.js';
import { BackupLog, type BackupLogDocument } from './schemas/finance.schemas.js';

export const DEFAULT_DRIVE_BACKUP_FOLDER_ID =
  '1OIqi7_zP7auHgQoGJP0YYMLIB_KTTKdf';

type DriveAuthMode = 'OAUTH2' | 'SERVICE_ACCOUNT' | 'WEBHOOK' | 'NONE';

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
    if (!this.isConfigured()) {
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
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Google Drive backup credentials are not configured on the server. Set GOOGLE_DRIVE_CLIENT_ID + GOOGLE_DRIVE_CLIENT_SECRET + GOOGLE_DRIVE_REFRESH_TOKEN (or Service Account / Webhook) in environment variables.',
      );
    }

    const month = targetMonth || this.getMonthContext().previousMonth;
    const users = await this.userModel.find().sort({ createdAt: 1 }).exec();
    const results: UserBackupResult[] = [];

    for (const user of users) {
      const res = await this.backupUserForMonth(
        {
          userId: user._id.toString(),
          name: user.name,
          email: user.email,
        },
        month,
        options,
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
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Google Drive backup credentials are not configured on the server.',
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
    );
  }

  async getStatusForUser(userId: string) {
    const logs = await this.backupLogModel
      .find({ userId })
      .sort({ month: -1, backedUpAt: -1 })
      .limit(24)
      .exec();

    const ctx = this.getMonthContext();
    return {
      configured: this.isConfigured(),
      authMode: this.getAuthMode(),
      rootFolderId: this.getRootFolderId(),
      rootFolderUrl: this.getRootFolderUrl(),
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
  ): Promise<UserBackupResult> {
    const rootFolderId = this.getRootFolderId();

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
    const mode = this.getAuthMode();

    if (mode === 'WEBHOOK') {
      const webhookUrl = process.env.GOOGLE_DRIVE_WEBHOOK_URL!.trim();
      const res = await this.httpFetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: process.env.GOOGLE_DRIVE_WEBHOOK_SECRET?.trim() || '',
          rootFolderId: params.rootFolderId,
          userFolderName: params.userFolderName,
          month: params.month,
          pdfFileName: params.pdfFileName,
          pdfBase64: params.pdfBuffer.toString('base64'),
          csvFileName: params.csvFileName,
          csvContent: params.csvContent,
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Apps Script webhook error (${res.status}): ${text}`);
      }
      const data = (await res.json()) as Record<string, string>;
      return {
        userFolderId: data.userFolderId ?? '',
        monthFolderId: data.monthFolderId ?? '',
        pdfFileId: data.pdfFileId ?? '',
        csvFileId: data.csvFileId ?? '',
        pdfLink: data.pdfLink ?? '',
      };
    }

    const accessToken = await this.getGoogleAccessToken();

    // 1. Folder per user inside root backup folder
    const userFolderId = await this.findOrCreateDriveFolder(
      accessToken,
      params.userFolderName,
      params.rootFolderId,
    );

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

  private async getGoogleAccessToken(): Promise<string> {
    const mode = this.getAuthMode();
    if (mode === 'OAUTH2') {
      const body = new URLSearchParams({
        client_id: process.env.GOOGLE_DRIVE_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_DRIVE_CLIENT_SECRET!.trim(),
        refresh_token: process.env.GOOGLE_DRIVE_REFRESH_TOKEN!.trim(),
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
