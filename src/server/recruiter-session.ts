import { randomBytes, createHash } from 'node:crypto';
import { db } from '@/lib/db';
import { sessionOrgSelect, toSessionUser, validateRecruiterIdentity } from '@/server/session-user';

import { sessionPolicy, sessionLifetime } from '@/server/session-policy';

// JWT envelope maximum; database expiry remains authoritative.
export const RECRUITER_SESSION_MAX_AGE = 30 * 24 * 60 * 60;
const validReference = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export async function issueRecruiterSession(id: string | undefined, orgId: string | undefined, remember = false) {
  const current = await validateRecruiterIdentity(id, orgId);
  if (!current) return null;
  const reference = randomBytes(32).toString('base64url');
  const now = new Date();
  await db.recruiterSession.create({ data: {
    userId: current.id, tokenHash: hash(reference),
    createdAt: now, lastSeenAt: now, expiresAt: sessionLifetime('recruiter', remember, now),
  } });
  return { current, reference };
}

export async function validateRecruiterSession(id: string | undefined, orgId: string | undefined, reference: unknown) {
  if (!id || !orgId || !validReference(reference)) return null;
  const now = new Date();
  const policy = sessionPolicy('recruiter');
  const where = { userId: id, tokenHash: hash(reference), revokedAt: null,
    expiresAt: { gt: now }, lastSeenAt: { gt: new Date(now.getTime() - policy.idle) },
    user: { orgId, deactivatedAt: null } };
  const find = () => db.recruiterSession.findFirst({
    where, include: { user: { include: { org: { select: sessionOrgSelect } } } },
  });
  let row = await find();
  if (!row) return null;
  if (now.getTime() - row.lastSeenAt.getTime() >= policy.touchInterval) {
    const updated = await db.recruiterSession.updateMany({
      where: { ...where, id: row.id, lastSeenAt: { ...where.lastSeenAt, lte: new Date(now.getTime() - policy.touchInterval) } },
      data: { lastSeenAt: now },
    });
    if (!updated.count) row = await find();
  }
  return row ? toSessionUser(row.user) : null;
}

export async function revokeRecruiterSession(id: string | undefined, reference: unknown) {
  if (!id || !validReference(reference)) return;
  await db.recruiterSession.updateMany({
    where: { userId: id, tokenHash: hash(reference), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
