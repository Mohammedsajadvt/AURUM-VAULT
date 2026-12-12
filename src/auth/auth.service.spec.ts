import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service.js';

const resendSendMock = vi.fn().mockResolvedValue({ data: { id: 'email-1' }, error: null });

vi.mock('resend', () => ({
  Resend: class MockResend {
    emails = {
      send: resendSendMock,
    };
  },
}));

describe('AuthService', () => {
  afterEach(() => {
    delete process.env.RESEND_API_KEY;
    resendSendMock.mockClear();
  });
  it('creates a new user on signup and returns a JWT token', async () => {
    const createMock = vi.fn().mockResolvedValue({
      _id: 'uid-123',
      name: 'Mohammed',
      email: 'mohammed@example.com',
    });
    const service = new AuthService(
      {
        findOne: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(null) }),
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

  it('sends a different random mixed alphanumeric code on each forgotPassword call for registered users', async () => {
    process.env.RESEND_API_KEY = 're_test_key';
    const saveMock = vi.fn().mockResolvedValue(undefined);
    const userDoc: {
      email: string;
      resetTokenHash: string | null;
      resetTokenExpiresAt: Date | null;
      save: () => Promise<void>;
    } = {
      email: 'user@example.com',
      resetTokenHash: null,
      resetTokenExpiresAt: null,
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
    const code1 = subject1.replace('Aurum Vault Reset Code: ', '');

    const res2 = await service.forgotPassword(
      { email: 'user@example.com' },
      '127.0.0.1',
    );
    const hash2 = userDoc.resetTokenHash;
    const subject2 = resendSendMock.mock.calls[1]?.[0]?.subject as string;
    const code2 = subject2.replace('Aurum Vault Reset Code: ', '');

    expect(res1.registered).toBe(true);
    expect(res1.email).toBe('user@example.com');
    expect(res2.registered).toBe(true);
    expect(saveMock).toHaveBeenCalledTimes(2);
    expect(code1).toMatch(/^[A-Z2-9]{8}$/);
    expect(code1).toMatch(/[A-Z]/);
    expect(code1).toMatch(/[2-9]/);
    expect(code2).toMatch(/^[A-Z2-9]{8}$/);
    expect(code2).not.toBe(code1);
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    expect(hash2).not.toBe(hash1);
    expect(userDoc.resetTokenExpiresAt).toBeInstanceOf(Date);
  });

  it('verifies alphanumeric code case-insensitively, resets password once, and invalidates code', async () => {
    const rawCode = 'K7M9P2X4';
    const expectedHash = crypto
      .createHash('sha256')
      .update(rawCode)
      .digest('hex');

    const saveMock = vi.fn().mockResolvedValue(undefined);
    const userDoc = {
      email: 'user@example.com',
      passwordHash: 'old',
      resetTokenHash: expectedHash as string | null,
      resetTokenExpiresAt: new Date(Date.now() + 60_000) as Date | null,
      save: saveMock,
    };

    const findOneMock = vi.fn().mockImplementation((query: { resetTokenHash: string }) => ({
      exec: vi
        .fn()
        .mockResolvedValue(
          userDoc.resetTokenHash === query.resetTokenHash ? userDoc : null,
        ),
    }));

    const service = new AuthService(
      { findOne: findOneMock } as never,
      { sign: vi.fn() } as never,
    );

    await expect(
      service.verifyResetToken({
        email: 'user@example.com',
        token: rawCode.toLowerCase(),
      }),
    ).resolves.toEqual({
      valid: true,
    });

    await service.resetPassword({
      email: 'user@example.com',
      token: rawCode.toLowerCase(),
      password: 'newSecret123',
    });
    expect(userDoc.resetTokenHash).toBeNull();
    expect(userDoc.resetTokenExpiresAt).toBeNull();
    expect(await bcrypt.compare('newSecret123', userDoc.passwordHash)).toBe(true);

    // Single-use: second attempt fails
    await expect(
      service.verifyResetToken({ token: rawCode }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rate-limits repeated forgot-password attempts', async () => {
    const service = new AuthService(
      { findOne: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(null) }) } as never,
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
});
