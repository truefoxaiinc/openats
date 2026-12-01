import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '@/lib/db';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
import { CandidateWorkspaceShell } from '@/components/candidate-workspace-shell';
import { Badge } from '@/components/ui/primitives';
import { Search, MapPin, Building2, ArrowUpRight, SlidersHorizontal, BriefcaseBusiness } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Find jobs | OpenATS',
  description: 'Explore published opportunities from employers hiring on OpenATS.',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function CandidateJobsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; location?: string; workplace?: string; commitment?: string; sort?: string }>;
}) {
  const account = await requireCandidateAccount();
  const params = await searchParams;
  const matched = params.sort === 'matched';
  const profile = await db.candidateProfile.findUnique({ where: { candidateAccountId: account.id }, select: { skills: { select: { name: true } } } });
  const skills = [...new Set((profile?.skills ?? []).map(s => s.name.trim().toLowerCase()).filter(Boolean))];
  const q = (params.q ?? '').trim().slice(0, 100);
  const location = (params.location ?? '').trim().slice(0, 100);
  const workplace = params.workplace ?? '';
  const commitment = params.commitment ?? '';
  const validWorkplaces = ['REMOTE', 'HYBRID', 'ONSITE'];
  const validCommitments = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP'];

  const postings = await db.posting.findMany({
    where: {
      state: 'PUBLISHED',
      ...(q ? {
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { location: { contains: q, mode: 'insensitive' } },
          { org: { name: { contains: q, mode: 'insensitive' } } },
          { department: { name: { contains: q, mode: 'insensitive' } } },
          { clientCompany: { name: { contains: q, mode: 'insensitive' } } },
        ],
      } : {}),
      ...(location ? { location: { contains: location, mode: 'insensitive' as const } } : {}),
      ...(validWorkplaces.includes(workplace) ? { workplaceType: workplace as 'REMOTE' | 'HYBRID' | 'ONSITE' } : {}),
      ...(validCommitments.includes(commitment) ? { commitment: commitment as 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP' } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true, slug: true, title: true, location: true, workplaceType: true,
      commitment: true, salaryMin: true, salaryMax: true, salaryCurrency: true,
      createdAt: true, content: true,
      org: { select: { name: true, slug: true } },
      department: { select: { name: true } },
      clientCompany: { select: { name: true } },
    },
  });

  const ranked = postings.map(posting => {
    const description = posting.content && typeof posting.content === 'object' && 'description' in posting.content && typeof posting.content.description === 'string' ? posting.content.description : '';
    const words = (posting.title + ' ' + description.replace(/<[^>]*>/g, ' ')).toLowerCase();
    const hits = skills.filter(skill => {
      const index = words.indexOf(skill);
      let start = index;
      while (start >= 0) {
        if (!/[a-z0-9]/.test(words[start - 1] ?? '') && !/[a-z0-9]/.test(words[start + skill.length] ?? '')) return true;
        start = words.indexOf(skill, start + 1);
      }
      return false;
    });
    return { posting, hits, description };
  });
  if (matched) ranked.sort((a,b) => b.hits.length - a.hits.length);
  const workplaceLabel = (value: string) => ({ REMOTE: 'Remote', HYBRID: 'Hybrid', ONSITE: 'On-site' })[value] ?? value;
  const commitmentLabel = (value: string) => ({ FULL_TIME: 'Full-time', PART_TIME: 'Part-time', CONTRACT: 'Contract', INTERNSHIP: 'Internship' })[value] ?? value;
  const salary = (min: number | null, max: number | null, currency: string | null) => {
    if (min == null && max == null) return null;
    const unit = currency ?? '';
    const format = (amount: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(amount);
    return min != null && max != null ? `${unit} ${format(min)}–${format(max)}` : min != null ? `From ${unit} ${format(min)}` : `Up to ${unit} ${format(max!)}`;
  };

  return (
    <CandidateWorkspaceShell>
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-ink-3">Career workspace / Find jobs</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">Find jobs</h1>
            <p className="mt-2 text-sm text-ink-2">Discover opportunities and find roles that match your profile.</p>
          </div>
          <span className="text-sm text-ink-3">{postings.length} {postings.length === 1 ? 'job' : 'jobs'} shown</span>
        </div>

        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]"><aside className="lg:sticky lg:top-6"><h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><SlidersHorizontal size={16}/> Search filters</h2><form method="get" className="mt-3 grid gap-4 rounded-card border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-1">
          <input type="hidden" name="sort" value={matched ? "matched" : ""} />
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-2">
            <span className="flex items-center gap-2"><Search size={14}/> Job title or company</span>
            <input name="q" defaultValue={q} placeholder="Job title or company…" className="h-10 rounded-field border border-line bg-canvas px-3 text-sm text-ink outline-none focus:border-ink-3" />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-2">
            <span className="flex items-center gap-2"><MapPin size={14}/> Location</span>
            <input name="location" defaultValue={location} placeholder="City or region" className="h-10 rounded-field border border-line bg-canvas px-3 text-sm text-ink outline-none focus:border-ink-3" />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-2">
            Workplace
            <select name="workplace" defaultValue={workplace} className="h-10 rounded-field border border-line bg-canvas px-3 text-sm text-ink">
              <option value="">Any workplace</option><option value="REMOTE">Remote</option><option value="HYBRID">Hybrid</option><option value="ONSITE">On-site</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-2">
            Employment type
            <select name="commitment" defaultValue={commitment} className="h-10 rounded-field border border-line bg-canvas px-3 text-sm text-ink">
              <option value="">Any type</option><option value="FULL_TIME">Full-time</option><option value="PART_TIME">Part-time</option><option value="CONTRACT">Contract</option><option value="INTERNSHIP">Internship</option>
            </select>
          </label>
          <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1 flex-wrap">
            <button type="submit" className="h-9 rounded-full bg-ink px-5 text-sm font-medium text-white">Search jobs</button>
            <Link href={matched?"/candidate/jobs?sort=matched":"/candidate/jobs"} className="text-sm text-ink-2 hover:text-ink">Clear filters</Link>
          </div>
        </form></aside><div className="min-w-0">

        <nav aria-label="Job ordering" className="flex items-center gap-5 border-b border-line text-sm">
          <Link href={`/candidate/jobs?${new URLSearchParams({q,location,workplace,commitment})}`} className={`pb-3 ${!matched ? "border-b-2 border-ink font-medium text-ink" : "text-ink-2"}`}>Recent jobs</Link>
          <Link href={`/candidate/jobs?${new URLSearchParams({q,location,workplace,commitment,sort:"matched"})}`} className={`pb-3 ${matched ? "border-b-2 border-ink font-medium text-ink" : "text-ink-2"}`}>Skill matches</Link>
        </nav>
        {matched && <p className="mt-3 text-xs text-ink-3">{skills.length ? "Ranked by profile skills mentioned in the latest 100 matching postings. This is keyword overlap, not an AI suitability score." : "Add skills to your profile to see relevant matches."}</p>}
        <section aria-label="Published jobs" className="mt-6 space-y-3">
          {postings.length ? ranked.map(({posting, hits, description}) => {
            const pay = salary(posting.salaryMin, posting.salaryMax, posting.salaryCurrency);
            const company = posting.clientCompany?.name ?? posting.org.name;
            const href = `/candidate/jobs/${encodeURIComponent(posting.org.slug)}/${encodeURIComponent(posting.slug)}`;
            const excerpt = description.replace(/<[^>]*>/g, " ").replace(/(^|\n)\s*#{1,3}\s+/g," ").replace(/\s+/g," ").trim();
            return (
              <article key={posting.id} className="rounded-card border border-line bg-surface p-5 transition-colors hover:border-ink-3">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 flex-1 items-start gap-3"><span className="flex size-11 shrink-0 items-center justify-center rounded-field border border-line bg-canvas text-ink-2"><Building2 size={21}/></span><div className="min-w-0 flex-1">
                    <p className="text-xs text-ink-3">{company}{posting.department?.name ? ` · ${posting.department.name}` : ''}</p>
                    <h2 className="mt-1 text-lg font-semibold leading-snug text-ink"><Link href={href} className="hover:underline">{posting.title}</Link></h2>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {posting.location ? <span className="inline-flex items-center gap-1 text-xs text-ink-2"><MapPin size={13}/>{posting.location}</span> : null}
                      <Badge>{workplaceLabel(posting.workplaceType)}</Badge>
                      <Badge>{commitmentLabel(posting.commitment)}</Badge>
                      
                    </div>
                    <p className="mt-3 text-sm font-medium text-ink">{pay ?? "Salary not disclosed"}</p>
                    {excerpt && <p className="mt-3 line-clamp-2 break-words text-sm leading-6 text-ink-2">{excerpt}</p>}
                    {matched && skills.length > 0 && <p className="mt-3 text-sm text-ink-2">{hits.length ? `${hits.length} matching ${hits.length===1?"skill":"skills"}: ${hits.join(", ")}` : "No profile skills found in the posting text."}</p>}
                    <p className="mt-3 text-xs text-ink-3">Published {posting.createdAt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                  </div></div>
                  <Link href={href} className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-line px-4 text-sm font-medium text-ink transition-colors hover:bg-muted">View job <ArrowUpRight size={14} className="ml-1"/></Link>
                </div>
              </article>
            );
          }) : (
            <div className="rounded-card border border-dashed border-line bg-surface px-6 py-10 text-center">
              <BriefcaseBusiness size={24} className="mx-auto mb-3 text-ink-3"/><h2 className="text-sm font-medium text-ink">No matching jobs found</h2>
              <p className="mt-2 text-sm text-ink-2">Try changing your search or filters, or check back later for new opportunities.</p>
            </div>
          )}
        </section></div></div>
      </div>
    </CandidateWorkspaceShell>
  );
}
