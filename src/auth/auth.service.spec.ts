import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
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

  it('stores SHA-256 hashed reset token on forgotPassword and hides missing emails', async () => {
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

    const findOneMock = vi
      .fn()
      .mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(userDoc) })
      .mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(null) });

    const service = new AuthService(
      { findOne: findOneMock } as never,
      { sign: vi.fn() } as never,
    );

    const okKnown = await service.forgotPassword(
      { email: 'user@example.com' },
      '127.0.0.1',
    );
    const okUnknown = await service.forgotPassword(
      { email: 'nobody@example.com' },
      '127.0.0.1',
    );

    expect(okKnown.message).toBe(okUnknown.message);
    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(userDoc.resetTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(userDoc.resetTokenExpiresAt).toBeInstanceOf(Date);
  });

  it('verifies token, resets password once, and invalidates token', async () => {
    const rawToken = 'a'.repeat(64);
    const expectedHash = crypto
      .createHash('sha256')
      .update(rawToken)
      .digest('hex');

    const saveMock = vi.fn().mockResolvedValue(undefined);
    const userDoc = {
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

    await expect(service.verifyResetToken({ token: rawToken })).resolves.toEqual({
      valid: true,
    });

    await service.resetPassword({ token: rawToken, password: 'newSecret123' });
    expect(userDoc.resetTokenHash).toBeNull();
    expect(userDoc.resetTokenExpiresAt).toBeNull();
    expect(await bcrypt.compare('newSecret123', userDoc.passwordHash)).toBe(true);

    // Single-use: second attempt fails
    await expect(
      service.verifyResetToken({ token: rawToken }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rate-limits repeated forgot-password attempts', async () => {
    const service = new AuthService(
      { findOne: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(null) }) } as never,
      { sign: vi.fn() } as never,
    );

    for (let i = 0; i < 5; i++) {
      await service.forgotPassword({ email: 'spam@example.com' }, '10.0.0.1');
    }

    await expect(
      service.forgotPassword({ email: 'spam@example.com' }, '10.0.0.1'),
    ).rejects.toBeInstanceOf(HttpException);
  });
});
