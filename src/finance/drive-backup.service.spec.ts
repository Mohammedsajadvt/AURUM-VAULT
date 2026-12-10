import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_DRIVE_BACKUP_FOLDER_ID,
  DriveBackupService,
} from './drive-backup.service.js';

describe('DriveBackupService', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('computes previous month correctly on Day 1 in Asia/Kolkata (including Jan -> Dec)', () => {
    const service = new DriveBackupService(
      {} as never,
      {} as never,
      {} as never,
    );

    const decFirst = new Date('2026-12-01T00:30:00+05:30');
    const decCtx = service.getMonthContext(decFirst, 'Asia/Kolkata');
    expect(decCtx.day).toBe(1);
    expect(decCtx.currentMonth).toBe('2026-12');
    expect(decCtx.previousMonth).toBe('2026-11');

    const janFirst = new Date('2027-01-01T01:00:00+05:30');
    const janCtx = service.getMonthContext(janFirst, 'Asia/Kolkata');
    expect(janCtx.day).toBe(1);
    expect(janCtx.currentMonth).toBe('2027-01');
    expect(janCtx.previousMonth).toBe('2026-12');
  });

  it('defaults root Drive folder ID to the configured backup folder', () => {
    delete process.env.GOOGLE_DRIVE_BACKUP_FOLDER_ID;
    const service = new DriveBackupService(
      {} as never,
      {} as never,
      {} as never,
    );
    expect(service.getRootFolderId()).toBe(DEFAULT_DRIVE_BACKUP_FOLDER_ID);
    expect(service.getRootFolderUrl()).toBe(
      `https://drive.google.com/drive/folders/${DEFAULT_DRIVE_BACKUP_FOLDER_ID}`,
    );
  });

  it('generates valid PDF buffer and CSV statement and uploads into per-user/month Drive folders', async () => {
    process.env.GOOGLE_DRIVE_CLIENT_ID = 'client-id';
    process.env.GOOGLE_DRIVE_CLIENT_SECRET = 'client-secret';
    process.env.GOOGLE_DRIVE_REFRESH_TOKEN = 'refresh-token';

    const dashboardMock = {
      month: '2026-11',
      profile: {
        ownerName: 'Sajad Vault',
        currency: 'INR',
        currencySymbol: '₹',
        currentSalary: 25000,
        currentBankBalance: 5000,
        monthlySavingsTarget: 5000,
      },
      emis: [],
      bills: [],
      debts: [],
      homeAllowances: [],
      expenses: [
        {
          title: 'Petrol',
          category: 'Petrol',
          amount: 200,
          date: '2026-11-12',
          paymentMethod: 'UPI',
          note: '',
        },
      ],
      earnings: [],
      savingsGoals: [
        {
          title: 'Fee Ignou',
          priority: 'HIGH',
          savedAmount: 2000,
          targetAmount: 7055,
          targetDate: '2027-01-10',
        },
      ],
      summary: {
        currentSalary: 25000,
        currentBankBalance: 5000,
        totalMonthlyEmi: 0,
        totalMonthlyBills: 0,
        totalHomeAllowance: 0,
        totalMonthExpenses: 200,
        totalMonthEarnings: 0,
        totalOutflow: 200,
        projectedMonthlySavings: 24800,
        savingsRatePercent: 99,
      },
    };

    const financeServiceMock = {
      getDashboard: vi.fn().mockResolvedValue(dashboardMock),
    };

    const userModelMock = {
      find: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue([
            {
              _id: 'user-1',
              name: 'Mohammed Sajad',
              email: 'sajad@example.com',
            },
          ]),
        }),
      }),
    };

    const backupLogModelMock = {
      findOne: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
      findOneAndUpdate: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue({}),
      }),
    };

    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = input.toString();
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'mock-access-token' }), {
          status: 200,
        });
      }
      if (url.includes('drive/v3/files?q=') && !init?.method) {
        return new Response(JSON.stringify({ files: [] }), { status: 200 });
      }
      if (url.includes('drive/v3/files?supportsAllDrives=true')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { name?: string };
        return new Response(
          JSON.stringify({
            id: body.name === '2026-11' ? 'month-folder-id' : 'user-folder-id',
          }),
          { status: 200 },
        );
      }
      if (url.includes('upload/drive/v3/files')) {
        const raw = Buffer.isBuffer(init?.body)
          ? init.body.toString('utf8')
          : String(init?.body ?? '');
        const isPdf = raw.includes('application/pdf');
        return new Response(
          JSON.stringify({
            id: isPdf ? 'pdf-file-id' : 'csv-file-id',
            webViewLink: isPdf ? 'https://drive.google.com/file/d/pdf-file-id/view' : '',
          }),
          { status: 200 },
        );
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    const service = new DriveBackupService(
      financeServiceMock as never,
      userModelMock as never,
      backupLogModelMock as never,
      fetchMock as unknown as typeof fetch,
    );

    const summary = await service.backupAllUsersForMonth('2026-11');
    expect(summary.totalUsers).toBe(1);
    expect(summary.succeeded).toBe(1);
    expect(summary.failed).toBe(0);
    expect(summary.results[0]).toMatchObject({
      userId: 'user-1',
      month: '2026-11',
      status: 'SUCCESS',
      userFolderId: 'user-folder-id',
      monthFolderId: 'month-folder-id',
      drivePdfFileId: 'pdf-file-id',
      driveCsvFileId: 'csv-file-id',
    });
    expect(backupLogModelMock.findOneAndUpdate).toHaveBeenCalledTimes(1);
  });

  it('skips users already backed up for that month when force is false', async () => {
    process.env.GOOGLE_DRIVE_WEBHOOK_URL = 'https://script.google.com/macros/s/test/exec';

    const backupLogModelMock = {
      findOne: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue({
          userFolderId: 'uf-1',
          monthFolderId: 'mf-1',
          drivePdfFileId: 'pdf-1',
          driveCsvFileId: 'csv-1',
          drivePdfLink: 'https://drive.google.com/file/d/pdf-1/view',
        }),
      }),
    };

    const service = new DriveBackupService(
      {} as never,
      {} as never,
      backupLogModelMock as never,
    );

    const res = await service.backupUserForMonth(
      { userId: 'u1', name: 'Sajad', email: 'sajad@example.com' },
      '2026-11',
      { force: false },
    );
    expect(res.status).toBe('SKIPPED');
    expect(res.drivePdfFileId).toBe('pdf-1');
  });

  it('extracts Google Drive folder IDs from URLs and rejects invalid values', () => {
    const service = new DriveBackupService(
      {} as never,
      {} as never,
      {} as never,
    );

    expect(
      service.extractDriveFolderId(
        'https://drive.google.com/drive/u/0/folders/1AbCdEfGhIjKlMnOpQr?usp=sharing',
      ),
    ).toBe('1AbCdEfGhIjKlMnOpQr');
    expect(
      service.extractDriveFolderId(
        'https://drive.google.com/open?id=1XyZ9876543210AbCd',
      ),
    ).toBe('1XyZ9876543210AbCd');
    expect(service.extractDriveFolderId('1OIqi7_zP7auHgQoGJP0YYMLIB_KTTKdf')).toBe(
      '1OIqi7_zP7auHgQoGJP0YYMLIB_KTTKdf',
    );
    expect(() => service.extractDriveFolderId('not a folder')).toThrow();
  });

  it('backs up a user via their personal Apps Script Webhook and Drive folder with zero server Drive env vars', async () => {
    delete process.env.GOOGLE_DRIVE_CLIENT_ID;
    delete process.env.GOOGLE_DRIVE_CLIENT_SECRET;
    delete process.env.GOOGLE_DRIVE_REFRESH_TOKEN;
    delete process.env.GOOGLE_DRIVE_WEBHOOK_URL;
    delete process.env.GOOGLE_DRIVE_CLIENT_EMAIL;
    delete process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON;

    const dashboardMock = {
      month: '2026-12',
      profile: {
        ownerName: 'Personal Vault',
        currency: 'INR',
        currencySymbol: '₹',
        currentSalary: 25000,
        currentBankBalance: 10,
        monthlySavingsTarget: 5000,
      },
      emis: [],
      bills: [],
      debts: [],
      homeAllowances: [],
      expenses: [],
      earnings: [],
      savingsGoals: [],
      summary: {
        currentSalary: 25000,
        currentBankBalance: 10,
        totalMonthlyEmi: 0,
        totalMonthlyBills: 0,
        totalHomeAllowance: 0,
        totalMonthExpenses: 0,
        totalMonthEarnings: 0,
        totalOutflow: 0,
        projectedMonthlySavings: 25000,
        savingsRatePercent: 100,
      },
    };

    const userConn = {
      userId: 'user-1',
      enabled: true,
      connectionMode: 'WEBHOOK',
      folderId: '1MyPersonalFolderId123',
      folderName: 'My Vault Backups',
      webhookUrl: 'https://script.google.com/macros/s/abc123/exec',
      webhookSecret: 'sec-1',
    };

    const backupLogModelMock = {
      find: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          limit: vi.fn().mockReturnValue({
            exec: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
      findOneAndUpdate: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue({}),
      }),
    };

    const driveConnModelMock = {
      findOne: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(userConn),
      }),
      find: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([userConn]),
      }),
    };

    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      expect(input.toString()).toBe(userConn.webhookUrl);
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<
        string,
        unknown
      >;
      expect(body.rootFolderId).toBe('1MyPersonalFolderId123');
      expect(body.directFolder).toBe(true);
      expect(body.secret).toBe('sec-1');
      return new Response(
        JSON.stringify({
          userFolderId: '1MyPersonalFolderId123',
          monthFolderId: 'month-sub-1',
          pdfFileId: 'pdf-user-1',
          csvFileId: 'csv-user-1',
          pdfLink: 'https://drive.google.com/file/d/pdf-user-1/view',
        }),
        { status: 200 },
      );
    });

    const service = new DriveBackupService(
      { getDashboard: vi.fn().mockResolvedValue(dashboardMock) } as never,
      {
        findById: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            _id: 'user-1',
            name: 'Sajad',
            email: 'sajad@example.com',
          }),
        }),
      } as never,
      backupLogModelMock as never,
      fetchMock as unknown as typeof fetch,
      driveConnModelMock as never,
    );

    const status = await service.getStatusForUser('user-1');
    expect(status.configured).toBe(true);
    expect(status.userConfigured).toBe(true);
    expect(status.serverConfigured).toBe(false);
    expect(status.folderUrl).toBe(
      'https://drive.google.com/drive/folders/1MyPersonalFolderId123',
    );

    const result = await service.backupSingleUserById('user-1', '2026-12');
    expect(result.status).toBe('SUCCESS');
    expect(result.drivePdfFileId).toBe('pdf-user-1');
  });
});
