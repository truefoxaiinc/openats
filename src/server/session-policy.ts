// Session expiry is enforced by the database, independently of cookie lifetime.
const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

function duration(name: string, fallback: number, unit: number, max: number): number {
  const raw = process.env[name]?.trim();
  if (!raw || !/^\d+$/.test(raw)) return fallback * unit;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value > 0 && value <= max ? value * unit : fallback * unit;
}

export function sessionPolicy(kind: 'candidate' | 'recruiter') {
  const prefix = kind === 'candidate' ? 'CANDIDATE' : 'RECRUITER';
  const absolute = kind === 'candidate'
    ? duration('CANDIDATE_SESSION_ABSOLUTE_HOURS', 168, hour, 720)
    : duration('RECRUITER_SESSION_ABSOLUTE_HOURS', 12, hour, 720);
  const idle = duration(prefix + '_SESSION_IDLE_MINUTES', kind === 'candidate' ? 1440 : 30, minute, 43200);
  const remembered = Math.max(absolute, duration(prefix + '_SESSION_REMEMBER_DAYS', 30, day, 30));
  return { absolute, idle, remembered, touchInterval: Math.min(minute, Math.floor(idle / 4)) };
}

export function sessionLifetime(kind: 'candidate' | 'recruiter', remember: boolean, now = new Date()) {
  const policy = sessionPolicy(kind);
  return new Date(now.getTime() + (remember === true ? policy.remembered : policy.absolute));
}
