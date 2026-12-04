# AUTH-02A: recruiter session registry

This additive migration creates one empty table. It does not backfill, alter existing user or candidate rows, or change authentication behavior. The foreign key briefly locks the referenced User table during migration; schedule production deployment separately. No production migration is authorized by this PR.

Ownership is derived from User.orgId, avoiding a redundant tenant column. Future queries must validate the session owner and current organization and active status. The unique tokenHash is lowercase SHA-256 hex of a cryptographically random secret, never the raw secret or JWT. The database checks format and expiry ordering; hashing and entropy must be enforced by the issuing service. User deletion cascades to session rows. Composite owner/revocation/expiry and expiry-only indexes support revocation and cleanup.

AUTH-02B must integrate issuance, validation and sign-out revocation with Auth.js, including Google continuation. Existing JWT migration/cutover policy must be explicit. Idle timeout, remember-me, device metadata and cleanup jobs are not implemented here. CandidateSession remains unchanged.

Validate on a disposable PostgreSQL database using existing CI migration setup, Prisma generation, typecheck and integration tests. Do not drop the table after session enforcement is enabled without first disabling that enforcement through a reviewed rollback.
