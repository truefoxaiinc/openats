import { randomBytes, createHash } from 'node:crypto';
import { db } from '@/lib/db';
import { sessionOrgSelect, toSessionUser, validateRecruiterIdentity } from '@/server/session-user';

// Match Auth.js's existing default maximum age; idle policy is a separate phase.
export const RECRUITER_SESSION_MAX_AGE = 30 * 24 * 60 * 60;
const validReference = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export async function issueRecruiterSession(id: string | undefined, orgId: string | undefined) {
  const current = await validateRecruiterIdentity(id, orgId);
  if (!current) return null;
  const reference = randomBytes(32).toString('base64url');
  await db.recruiterSession.create({ data: {
    userId: current.id, tokenHash: hash(reference),
    expiresAt: new Date(Date.now() + RECRUITER_SESSION_MAX_AGE * 1000),
  } });
  return { current, reference };
}

export async function validateRecruiterSession(id: string | undefined, orgId: string | undefined, reference: unknown) {
  if (!id || !orgId || !validReference(reference)) return null;
  const row = await db.recruiterSession.findFirst({
    where: { userId: id, tokenHash: hash(reference), revokedAt: null,
      expiresAt: { gt: new Date() }, user: { orgId, deactivatedAt: null } },
    include: { user: { include: { org: { select: sessionOrgSelect } } } },
  });
  return row ? toSessionUser(row.user) : null;
}

export async function revokeRecruiterSession(id: string | undefined, reference: unknown) {
  if (!id || !validReference(reference)) return;
  await db.recruiterSession.updateMany({
    where: { userId: id, tokenHash: hash(reference), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
