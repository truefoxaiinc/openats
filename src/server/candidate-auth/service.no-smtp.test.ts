import { afterEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';

vi.mock('@/lib/db', () => ({
  db: {
    candidateAccount: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    candidateEmailVerificationToken: { updateMany: vi.fn(), create: vi.fn() },
  },
}));
vi.mock('./email', () => ({ sendCandidateEmail: vi.fn().mockResolvedValue(undefined) }));
vi.mock('./session', () => ({ createCandidateSession: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/server/request-origin', () => ({
  requestOrigin: vi.fn().mockResolvedValue({ origin: 'https://openats.example' }),
}));

import { db } from '@/lib/db';
import { sendCandidateEmail } from './email';
import { createCandidateSession } from './session';
import { loginCandidate, registerCandidate } from './service';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('optional candidate email verification', () => {
  it.each(['development', 'production'])('registers without SMTP or verification in %s', async (env) => {
    vi.stubEnv('NODE_ENV', env);
    vi.stubEnv('SMTP_URL', '');
    const email = 'candidate@example.test';
    const password = 'correct horse battery staple';
    const passwordHash = await bcrypt.hash(password, 12);
    vi.mocked(db.candidateAccount.findUnique).mockResolvedValueOnce(null).mockResolvedValueOnce({id:'candidate-id',passwordHash,emailVerifiedAt:null} as never);
    vi.mocked(db.candidateAccount.create).mockResolvedValue({id:'candidate-id'} as never);
    expect(await registerCandidate({name:'Test Candidate',email,password,termsAccepted:true,privacyPolicyAccepted:true})).toEqual({ok:true,autoVerified:false});
    expect(vi.mocked(db.candidateAccount.create).mock.calls[0][0].data.emailVerifiedAt).toBeUndefined();
    expect(db.candidateEmailVerificationToken.create).not.toHaveBeenCalled();
    expect(sendCandidateEmail).not.toHaveBeenCalled();
    expect(await loginCandidate({email,password})).toEqual({ok:true});
    expect(db.candidateAccount.update).not.toHaveBeenCalled();
    expect(createCandidateSession).toHaveBeenCalledWith('candidate-id', false);
  });
  it('does not change existing accounts on duplicate signup', async () => {
    vi.mocked(db.candidateAccount.findUnique).mockResolvedValueOnce({id:'existing'} as never);
    expect(await registerCandidate({name:'Test Candidate',email:'candidate@example.test',password:'correct horse battery staple',termsAccepted:true,privacyPolicyAccepted:true})).toEqual({ok:true,autoVerified:false});
    expect(db.candidateAccount.update).not.toHaveBeenCalled();
    expect(db.candidateAccount.create).not.toHaveBeenCalled();
  });
});
