import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
import { CandidateWorkspaceShell } from '@/components/candidate-workspace-shell';

export const metadata = { title: 'Resume builder | OpenATS', robots: { index: false, follow: false } };
const templates = [
  { id: 'classic', name: 'Classic Professional', description: 'Traditional, experience-first layout' },
  { id: 'modern', name: 'Modern Professional', description: 'Clean, skills-first layout' },
  { id: 'graduate', name: 'Graduate', description: 'Education and projects first' },
  { id: 'executive', name: 'Executive', description: 'Experience and achievements first' },
] as const;

export default async function ResumeBuilder({ params, searchParams }: { params: Promise<{org: string; posting: string}>; searchParams: Promise<{template?: string}> }) {
  const account = await requireCandidateAccount();
  const {org, posting: slug} = await params;
  const {template} = await searchParams;
  const selected = templates.find(t => t.id === template) ?? templates[0];
  const [job, profile, contact] = await Promise.all([
    db.posting.findFirst({where:{slug,state:'PUBLISHED',org:{slug:org}},select:{title:true,org:{select:{name:true}},clientCompany:{select:{name:true}}}}),
    db.candidateProfile.findUnique({where:{candidateAccountId:account.id},include:{skills:true,experience:{orderBy:{startDate:'desc'}},education:{orderBy:{startDate:'desc'}},projects:true,certifications:true}}),
    db.candidateAccount.findUnique({ where: { id: account.id }, select: { phoneE164: true } }),
  ]);
  if (!job) notFound();
  const base = '/candidate/jobs/' + encodeURIComponent(org) + '/' + encodeURIComponent(slug);
  const sections = {
    summary: {title:'Professional summary', rows: profile?.summary ? [profile.summary] : []},
    skills: {title:'Skills', rows: profile?.skills.length ? [profile.skills.map(s=>s.name).join(' · ')] : []},
    experience: {title:'Experience', rows: (profile?.experience ?? []).map(e=>[e.title+' — '+e.company,[e.startDate?.getFullYear(),e.isCurrent?'Present':e.endDate?.getFullYear()].filter(Boolean).join(' – '),e.description,e.responsibilities,e.achievements].filter(Boolean).join('\n'))},
    education: {title:'Education', rows:(profile?.education ?? []).map(e=>[e.degree,e.fieldOfStudy,e.institution,e.endDate?.getFullYear()].filter(Boolean).join(' · '))},
    projects: {title:'Projects', rows:(profile?.projects ?? []).map(p=>[p.name,p.description,p.technologies.join(', ')].filter(Boolean).join('\n'))},
    certifications: {title:'Certifications', rows:(profile?.certifications ?? []).map(c=>[c.name,c.issuer].filter(Boolean).join(' · '))},
  };
  const order: (keyof typeof sections)[] = selected.id === 'graduate' ? ['summary','education','projects','skills','experience','certifications'] : selected.id === 'modern' ? ['summary','skills','experience','projects','education','certifications'] : ['summary','experience','education','skills','projects','certifications'];
  return <CandidateWorkspaceShell><div className="w-full">
    <Link href={base} className="text-sm text-ink-2 hover:text-ink">Back to job details</Link>
    <header className="my-6"><h1 className="text-2xl font-semibold tracking-tight text-ink">Resume builder</h1><p className="mt-2 text-sm text-ink-2">{job.title} · {job.clientCompany?.name ?? job.org.name}</p></header>
    {!profile ? <div className="rounded-card border border-line bg-surface p-6"><p className="text-sm text-ink-2">Create your candidate profile before building a resume.</p><Link href="/candidate/profile" className="mt-3 inline-block text-sm font-medium text-ink underline">My profile</Link></div> :
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside><h2 className="mb-3 text-sm font-semibold text-ink">Choose a template</h2><div className="space-y-2">{templates.map(t=><Link key={t.id} href={base+'/resume?template='+t.id} aria-current={selected.id===t.id?'page':undefined} className={'block rounded-card border bg-surface p-4 '+(selected.id===t.id?'border-ink':'border-line')}><span className="block text-sm font-medium text-ink">{t.name}</span><span className="mt-1 block text-xs text-ink-2">{t.description}</span></Link>)}</div><p className="mt-4 text-xs leading-5 text-ink-3">Preview uses your saved profile. AI tailoring and resume export are not available yet.</p><Link href="/candidate/profile" className="mt-3 inline-block text-sm text-ink underline">Edit source profile</Link></aside>
      <section aria-label="Resume preview" className="min-w-0 rounded-card border border-line bg-muted p-3 sm:p-6"><div className={'mx-auto max-w-[794px] break-words bg-white p-6 text-black shadow-sm sm:p-10 '+(selected.id==='classic'||selected.id==='executive'?'font-serif':'font-sans')}><header className={'border-b border-neutral-400 pb-4 '+(selected.id==='modern'?'':'text-center')}><h2 className="text-2xl font-bold">{account.name}</h2><p className="mt-1 text-xs">{[account.email,contact?.phoneE164,profile.location].filter(Boolean).join(' · ')}</p></header>{order.map(key=>{const section=sections[key];return section.rows.length?<section key={key} className="mt-5"><h3 className="border-b border-neutral-300 pb-1 text-xs font-bold uppercase tracking-wide">{section.title}</h3>{section.rows.map((row,i)=><p key={i} className="mt-2 whitespace-pre-wrap text-sm leading-5">{row}</p>)}</section>:null;})}</div></section>
    </div>}
  </div></CandidateWorkspaceShell>;
}
