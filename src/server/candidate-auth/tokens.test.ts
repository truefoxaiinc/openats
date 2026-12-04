import { describe, expect, it } from 'vitest';
import { createOpaqueToken, hashOpaqueToken, sessionExpiry, tokenExpiry } from './tokens';

describe('candidate authentication tokens', () => {
  it('creates URL-safe opaque tokens with independent values', () => {
    const first = createOpaqueToken();
    const second = createOpaqueToken();
    expect(first).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(first).not.toBe(second);
  });

  it('stores a deterministic SHA-256 digest rather than the raw token', () => {
    const token = createOpaqueToken();
    const digest = hashOpaqueToken(token);
    expect(digest).toMatch(/^[a-f0-9]{64}$/);
    expect(digest).toBe(hashOpaqueToken(token));
    expect(digest).not.toBe(token);
  });

  it('uses the configured expiry and a safe default', () => {
    const original = process.env.CANDIDATE_EMAIL_VERIFICATION_TTL_MINUTES;
    process.env.CANDIDATE_EMAIL_VERIFICATION_TTL_MINUTES = '45';
    const before = Date.now();
    const expiry = tokenExpiry('CANDIDATE_EMAIL_VERIFICATION_TTL_MINUTES', 30);
    expect(expiry.getTime()).toBeGreaterThanOrEqual(before + 45 * 60_000);
    if (original === undefined) delete process.env.CANDIDATE_EMAIL_VERIFICATION_TTL_MINUTES;
    else process.env.CANDIDATE_EMAIL_VERIFICATION_TTL_MINUTES = original;
  });

  it('defaults candidate sessions to seven days or 30 with remember me', () => {
    const now = new Date(0);
    expect(sessionExpiry(false, now).getTime()).toBe(7 * 86_400_000);
    expect(sessionExpiry(true, now).getTime()).toBe(30 * 86_400_000);
  });
});
