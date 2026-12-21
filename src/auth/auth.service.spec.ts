import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service.js';
import {
  DEFAULT_JWT_SECRET,
  MIN_JWT_EXPIRES_SECONDS,
  resolveJwtExpiresInSeconds,
  resolveJwtSecret,
} from './jwt-config.util.js';

const resendSendMock = vi
  .fn()
  .mockResolvedValue({ data: { id: 'email-1' }, error: null });

vi.mock('resend', () => ({
  Resend: class MockResend {
    emails = {
      send: resendSendMock,
    };
  },
}));

function expectedOtpHmac(
  email: string,
  otp: string,
  purpose: 'reset-password' | 'verify-email',
  secret = 'dev-aurum-vault-otp-secret-change-me',
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${email.trim().toLowerCase()}:${purpose}:${otp.trim()}`)
    .digest('hex');
}

describe('AuthService', () => {
  afterEach(() => {
    delete process.env.RESEND_API_KEY;
    delete process.env.OTP_SECRET;
    resendSendMock.mockClear();
  });

  it('creates a new user on signup and returns a JWT token', async () => {
    const createMock = vi.fn().mockResolvedValue({
      _id: 'uid-123',
      name: 'Mohammed',
      email: 'mohammed@example.com',
      isEmailVerified: false,
    });
    const service = new AuthService(
      {
        findOne: vi
          .fn()
          .mockReturnValue({ exec: vi.fn().mockResolvedValue(null) }),
        create: createMock,
      } as never,
      { sign: vi.fn().mockReturnValue('signed-jwt-token') } as never,
    );

    const res = await service.signUp({
      name: 'Mohammed',
      email: 'Mohammed@Example.com',
      password: 'secret123',
    });

    expect(res.accessToken).toBe('signed-jwt-token');
    expect(res.user).toEqual({
      id: 'uid-123',
      name: 'Mohammed',
      email: 'mohammed@example.com',
      isEmailVerified: false,
    });
    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it('rejects duplicate email signup', async () => {
    const service = new AuthService(
      {
        findOne: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({ _id: 'existing' }),
        }),
      } as never,
      { sign: vi.fn() } as never,
    );

    await expect(
      service.signUp({
        name: 'Test',
        email: 'dup@example.com',
        password: 'password123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('verifies password on signin and rejects wrong password', async () => {
    const passwordHash = await bcrypt.hash('correctpass', 4);
    const service = new AuthService(
      {
        findOne: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            _id: 'uid-1',
            name: 'User',
            email: 'user@example.com',
            isEmailVerified: true,
            passwordHash,
          }),
        }),
      } as never,
      { sign: vi.fn().mockReturnValue('jwt-abc') } as never,
    );

    const ok = await service.signIn({
      email: 'user@example.com',
      password: 'correctpass',
    });
    expect(ok.accessToken).toBe('jwt-abc');
    expect(ok.user.isEmailVerified).toBe(true);

    await expect(
      service.signIn({ email: 'user@example.com', password: 'wrong' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects unregistered emails and missing RESEND_API_KEY on forgotPassword', async () => {
    const findOneMock = vi
      .fn()
      .mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(null) })
      .mockReturnValueOnce({
        exec: vi.fn().mockResolvedValue({
          email: 'user@example.com',
          save: vi.fn(),
        }),
      });

    const service = new AuthService(
      { findOne: findOneMock } as never,
      { sign: vi.fn() } as never,
    );

    await expect(
      service.forgotPassword({ email: 'nobody@example.com' }, '127.0.0.1'),
    ).rejects.toBeInstanceOf(NotFoundException);

    await expect(
      service.forgotPassword({ email: 'user@example.com' }, '127.0.0.1'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('sends a random 6-digit OTP bound to normalized email on forgotPassword', async () => {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.OTP_SECRET = 'test-otp-secret';
    const saveMock = vi.fn().mockResolvedValue(undefined);
    const userDoc: {
      email: string;
      resetTokenHash: string | null;
      resetTokenExpiresAt: Date | null;
      resetTokenAttempts: number;
      save: () => Promise<void>;
    } = {
      email: 'user@example.com',
      resetTokenHash: null,
      resetTokenExpiresAt: null,
      resetTokenAttempts: 2,
      save: saveMock,
    };

    const findOneMock = vi.fn().mockReturnValue({
      exec: vi.fn().mockResolvedValue(userDoc),
    });

    const service = new AuthService(
      { findOne: findOneMock } as never,
      { sign: vi.fn() } as never,
    );

    const res1 = await service.forgotPassword(
      { email: 'User@Example.com' },
      '127.0.0.1',
    );
    const hash1 = userDoc.resetTokenHash;
    const subject1 = resendSendMock.mock.calls[0]?.[0]?.subject as string;
    const otp1 = subject1.replace('Aurum Vault Reset Code: ', '');

    const res2 = await service.forgotPassword(
      { email: 'user@example.com' },
      '127.0.0.1',
    );
    const hash2 = userDoc.resetTokenHash;
    const subject2 = resendSendMock.mock.calls[1]?.[0]?.subject as string;
    const otp2 = subject2.replace('Aurum Vault Reset Code: ', '');

    expect(res1.registered).toBe(true);
    expect(res1.email).toBe('user@example.com');
    expect(res2.registered).toBe(true);
    expect(saveMock).toHaveBeenCalledTimes(2);
    expect(otp1).toMatch(/^\d{6}$/);
    expect(otp2).toMatch(/^\d{6}$/);
    expect(otp2).not.toBe(otp1);
    expect(hash1).toBe(
      expectedOtpHmac('user@example.com', otp1, 'reset-password', 'test-otp-secret'),
    );
    expect(hash2).not.toBe(hash1);
    expect(userDoc.resetTokenAttempts).toBe(0);
    expect(userDoc.resetTokenExpiresAt).toBeInstanceOf(Date);
  });

  it('verifies email-bound 6-digit OTP, resets password once, and invalidates OTP', async () => {
    process.env.OTP_SECRET = 'test-otp-secret';
    const rawOtp = '042819';
    const expectedHash = expectedOtpHmac(
      'user@example.com',
      rawOtp,
      'reset-password',
      'test-otp-secret',
    );

    const saveMock = vi.fn().mockResolvedValue(undefined);
    const userDoc = {
      email: 'user@example.com',
      passwordHash: 'old',
      isEmailVerified: false,
      emailVerifiedAt: null as Date | null,
      resetTokenHash: expectedHash as string | null,
      resetTokenExpiresAt: new Date(Date.now() + 60_000) as Date | null,
      resetTokenAttempts: 0,
      save: saveMock,
    };

    const findOneMock = vi
      .fn()
      .mockImplementation((query: { email?: string }) => ({
        exec: vi
          .fn()
          .mockResolvedValue(query.email === userDoc.email ? userDoc : null),
      }));

    const service = new AuthService(
      { findOne: findOneMock } as never,
      { sign: vi.fn() } as never,
    );

    // Wrong email cannot validate the same OTP
    await expect(
      service.verifyResetToken({
        email: 'attacker@example.com',
        token: rawOtp,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    // Normalized email succeeds
    await expect(
      service.verifyResetToken({
        email: 'USER@Example.com',
        token: rawOtp,
      }),
    ).resolves.toEqual({
      valid: true,
    });

    await service.resetPassword({
      email: 'user@example.com',
      token: rawOtp,
      password: 'newSecret123',
    });
    expect(userDoc.resetTokenHash).toBeNull();
    expect(userDoc.resetTokenExpiresAt).toBeNull();
    expect(userDoc.resetTokenAttempts).toBe(0);
    expect(userDoc.isEmailVerified).toBe(true);
    expect(userDoc.emailVerifiedAt).toBeInstanceOf(Date);
    expect(await bcrypt.compare('newSecret123', userDoc.passwordHash)).toBe(true);

    // Single-use: second attempt fails
    await expect(
      service.verifyResetToken({ email: 'user@example.com', token: rawOtp }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('sends and verifies 6-digit email verification OTP and enforces failed attempt cap', async () => {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.OTP_SECRET = 'verify-secret';
    const saveMock = vi.fn().mockResolvedValue(undefined);
    const userDoc = {
      email: 'verify@example.com',
      isEmailVerified: false,
      emailVerifiedAt: null as Date | null,
      emailOtpHash: null as string | null,
      emailOtpExpiresAt: null as Date | null,
      emailOtpAttempts: 0,
      save: saveMock,
    };

    const findOneMock = vi
      .fn()
      .mockImplementation((query: { email?: string }) => ({
        exec: vi
          .fn()
          .mockResolvedValue(query.email === userDoc.email ? userDoc : null),
      }));

    const service = new AuthService(
      { findOne: findOneMock } as never,
      { sign: vi.fn() } as never,
    );

    const sent = await service.sendVerificationOtp(
      { email: 'Verify@Example.com' },
      '127.0.0.1',
    );
    expect(sent.sent).toBe(true);
    const subject = resendSendMock.mock.calls[0]?.[0]?.subject as string;
    const otp = subject.replace('Aurum Vault Verification Code: ', '');
    expect(otp).toMatch(/^\d{6}$/);

    // Verify succeeds with matching email + 6-digit OTP
    const verified = await service.verifyEmailOtp(
      { email: 'verify@example.com', otp },
      '127.0.0.1',
    );
    expect(verified.verified).toBe(true);
    expect(userDoc.isEmailVerified).toBe(true);
    expect(userDoc.emailOtpHash).toBeNull();

    // Subsequent send returns alreadyVerified
    const already = await service.sendVerificationOtp(
      { email: 'verify@example.com' },
      '127.0.0.1',
    );
    expect(already.alreadyVerified).toBe(true);

    // Attempt cap check on unverified account
    userDoc.isEmailVerified = false;
    await service.sendVerificationOtp(
      { email: 'verify@example.com' },
      '127.0.0.2',
    );
    const subject2 = resendSendMock.mock.calls[1]?.[0]?.subject as string;
    const otp2 = subject2.replace('Aurum Vault Verification Code: ', '');
    const wrongOtp = otp2 === '000000' ? '999999' : '000000';

    for (let i = 0; i < 4; i++) {
      await expect(
        service.verifyEmailOtp(
          { email: 'verify@example.com', otp: wrongOtp },
          '127.0.0.2',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    await expect(
      service.verifyEmailOtp(
        { email: 'verify@example.com', otp: wrongOtp },
        '127.0.0.2',
      ),
    ).rejects.toMatchObject({ status: 429 });
    expect(userDoc.emailOtpHash).toBeNull();
  });

  it('rate-limits repeated forgot-password attempts', async () => {
    const service = new AuthService(
      {
        findOne: vi
          .fn()
          .mockReturnValue({ exec: vi.fn().mockResolvedValue(null) }),
      } as never,
      { sign: vi.fn() } as never,
    );

    for (let i = 0; i < 5; i++) {
      await expect(
        service.forgotPassword({ email: 'spam@example.com' }, '10.0.0.1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    }

    await expect(
      service.forgotPassword({ email: 'spam@example.com' }, '10.0.0.1'),
    ).rejects.toMatchObject({ status: 429 });
    await expect(
      service.forgotPassword({ email: 'spam@example.com' }, '10.0.0.1'),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('enforces at least 7-day JWT session lifetime and includes expiresAt in auth response', async () => {
    const mockConfig = (values: Record<string, string | undefined>) =>
      ({
        get: (key: string) => values[key],
      }) as never;

    expect(resolveJwtSecret(mockConfig({}))).toBe(DEFAULT_JWT_SECRET);
    expect(resolveJwtSecret(mockConfig({ JWT_SECRET: '  my-secret  ' }))).toBe(
      'my-secret',
    );
    expect(resolveJwtExpiresInSeconds(mockConfig({}))).toBe(
      MIN_JWT_EXPIRES_SECONDS,
    );
    expect(resolveJwtExpiresInSeconds(mockConfig({ JWT_EXPIRES_IN: '1d' }))).toBe(
      MIN_JWT_EXPIRES_SECONDS,
    );
    expect(
      resolveJwtExpiresInSeconds(mockConfig({ JWT_EXPIRES_IN: '12h' })),
    ).toBe(MIN_JWT_EXPIRES_SECONDS);
    expect(
      resolveJwtExpiresInSeconds(mockConfig({ JWT_EXPIRES_IN: '14d' })),
    ).toBe(14 * 24 * 60 * 60);

    const jwtService = new JwtService({
      secret: 'test-secret',
      signOptions: {
        expiresIn: resolveJwtExpiresInSeconds(mockConfig({})),
      },
    });
    const passwordHash = await bcrypt.hash('secret123', 4);
    const service = new AuthService(
      {
        findOne: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            _id: 'uid-7d',
            name: 'Seven Day User',
            email: '7d@example.com',
            isEmailVerified: true,
            passwordHash,
          }),
        }),
      } as never,
      jwtService,
    );

    const res = await service.signIn({
      email: '7d@example.com',
      password: 'secret123',
    });

    const decoded = jwtService.decode<{ exp: number; iat: number }>(
      res.accessToken,
    );
    expect(decoded.exp - decoded.iat).toBeGreaterThanOrEqual(
      MIN_JWT_EXPIRES_SECONDS,
    );
    expect(res.expiresInSeconds).toBeGreaterThanOrEqual(
      MIN_JWT_EXPIRES_SECONDS,
    );
    expect(new Date(res.expiresAt).getTime()).toBe(decoded.exp * 1000);
  });
});
