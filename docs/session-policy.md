# AUTH-02C — Session lifetime and Remember Me

| Account | Idle timeout | Normal absolute lifetime | Remembered absolute lifetime |
|---|---|---|---|
| Recruiter | 30 minutes | 12 hours | 30 days |
| Candidate | 24 hours | 7 days | 30 days |

Defaults are configurable using the six variables in .env.example. Invalid or out-of-range settings fall back to defaults. Remember Me does not extend the idle timeout. The existing expiresAt column remains authoritative and is never extended by activity. lastSeenAt is updated at most once per minute (or one quarter of a shorter configured idle timeout), with guarded updates that cannot revive revoked, idle or expired sessions. Activity means a successfully validated authenticated server request, including background requests.

Candidate password and Google sign-in use the same policy. The normal candidate cookie is a browser-session cookie; remembered sign-ins use a persistent cookie. Recruiter password and Google sign-in use the same database policy, including Google workspace continuation. Auth.js still manages its JWT envelope with the existing 30-day maximum cookie age; the database rejects expired sessions even if the browser retains this cookie. The recruiter cookie is not changed to a browser-session cookie in this phase.

Existing sessions keep their stored absolute expiration and are immediately subject to idle validation. They may require a fresh sign-in on rollout. The former CANDIDATE_SESSION_TTL_DAYS variable is superseded by the new settings. New absolute lifetimes are applied on issuance, not retroactively. No database schema changes are needed.

Google remember preferences do not authenticate a user: successful OAuth validation and the existing account resolution are still required. Recruiter intent is sealed and short-lived, then carried through the sealed workspace selection cookie. Candidate intent is carried alongside the existing state/PKCE/nonce cookies and cleared on callback.

Logout-all, session/device listings and MFA are separate phases. No production deployment or migration is included. CI and manual browser testing are required before release.
