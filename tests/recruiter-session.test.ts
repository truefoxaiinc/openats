import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { db } from '@/lib/db';
import { issueRecruiterSession, validateRecruiterSession, revokeRecruiterSession } from '@/server/recruiter-session';
import { hasDb } from './setup';
import { createOrg } from './fixtures';

describe.skipIf(!hasDb)('recruiter session lifecycle', () => {
  it('issues independent hashed references and rejects legacy, cross-tenant and revoked sessions', async () => {
    const a = await createOrg(), b = await createOrg();
    const first = (await issueRecruiterSession(a.admin.id, a.org.id))!;
    const second = (await issueRecruiterSession(a.admin.id, a.org.id))!;
    expect(first.reference).not.toBe(second.reference);
    const tokenHash = createHash('sha256').update(first.reference).digest('hex');
    expect(await db.recruiterSession.findUnique({ where: { tokenHash } })).toMatchObject({ userId: a.admin.id });
    expect(await validateRecruiterSession(a.admin.id, a.org.id, undefined)).toBeNull();
    expect(await validateRecruiterSession(a.admin.id, b.org.id, first.reference)).toBeNull();
    expect(await validateRecruiterSession(b.admin.id, b.org.id, first.reference)).toBeNull();
    expect(await validateRecruiterSession(a.admin.id, a.org.id, first.reference)).toMatchObject({ id: a.admin.id });
    await revokeRecruiterSession(b.admin.id, first.reference);
    expect(await validateRecruiterSession(a.admin.id, a.org.id, first.reference)).not.toBeNull();
    await revokeRecruiterSession(a.admin.id, first.reference);
    expect(await validateRecruiterSession(a.admin.id, a.org.id, first.reference)).toBeNull();
    expect(await validateRecruiterSession(a.admin.id, a.org.id, second.reference)).not.toBeNull();
    await db.user.update({ where: { id: a.admin.id }, data: { deactivatedAt: new Date() } });
    expect(await validateRecruiterSession(a.admin.id, a.org.id, second.reference)).toBeNull();
    expect(await issueRecruiterSession(a.admin.id, a.org.id)).toBeNull();
  });
  it('rejects expired sessions and refreshes role from database', async () => {
    const { admin, org } = await createOrg();
    const issued = (await issueRecruiterSession(admin.id, org.id))!;
    await db.user.update({ where: { id: admin.id }, data: { accessRole: 'INTERVIEWER' } });
    expect(await validateRecruiterSession(admin.id, org.id, issued.reference)).toMatchObject({ accessRole: 'INTERVIEWER' });
    await db.recruiterSession.updateMany({ where: { userId: admin.id }, data: { createdAt: new Date(0), expiresAt: new Date(1000) } });
    expect(await validateRecruiterSession(admin.id, org.id, issued.reference)).toBeNull();
  });
});
