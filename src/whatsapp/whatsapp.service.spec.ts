import { describe, expect, it, vi } from 'vitest';
import {
  WhatsAppService,
  normalizeWhatsAppDigits,
} from './whatsapp.service.js';

describe('WhatsAppService', () => {
  it('normalizes WhatsApp digits cleanly', () => {
    expect(normalizeWhatsAppDigits('+91 98765-43210')).toBe('919876543210');
    expect(normalizeWhatsAppDigits('  (555) 123-4567 ')).toBe('5551234567');
  });

  it('isolates session status per user and returns NOT_LINKED when user has not scanned QR', async () => {
    const sessionFindOne = vi.fn().mockImplementation((q: { userId: string }) => ({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(
          q.userId === 'user-a'
            ? {
                userId: 'user-a',
                status: 'CONNECTED',
                phoneNumber: '+919876543210',
                displayName: 'User A',
                lastError: '',
                connectedAt: new Date('2026-12-14T00:00:00Z'),
              }
            : null,
        ),
      }),
    }));

    const service = new WhatsAppService(
      { findOne: sessionFindOne } as never,
      { findOne: vi.fn().mockReturnValue({ lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(null) }) }) } as never,
    );

    const statusB = await service.getStatus('user-b');
    expect(statusB.status).toBe('DISCONNECTED');

    const invalid = await service.sendTextMessage('user-b', '123', 'Hello');
    expect(invalid.sent).toBe(false);
    expect(invalid.status).toBe('INVALID_NUMBER');

    const notLinked = await service.sendTextMessage(
      'user-b',
      '+919876543210',
      'Receipt',
    );
    expect(notLinked.sent).toBe(false);
    expect(notLinked.status).toBe('NOT_LINKED');
  });

  it('disconnect clears auth items and resets session for that user only', async () => {
    const authDeleteMany = vi
      .fn()
      .mockReturnValue({ exec: vi.fn().mockResolvedValue({ deletedCount: 4 }) });
    const sessionFindOneAndUpdate = vi
      .fn()
      .mockReturnValue({ exec: vi.fn().mockResolvedValue({}) });

    const service = new WhatsAppService(
      { findOneAndUpdate: sessionFindOneAndUpdate } as never,
      { deleteMany: authDeleteMany } as never,
    );

    const res = await service.disconnect('user-a');
    expect(res.status).toBe('DISCONNECTED');
    expect(res.phoneNumber).toBe('');
    expect(authDeleteMany).toHaveBeenCalledWith({ userId: 'user-a' });
  });
});
