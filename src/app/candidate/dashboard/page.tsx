import { candidateJobMatch, compareCandidateMatches } from '@/lib/candidate-job-match';
import type { Metadata } from 'next';
import Link from 'next/link';
import { BriefcaseBusiness, FileText, UserRound, ArrowUpRight, MapPin } from 'lucide-react';
import { db } from '@/lib/db';
import { Badge } from '@/components/ui/primitives';
import { CandidateClaimButton } from '@/components/candidate-claim-button';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
import { CandidateWorkspaceShell } from '@/components/candidate-workspace-shell';

export const metadata: Metadata = { title: 'Candidate dashboard | OpenATS', robots: { index: false, follow: false }, referrer: 'no-referrer' };

function candidateStatus(status: string, stageType: string, rejected: boolean | null): string {
  if (status === 'HIRED') return 'Hired';
  if (status === 'ARCHIVED') return rejected ? 'Not selected' : 'Closed';
  if (stageType === 'LEAD' || stageType === 'APPLICANT') return 'Application received';
  if (stageType === 'SCREEN') return 'In review';
  if (stageType === 'ONSITE') return 'Interviewing';
  if (stageType === 'OFFER') return 'Offer stage';
  return 'In progress';
}

const statusTone: Record<string, 'positive' | 'critical' | 'neutral' | 'info' | 'caution'> = {
  Hired: 'positive', 'Not selected': 'critical', Closed: 'neutral',
  Interviewing: 'info', 'Offer stage': 'caution', 'In review': 'info',
};

