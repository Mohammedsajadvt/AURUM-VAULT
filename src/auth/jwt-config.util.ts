import type { ConfigService } from '@nestjs/config';

export const DEFAULT_JWT_SECRET = 'dev-aurum-vault-secret-change-me';
export const MIN_JWT_EXPIRES_SECONDS = 7 * 24 * 60 * 60; // 7 days
export const DEFAULT_JWT_EXPIRES_IN = '7d';

const DURATION_UNITS_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 60 * 60,
  d: 24 * 60 * 60,
  w: 7 * 24 * 60 * 60,
};

export function resolveJwtSecret(config: ConfigService): string {
  return config.get<string>('JWT_SECRET')?.trim() || DEFAULT_JWT_SECRET;
}

/**
 * Parses a duration string (e.g. '7d', '14d', '604800') into seconds, or null if invalid.
 */
export function parseDurationToSeconds(raw: string | number): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : null;
  }

  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;

  if (/^\d+$/.test(trimmed)) {
    const secs = Number(trimmed);
    return Number.isFinite(secs) && secs > 0 ? secs : null;
  }

  const match = trimmed.match(/^(\d+)\s*([smhdw])$/);
  if (!match) return null;

  const amount = Number(match[1]);
  const unitSeconds = DURATION_UNITS_SECONDS[match[2]];
  if (!Number.isFinite(amount) || amount <= 0 || !unitSeconds) {
    return null;
  }

  return amount * unitSeconds;
}

/**
 * Resolves JWT expiration in seconds from config, guaranteeing at least 7 days (604800s).
 */
export function resolveJwtExpiresInSeconds(config: ConfigService): number {
  const configured = config.get<string>('JWT_EXPIRES_IN')?.trim();
  if (!configured) {
    return MIN_JWT_EXPIRES_SECONDS;
  }

  const seconds = parseDurationToSeconds(configured);
  if (seconds === null || seconds < MIN_JWT_EXPIRES_SECONDS) {
    return MIN_JWT_EXPIRES_SECONDS;
  }

  return seconds;
}
