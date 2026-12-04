import { cookies } from 'next/headers';
import { db } from '@/lib/db';
import { requestOrigin } from '@/server/request-origin';
import { createOpaqueToken, hashOpaqueToken, sessionExpiry } from './tokens';

import { sessionPolicy } from '@/server/session-policy';

export const CANDIDATE_SESSION_COOKIE = 'openats.candidate-session';

export async function createCandidateSession(candidateAccountId: string, remember = false): Promise<void> {
  const token = createOpaqueToken();
  const now = new Date();
  const expiresAt = sessionExpiry(remember, now);
  const jar = await cookies();
  const previous = jar.get(CANDIDATE_SESSION_COOKIE)?.value;
  await db.$transaction(async tx => {
    if (previous) await tx.candidateSession.updateMany({where:{tokenHash:hashOpaqueToken(previous),revokedAt:null},data:{revokedAt:new Date()}});
    await tx.candidateSession.create({data:{candidateAccountId,tokenHash:hashOpaqueToken(token),createdAt:now,lastSeenAt:now,expiresAt}});
  });
  const { https } = await requestOrigin();
  jar.set(CANDIDATE_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || https,
    sameSite: 'lax',
    path: '/',
    ...(remember === true ? { expires: expiresAt } : {}),
  });
}

export async function getCandidateSession() {
  const token = (await cookies()).get(CANDIDATE_SESSION_COOKIE)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const now = new Date();
  const policy = sessionPolicy('candidate');
  const where = { tokenHash: hashOpaqueToken(token), revokedAt: null,
    expiresAt: { gt: now }, lastSeenAt: { gt: new Date(now.getTime() - policy.idle) } };
  const find = () => db.candidateSession.findFirst({
    where, select: { id: true, lastSeenAt: true, candidateAccount: {
      select: { id: true, email: true, name: true, emailVerifiedAt: true, createdAt: true },
    } },
  });
  let row = await find();
  if (!row) return null;
  if (now.getTime() - row.lastSeenAt.getTime() >= policy.touchInterval) {
    const updated = await db.candidateSession.updateMany({
      where: { ...where, id: row.id, lastSeenAt: { ...where.lastSeenAt, lte: new Date(now.getTime() - policy.touchInterval) } },
      data: { lastSeenAt: now },
    });
    if (!updated.count) row = await find();
  }
  return row ? { id: row.id, candidateAccount: row.candidateAccount } : null;
}

export async function revokeCandidateSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(CANDIDATE_SESSION_COOKIE)?.value;
  if (token) {
    await db.candidateSession.updateMany({
      where: { tokenHash: hashOpaqueToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  jar.delete(CANDIDATE_SESSION_COOKIE);
}
