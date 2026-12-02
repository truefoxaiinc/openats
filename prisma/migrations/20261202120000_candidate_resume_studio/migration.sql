CREATE TABLE "CandidateResumeDraft" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "candidateAccountId" TEXT NOT NULL REFERENCES "CandidateAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "revision" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "CandidateResumeDraft_candidateAccountId_updatedAt_idx" ON "CandidateResumeDraft"("candidateAccountId","updatedAt");
CREATE TABLE "CandidateResumeDraftVersion" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "draftId" TEXT NOT NULL REFERENCES "CandidateResumeDraft"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "revision" INTEGER NOT NULL,
 "title" TEXT NOT NULL,
 "template" TEXT NOT NULL,
 "sections" JSONB NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "CandidateResumeDraftVersion_draftId_revision_key" ON "CandidateResumeDraftVersion"("draftId","revision");