export default async function CandidateDashboardPage() {
  const account = await requireCandidateAccount();
  const [candidateApplications, links, profile, resumes, publishedJobsCount, recentJobs] = await Promise.all([
    db.candidateApplication.findMany({
      where: { candidateAccountId: account.id, opportunity: { confidential: false, contact: { isAnonymized: false } } },
      orderBy: { createdAt: 'desc' },
      include: {
        opportunity: {
          include: {
            org: { select: { name: true } },
            posting: { select: { title: true, clientCompany: { select: { name: true } } } },
            stage: { select: { type: true } },
            archiveReason: { select: { countsAsRejection: true } },
          },
        },
      },
    }),
    db.candidateContactLink.findMany({
    where: { candidateAccountId: account.id, contact: { isAnonymized: false } },
    orderBy: { createdAt: 'desc' },
    include: {
      contact: {
        select: {
          name: true,
          opportunities: {
            where: { confidential: false, candidateApplication: { is: null } },
            orderBy: { createdAt: 'desc' },
            include: {
              org: { select: { name: true } },
              posting: { select: { title: true, clientCompany: { select: { name: true } } } },
              stage: { select: { type: true } },
              archiveReason: { select: { countsAsRejection: true } },
            },
          },
        },
      },
    },
    }),
    db.candidateProfile.findUnique({
      where: { candidateAccountId: account.id },
      select: { headline: true, summary: true, location: true, city: true, skills: { select: { id: true, name: true } }, experience: { select: { id: true } }, education: { select: { id: true } }, projects: { select: { id: true } } },
    }),
    db.candidateResume.findMany({
      where: { candidateAccountId: account.id, status: 'STORED' },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
      select: { id: true, originalFilename: true, isPrimary: true, parseJobs: { orderBy: { createdAt: 'desc' }, take: 1, select: { status: true, safeErrorMessage: true } } },
    }),
    db.posting.count({ where: { state: 'PUBLISHED', org: { slug: { not: { startsWith: 'sample-' } } } } }),
    db.posting.findMany({ where: { state: 'PUBLISHED', org: { slug: { not: { startsWith: 'sample-' } } } }, orderBy: { createdAt: 'desc' }, take: 100, select: { content: true, id: true, slug: true, title: true, location: true, workplaceType: true, commitment: true, org: { select: { name: true, slug: true } }, clientCompany: { select: { name: true } } } }),
  ]);
  const recommendations=recentJobs.map(job=>({...job,match:candidateJobMatch(profile?.skills.map(s=>s.name)??[],job)})).sort((a,b)=>compareCandidateMatches(a.match,b.match)).slice(0,5);
  const directOpportunityIds = new Set(candidateApplications.map((application) => application.opportunityId));
  const directHistory = candidateApplications.map((application) => ({
    id: application.id,
    title: application.opportunity.posting?.title ?? 'General application',
    company: application.opportunity.posting?.clientCompany?.name ?? application.opportunity.org.name,
    appliedAt: application.createdAt,
    status: application.withdrawnAt ? 'Withdrawn' : candidateStatus(application.opportunity.status, application.opportunity.stage.type, application.opportunity.archiveReason?.countsAsRejection ?? null),
  }));
  const historicalLinks = links.flatMap((link) => link.contact.opportunities
    .filter((opp) => !directOpportunityIds.has(opp.id))
    .map((opp) => ({
      id: opp.id,
      title: opp.posting?.title ?? 'General application',
      company: opp.posting?.clientCompany?.name ?? opp.org.name,
      appliedAt: opp.createdAt,
      status: candidateStatus(opp.status, opp.stage.type, opp.archiveReason?.countsAsRejection ?? null),
    })));
  const applications = [...directHistory, ...historicalLinks].sort((a, b) => b.appliedAt.getTime() - a.appliedAt.getTime());
  const profileSections = [Boolean(profile?.headline), Boolean(profile?.summary), Boolean(profile?.location || profile?.city), Boolean(profile?.skills.length), Boolean(profile?.experience.length), Boolean(profile?.education.length), Boolean(profile?.projects.length), resumes.length > 0];
  const profileCompletion = Math.round((profileSections.filter(Boolean).length / profileSections.length) * 100);
  const primaryResume = resumes[0];
  const resumeStatus = primaryResume?.parseJobs[0]?.status ?? (primaryResume ? 'STORED' : 'MISSING');

  return (
    <CandidateWorkspaceShell>
      <div className="w-full">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-xs font-medium text-ink-3">Career workspace / Overview</p><h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Hello, {account.name}</h1><p className="mt-1 text-sm text-ink-2">Manage your profile, explore opportunities and track applications.</p></div>
          <Link href="/candidate/jobs" className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white">Explore jobs <ArrowUpRight size={15}/></Link>
        </header>
        <section aria-label="Career overview" className="mt-6 grid gap-3 sm:grid-cols-3">
          {[{label:'Applications',value:applications.length,href:'/candidate/applications',Icon:BriefcaseBusiness},{label:'Available jobs',value:publishedJobsCount,href:'/candidate/jobs',Icon:BriefcaseBusiness},{label:'Saved resumes',value:resumes.length,href:'/candidate/resumes',Icon:FileText}].map(({label,value,href,Icon})=><Link key={label} href={href} className="rounded-card border border-line bg-surface p-4 hover:border-ink-3"><div className="flex items-center justify-between text-ink-2"><Icon size={17}/><ArrowUpRight size={14}/></div><p className="mt-3 text-2xl font-semibold tabular-nums text-ink">{value}</p><p className="mt-1 text-sm text-ink-2">{label}</p></Link>)}
        </section>
        <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <section className="min-w-0 rounded-card border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-semibold text-ink">Discover opportunities</h2><p className="mt-1 text-xs text-ink-3">Profile-based recommendations · latest 100 published jobs</p></div><Link href="/candidate/jobs?sort=matched" className="text-sm font-medium text-ink underline underline-offset-4">Skill matches</Link></div>
            <div className="mt-4 divide-y divide-line">{recommendations.length?recommendations.map(job=><Link key={job.id} href={'/candidate/jobs/'+encodeURIComponent(job.org.slug)+'/'+encodeURIComponent(job.slug)} className="flex items-start gap-3 py-4 hover:text-ink"><span className="flex size-10 shrink-0 items-center justify-center rounded-field bg-muted text-ink"><BriefcaseBusiness size={18}/></span><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold text-ink">{job.title}</h3><p className="mt-1 text-sm text-ink-2">{job.clientCompany?.name??job.org.name}</p><p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-3">{job.location&&<span className="inline-flex items-center gap-1"><MapPin size={12}/>{job.location}</span>}<span>{job.workplaceType.toLowerCase().replace(/_/g,' ')}</span><span>{job.commitment.toLowerCase().replace(/_/g,' ')}</span></p></div><ArrowUpRight size={16} className="shrink-0 text-ink-3"/></Link>):<p className="py-6 text-sm text-ink-2">No published jobs are available right now.</p>}</div>
            <Link href="/candidate/jobs" className="mt-3 inline-flex text-sm font-medium text-ink underline underline-offset-4">View all jobs</Link>
          </section>
          <aside className="space-y-4">
            <section className="rounded-card border border-line bg-surface p-5"><div className="flex items-center justify-between"><h2 className="text-base font-semibold text-ink">Profile completion</h2><UserRound size={17} className="text-ink-3"/></div><p className="mt-3 text-2xl font-semibold tabular-nums text-ink">{profileCompletion}%</p><div role="progressbar" aria-label="Profile completion" aria-valuenow={profileCompletion} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-ink" style={{width:profileCompletion+'%'}}/></div><p className="mt-3 text-xs leading-5 text-ink-2">Based on eight profile and resume sections. This is not an ATS score.</p><Link href="/candidate/profile" className="mt-4 inline-flex rounded-full border border-line px-4 py-2 text-sm font-medium text-ink">View profile</Link></section>
            <section className="rounded-card border border-line bg-surface p-5"><div className="flex items-center justify-between"><h2 className="text-base font-semibold text-ink">Resume workspace</h2><FileText size={17} className="text-ink-3"/></div><p className="mt-3 break-all text-sm font-medium text-ink">{primaryResume?.originalFilename??'No resume uploaded'}</p><p className="mt-2 text-xs leading-5 text-ink-2">{primaryResume?(primaryResume.parseJobs[0]?.safeErrorMessage??'Processing status: '+resumeStatus.toLowerCase().replace(/_/g,' ')):'Upload your resume to build your profile.'}</p><Link href="/candidate/resumes" className="mt-4 inline-flex rounded-full border border-line px-4 py-2 text-sm font-medium text-ink">Manage resumes</Link></section>
          </aside>
        </div>
        <section id="applications" className="mt-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-ink-3">Your recruitment activity</p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-ink">Application history</h2>
            </div>
            <span className="text-sm text-ink-3">{applications.length} applications</span>
          </div>
          {applications.length ? (
            <div className="mt-4 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
              {applications.map((application) => (
                <article key={application.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-medium text-ink">{application.title}</h3>
                    <p className="mt-1 text-xs text-ink-2">{application.company} · Applied {application.appliedAt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                  </div>
                  <Badge tone={statusTone[application.status] ?? 'neutral'}>{application.status}</Badge>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-card border border-dashed border-line bg-surface px-6 py-8">
              <h3 className="text-sm font-medium text-ink">No applications yet</h3><Link href="/candidate/jobs" className="mt-2 inline-block text-sm font-medium text-ink underline">Find your next opportunity</Link>
              <p className="mt-2 max-w-xl text-sm leading-6 text-ink-2">Apply to a published job to start tracking your applications here. You can also connect previous applications.</p>
            </div>
          )}
          <CandidateClaimButton />
        </section>
        <p className="mt-8 text-xs leading-5 text-ink-3">Applications submitted from your Candidate Portal are linked to this account. Older public applications appear only after you explicitly verify and connect them. Internal recruiter notes and confidential applications are never displayed.</p>
      </div>
    </CandidateWorkspaceShell>
  );
}
