import { candidateJobMatch } from '@/lib/candidate-job-match';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, MapPin } from 'lucide-react';
import { db } from '@/lib/db';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
import { CandidateWorkspaceShell } from '@/components/candidate-workspace-shell';
import { CandidateJobApplyForm } from '@/components/candidate-job-apply-form';
import { JobDescription } from '@/components/job-description';

export const metadata: Metadata = {
  title: 'Job details | OpenATS',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

type Context = { params: Promise<{ org: string; posting: string }> };

function salary(min: number | null, max: number | null, currency: string | null) {
  if (min == null && max == null) return null;
  const unit = currency ?? '';
  const format = (value: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value);
  if (min != null && max != null) return `${unit} ${format(min)} – ${format(max)}`.trim();
  return min != null ? `From ${unit} ${format(min)}`.trim() : `Up to ${unit} ${format(max!)}`.trim();
}

export default async function CandidateJobDetailPage({ params }: Context) {
  const account = await requireCandidateAccount();
  const { org: orgSlug, posting: postingSlug } = await params;
  const posting = await db.posting.findFirst({
    where: { slug: postingSlug, state: 'PUBLISHED', org: { slug: orgSlug, NOT: { slug: { startsWith: 'sample-' } } } },
    select: {
      id: true, title: true, location: true, workplaceType: true, commitment: true,
      salaryMin: true, salaryMax: true, salaryCurrency: true, content: true, createdAt: true,
      org: { select: { name: true, slug: true } },
      department: { select: { name: true } },
      clientCompany: { select: { name: true } },
    },
  });
  if (!posting) notFound();

  const [resumes, application, profile] = await Promise.all([
    db.candidateResume.findMany({
      where: { candidateAccountId: account.id, status: 'STORED' },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
      select: { id: true, originalFilename: true, isPrimary: true },
    }),
    db.candidateApplication.findUnique({
      where: { candidateAccountId_postingId: { candidateAccountId: account.id, postingId: posting.id } },
      select: { id: true, withdrawnAt: true },
    }),
    db.candidateProfile.findUnique({where:{candidateAccountId:account.id},select:{skills:{select:{name:true}}}}),
  ]);
  const match=candidateJobMatch(profile?.skills.map(s=>s.name)??[],posting);

  const description = posting.content && typeof posting.content === 'object' && 'description' in posting.content
    ? String((posting.content as { description?: unknown }).description ?? '')
    : '';
  const company = posting.clientCompany?.name ?? posting.org.name;
  const pay = salary(posting.salaryMin, posting.salaryMax, posting.salaryCurrency);
  const workplace = { ONSITE: 'On-site', HYBRID: 'Hybrid', REMOTE: 'Remote' }[posting.workplaceType];
  const commitment = { FULL_TIME: 'Full-time', PART_TIME: 'Part-time', CONTRACT: 'Contract', INTERNSHIP: 'Internship' }[posting.commitment];

  const builder = '/candidate/jobs/'+encodeURIComponent(orgSlug)+'/'+encodeURIComponent(postingSlug)+'/resume';
  const facts = [['Company',company],['Department',posting.department?.name],['Location',posting.location ?? 'Not disclosed'],['Workplace',workplace],['Employment type',commitment],['Salary',pay ?? 'Not disclosed']];
  return <CandidateWorkspaceShell>
    <div className="w-full max-w-6xl">
      <Link href="/candidate/jobs" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink"><ArrowLeft size={14}/> Back to jobs</Link>
      <header className="mt-5 rounded-card border border-line bg-surface p-6 sm:p-8">
        <p className="text-sm font-medium text-ink-2">{company}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{posting.title}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-2">{posting.location&&<span className="inline-flex items-center gap-1"><MapPin size={14}/>{posting.location}</span>}<span>{workplace}</span><span>{commitment}</span></div>
        <p className="mt-3 text-xs text-ink-3">Published {posting.createdAt.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</p>
        <div className="mt-6 flex flex-wrap gap-2"><a href="#application-form" className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white">{application?'View application':'Apply now'}</a><Link href={builder} className="rounded-full border border-line px-5 py-2.5 text-sm font-medium text-ink">Build resume</Link></div>
      </header>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <article className="min-w-0 rounded-card border border-line bg-surface p-6 sm:p-8"><h2 className="mb-5 text-xl font-semibold text-ink">Job description</h2>{description.trim()?<JobDescription description={description}/>:<p className="text-sm text-ink-3">The employer has not provided a job description.</p>}</article>
        <aside className="rounded-card border border-line bg-surface p-6"><h2 className="text-base font-semibold text-ink">Your skill match</h2><p className="mt-2 text-sm text-ink-2">{match.score===null?"Required-skill coverage unavailable.":`${match.score}% required-skill coverage`}</p><p className="mt-2 text-sm text-ink-2">Profile skills mentioned: {match.hits.join(", ")||"None found"}</p>{match.missing.length>0&&<p className="mt-2 text-sm text-ink-2">Required skills not listed in your profile: {match.missing.join(", ")}</p>}<p className="mt-2 text-xs text-ink-3">Keyword evidence only; not a hiring decision. Add missing skills only if you actually have them.</p><h2 className="mt-6 text-base font-semibold text-ink">Job overview</h2><dl className="mt-4 divide-y divide-line">{facts.filter(([,value])=>value).map(([label,value])=><div key={label} className="py-3"><dt className="text-xs text-ink-3">{label}</dt><dd className="mt-1 text-sm font-medium text-ink">{value}</dd></div>)}</dl></aside>
      </div>
      <section id="application" className="mt-6 scroll-mt-6"><details className="rounded-card border border-line bg-surface p-5" open={Boolean(application)}><summary className="cursor-pointer text-base font-semibold text-ink">{application?'Application status':'Apply for this role'}</summary><div id="application-form" className="mt-4"><CandidateJobApplyForm orgSlug={orgSlug} postingSlug={postingSlug} resumes={resumes} alreadyApplied={Boolean(application)}/></div></details></section>
    </div>
  </CandidateWorkspaceShell>;
}
