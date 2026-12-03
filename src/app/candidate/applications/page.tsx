import { CandidateWithdrawButton } from '@/components/candidate-withdraw-button';
import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '@/lib/db';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
import { candidateStatus } from '@/server/portal';
import { CandidateWorkspaceShell } from '@/components/candidate-workspace-shell';
import { CandidateClaimButton } from '@/components/candidate-claim-button';
import { Badge } from '@/components/ui/primitives';

export const metadata: Metadata = { title: 'My applications | OpenATS', robots: { index: false, follow: false }, referrer: 'no-referrer' };

const opportunitySelect = {
  id: true, orgId: true, status: true, createdAt: true, stageChangedAt: true, archivedAt: true,
  stageTransitions: { orderBy: { occurredAt: 'desc' as const }, take: 20, select: { occurredAt: true, toStage: { select: { orgId: true, type: true } } } },
  org: { select: { name: true } },
  posting: { select: { title: true, clientCompany: { select: { name: true } } } },
  stage: { select: { type: true } },
  archiveReason: { select: { countsAsRejection: true } },
} as const;

export default async function ApplicationsPage() {
  const account = await requireCandidateAccount();
  const [direct, linked] = await Promise.all([
    db.candidateApplication.findMany({
      where: { candidateAccountId: account.id, opportunity: { confidential: false, contact: { isAnonymized: false } } },
      select: { id: true, createdAt: true, withdrawnAt: true, opportunity: { select: opportunitySelect }, resume: { select: { candidateAccountId: true, originalFilename: true } } },
    }),
    db.opportunity.findMany({
      where: { confidential: false, candidateApplication: { is: null }, contact: { isAnonymized: false, id: { in: (await db.candidateContactLink.findMany({ where: { candidateAccountId: account.id }, select: { contactId: true } })).map(link => link.contactId) } } },
      select: opportunitySelect,
    }),
  ]);
  const rows = [...direct.map(a => ({ applicationId: a.id, opp: a.opportunity, appliedAt: a.createdAt, withdrawn: !!a.withdrawnAt, withdrawnAt: a.withdrawnAt, resume: a.resume?.candidateAccountId === account.id ? a.resume.originalFilename : null })), ...linked.map(opp => ({ applicationId: null, opp, appliedAt: opp.createdAt, withdrawn: false, withdrawnAt: null, resume: null }))].map(a => ({ ...a, status: a.withdrawn ? 'Withdrawn' : candidateStatus(a.opp.status, a.opp.stage.type, a.opp.archiveReason?.countsAsRejection ?? null) })).sort((a,b) => b.appliedAt.getTime() - a.appliedAt.getTime());
  const closed = ['Hired', 'Not selected', 'Closed', 'Withdrawn'];
  const date = (value: Date) => value.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  return <CandidateWorkspaceShell><div className="mx-auto max-w-6xl">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs text-ink-3">Career workspace / Recruitment</p><h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">My applications</h1><p className="mt-2 text-sm text-ink-2">Track your applications and their current recruitment status.</p></div><Link href="/candidate/jobs" className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white">Find jobs</Link></header>
    <section aria-label="Application overview" className="mt-6 grid gap-3 sm:grid-cols-3">{[{label:'Total applications',count:rows.length},{label:'In progress',count:rows.filter(a=>!closed.includes(a.status)).length},{label:'Completed or closed',count:rows.filter(a=>closed.includes(a.status)).length}].map(item=><div key={item.label} className="rounded-card border border-line bg-surface p-5"><p className="text-sm text-ink-2">{item.label}</p><p className="mt-2 text-2xl font-semibold tabular-nums text-ink">{item.count}</p></div>)}</section>
    <section className="mt-6 overflow-hidden rounded-card border border-line bg-surface"><div className="border-b border-line p-5"><h2 className="font-semibold text-ink">Application history</h2><p className="mt-1 text-xs text-ink-3">Current status from the recruitment pipeline.</p></div>
    {rows.length ? <div className="divide-y divide-line">{rows.map(({opp,appliedAt,status,resume,withdrawn,withdrawnAt,applicationId})=><article key={opp.id} className="grid gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto]"><div className="min-w-0"><h3 className="font-medium text-ink">{opp.posting?.title ?? 'General application'}</h3><p className="mt-1 text-sm text-ink-2">{opp.posting?.clientCompany?.name ?? opp.org.name}</p><p className="mt-3 text-xs text-ink-3">Applied {date(appliedAt)}{!withdrawn && <> · Stage updated {date(opp.stageChangedAt)}</>}</p><details className="mt-3 text-sm text-ink-2"><summary className="cursor-pointer">Application timeline</summary><ul className="mt-2 space-y-1">{withdrawnAt && <li>Withdrawn · {date(withdrawnAt)}</li>}{!withdrawn && opp.archivedAt && <li>{status} · {date(opp.archivedAt)}</li>}{opp.stageTransitions.filter(t=>t.toStage.orgId===opp.orgId && t.occurredAt>=appliedAt && (!withdrawnAt || t.occurredAt<=withdrawnAt) && t.toStage.type!=='HIRED').map((t,i)=><li key={i}>{candidateStatus('ACTIVE',t.toStage.type,null)} · {date(t.occurredAt)}</li>)}<li>Application received · {date(appliedAt)}</li></ul></details>{resume && <p className="mt-2 break-all text-xs text-ink-2">Submitted resume: {resume}</p>}</div><div><Badge tone={status==='Hired'?'positive':status==='Not selected'?'critical':status==='Interviewing'?'info':'neutral'}>{status}</Badge>{applicationId && !withdrawn && opp.status==='ACTIVE' && <CandidateWithdrawButton id={applicationId}/>}</div></article>)}</div>:<div className="p-8"><h3 className="font-medium text-ink">No applications yet</h3><p className="mt-2 text-sm text-ink-2">Apply to a published job or connect previous applications.</p><Link href="/candidate/jobs" className="mt-4 inline-block text-sm font-medium underline">Explore jobs</Link></div>}</section>
    <div className="mt-5"><CandidateClaimButton /></div>
  </div></CandidateWorkspaceShell>;
}
