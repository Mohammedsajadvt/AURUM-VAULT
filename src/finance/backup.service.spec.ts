import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { BackupService } from './backup.service.js';
import { extractGdriveFolderId, GdriveService } from './gdrive.service.js';
import { buildMonthlyReportPdfBuffer } from './monthly-report-pdf.util.js';

describe('Monthly Report PDF & Google Drive BackupService', () => {
  it('generates a valid PDF buffer for a monthly financial dashboard', async () => {
    const pdf = await buildMonthlyReportPdfBuffer(
      {
        month: '2026-12',
        profile: {
          ownerName: 'Sajad',
          currencySymbol: '₹',
          currentSalary: 85000,
          currentBankBalance: 42500,
          monthlySavingsTarget: 20000,
        },
        emis: [
          {
            title: 'Car EMI',
            lender: 'HDFC',
            monthlyAmount: 12000,
            paidCurrentMonth: true,
          },
        ],
        bills: [
          {
            title: 'Fiber Internet',
            category: 'Utilities',
            amount: 999,
            paidCurrentMonth: true,
          },
        ],
        debts: [
          {
            personOrEntity: 'Ravi',
            direction: 'OWED',
            totalAmount: 5000,
            paidAmount: 5000,
            status: 'SETTLED',
          },
        ],
        homeAllowances: [
          {
            title: 'Family Support',
            amount: 10000,
            sentThisMonth: true,
          },
        ],
        expenses: [
          {
            title: 'Coffee & Snacks',
            category: 'Food',
            amount: 240,
            date: '2026-12-10',
            paymentMethod: 'UPI',
          },
        ],
        savingsGoals: [
          {
            title: 'Emergency Fund',
            savedAmount: 50000,
            targetAmount: 100000,
          },
        ],
        summary: {
          currentSalary: 85000,
          currentBankBalance: 42500,
          totalMonthlyEmi: 12000,
          totalMonthlyBills: 999,
          totalHomeAllowance: 10000,
          totalMonthExpenses: 240,
          totalMonthEarnings: 500,
          projectedMonthlySavings: 62261,
          savingsRatePercent: 72.8,
          totalGoalSaved: 50000,
          totalGoalTarget: 100000,
        },
      },
      { name: 'Sajad', email: 'sajad@example.com' },
    );

    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(pdf.byteLength).toBeGreaterThan(1000);
    expect(pdf.toString('latin1', 0, 7)).toBe('%PDF-1.');
  });

  it('extracts Google Drive folder IDs from full Drive URLs and raw IDs', () => {
    expect(
      extractGdriveFolderId(
        'https://drive.google.com/drive/folders/1AbCDefGhIjkLmNoPqRsT?usp=sharing',
      ),
    ).toBe('1AbCDefGhIjkLmNoPqRsT');
    expect(extractGdriveFolderId('1RawFolderId99')).toBe('1RawFolderId99');
    expect(extractGdriveFolderId('')).toBe('');
  });

  it('uploads monthly PDF via GdriveService and records BackupRecord metadata', async () => {
    const savedRecords: Array<Record<string, unknown>> = [];
    const backupModel = {
      create: vi.fn(async (doc: Record<string, unknown>) => {
        const created = { _id: 'bk-1', ...doc };
        savedRecords.unshift(created);
        return created;
      }),
      find: vi.fn(() => ({
        sort: () => ({
          limit: () => ({
            exec: async () => savedRecords,
          }),
        }),
      })),
      findOne: vi.fn((query: { userId: string; month: string; status: string }) => ({
        exec: async () =>
          savedRecords.find(
            (r) =>
              r.userId === query.userId &&
              r.month === query.month &&
              r.status === query.status,
          ) ?? null,
      })),
    };
    const profileDoc = {
      userId: 'u-1',
      autoBackupMonthlyGdrive: true,
      save: vi.fn(async () => profileDoc),
    };
    const profileModel = {
      findOne: vi.fn(() => ({ exec: async () => profileDoc })),
    };
    const userModel = {
      findById: vi.fn(() => ({
        exec: async () => ({
          _id: 'u-1',
          name: 'Sajad',
          email: 'sajad@example.com',
        }),
      })),
    };
    const financeService = {
      getOrCreateProfile: vi.fn(async () => profileDoc),
      getDashboard: vi.fn(async () => ({
        month: '2026-12',
        profile: {
          ownerName: 'Sajad',
          currencySymbol: '₹',
          currentSalary: 50000,
          currentBankBalance: 15000,
          monthlySavingsTarget: 10000,
        },
        emis: [],
        bills: [],
        debts: [],
        homeAllowances: [],
        expenses: [],
        savingsGoals: [],
        summary: {
          currentSalary: 50000,
          currentBankBalance: 15000,
          totalMonthlyEmi: 0,
          totalMonthlyBills: 0,
          totalHomeAllowance: 0,
          totalMonthExpenses: 0,
          projectedMonthlySavings: 50000,
          savingsRatePercent: 100,
          totalGoalSaved: 0,
          totalGoalTarget: 0,
        },
      })),
    };
    const gdriveService = {
      isConfigured: vi.fn(() => true),
      getServiceAccountEmail: vi.fn(() => 'bot@example.iam.gserviceaccount.com'),
      getFolderUrl: vi.fn(() => 'https://drive.google.com/drive/folders/folder123'),
      uploadPdfBuffer: vi.fn(async ({ fileName, buffer }) => ({
        fileId: 'drive-file-1',
        fileName,
        webViewLink: 'https://drive.google.com/file/d/drive-file-1/view',
        webContentLink: 'https://drive.google.com/uc?export=download&id=drive-file-1',
        folderUrl: 'https://drive.google.com/drive/folders/folder123',
        sizeBytes: buffer.byteLength,
      })),
    } as unknown as GdriveService;

    const configService = new ConfigService({
      BACKUP_CRON_EXPRESSION: '0 2 1 * *',
    });

    const service = new BackupService(
      backupModel as never,
      profileModel as never,
      userModel as never,
      financeService as never,
      gdriveService,
      configService,
    );

    const res = await service.backupUserMonthlyPdf('u-1', '2026-12', 'WEB');
    expect(res.record.driveWebViewLink).toBe(
      'https://drive.google.com/file/d/drive-file-1/view',
    );
    expect(res.status.configured).toBe(true);
    expect(res.status.latestBackup?.fileName).toContain('2026-12');
    expect(res.status.folderUrl).toBe(
      'https://drive.google.com/drive/folders/folder123',
    );

    const updated = await service.updateBackupSettings('u-1', {
      gdriveFolderUrl: 'https://drive.google.com/drive/folders/myCustomFolder',
    });
    expect(updated.userGdriveLink).toBe(
      'https://drive.google.com/drive/folders/myCustomFolder',
    );
    expect(updated.folderUrl).toBe(
      'https://drive.google.com/drive/folders/myCustomFolder',
    );

    // Verify 1st-of-month catch-up uploads previous month once without duplicating
    await service.ensurePreviousMonthBackupForUser('u-1');
    await service.ensurePreviousMonthBackupForUser('u-1');
    const prevMonth = service.getPreviousMonthKey();
    const prevUploads = savedRecords.filter((r) => r.month === prevMonth);
    expect(prevUploads.length).toBe(1);
    expect(prevUploads[0]?.source).toBe('CRON');
  });
});
