import { NextResponse } from 'next/server';
import { allowCandidateAuthAttempt } from '@/server/candidate-auth/rate-limit';
import { loginCandidate } from '@/server/candidate-auth/service';
import { sameOriginRequest } from '@/server/candidate-auth/validation';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const reply = (body: object, status = 200) => NextResponse.json(body, {
    status, headers: { 'Cache-Control': 'private, no-store' },
  });
  try {
    if (!(await sameOriginRequest(request))) return reply({ error: 'Invalid request origin.' }, 403);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
      typeof body.email !== 'string' || typeof body.password !== 'string' ||
      (body.rememberMe !== undefined && typeof body.rememberMe !== 'boolean')) {
      return reply({ error: 'Invalid sign-in request.' }, 400);
    }
    if (!(await allowCandidateAuthAttempt(request, 'login', body.email.trim().toLowerCase(), 8))) return reply({ error: 'Too many attempts. Try again later.' }, 429);
    const result = await loginCandidate({ email: body.email, password: body.password, rememberMe: body.rememberMe === true });
    if (!result.ok) return reply({ error: result.error }, 401);
    return reply({ ok: true });
  } catch (error) {
    // Log only the error class/code, never credentials, request body, or tokens.
    console.error('Candidate login failed', error instanceof Error ? error.name : 'UnknownError',
      typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' && /^P\d{4}$/.test(error.code) ? error.code : '');
    return reply({ error: 'Unable to sign in right now.' }, 500);
  }
}
