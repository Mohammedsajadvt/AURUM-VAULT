import { ConflictException, UnauthorizedException } from '@nestjs/common';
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
});
