import { createHash, randomBytes } from 'node:crypto';
import { sessionLifetime } from '@/server/session-policy';

export function createOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function hashOpaqueToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function tokenExpiry(envName: string, fallbackMinutes: number): Date {
  const configured = Number(process.env[envName]);
  const minutes = Number.isFinite(configured) && configured > 0 ? Math.min(configured, 24 * 60) : fallbackMinutes;
  return new Date(Date.now() + minutes * 60_000);
}

export function sessionExpiry(remember = false, now = new Date()): Date {
  return sessionLifetime('candidate', remember, now);
}
