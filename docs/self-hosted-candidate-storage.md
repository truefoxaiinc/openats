# Private candidate resumes on self-hosted Docker

Docker Compose uses the existing `uploads:/app/.data` named volume. Local production storage is explicitly enabled by Compose. No S3 service is required. Outside Compose, set `CANDIDATE_STORAGE_DRIVER=local`, `CANDIDATE_STORAGE_ALLOW_LOCAL_PRODUCTION=true`, and an absolute `CANDIDATE_STORAGE_LOCAL_ROOT` on a persistent private filesystem. Never expose this directory via a web server. Vercel still requires private HTTPS S3 storage.

Keep the same Compose project and volume when upgrading. Never run `docker compose down -v` to upgrade. Back up both PostgreSQL and the uploads volume, restrict host access and ensure sufficient free space. Existing files and storage keys are unchanged. Switching from S3 to local does not migrate objects.

After fixing storage or provider configuration, use Retry scan on the existing resume. Exhausted jobs receive one additional attempt per explicit retry, with a one-minute minimum interval after the previous attempt. Existing profile persistence remains unchanged. Verify upload, download, extraction and cross-account access in staging before deploying.
