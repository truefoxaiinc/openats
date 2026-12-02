# Resume Studio phase 1

Drafts and immutable saved revisions are separate from uploaded CandidateResume files and CandidateProfile. Candidate account deletion cascades to drafts and versions; deleting a draft removes only its own versions. Saving appends a version in a transaction using the current revision as a concurrency guard. Loading an older version and saving appends a new revision rather than overwriting history.

The editor lists up to 100 recent drafts and 100 recent revisions. Saving is explicit; unsaved edits are not persisted. AI optimization, export, application attachment, pagination, and storage quotas are follow-up work. No external AI call is made by these endpoints.

An additive migration is included but must be reviewed and applied in an approved release. Validate Prisma, typecheck, run tests and exercise two candidate accounts and concurrent saves in staging before deployment. Existing Docker startup applies migrations automatically, so do not rebuild production before approval.
