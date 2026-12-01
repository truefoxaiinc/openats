import Link from 'next/link';
import { db } from '@/lib/db';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
import { CandidateWorkspaceShell } from '@/components/candidate-workspace-shell';
import { ResumeStudioEditor } from '@/components/resume-studio-editor';

export const metadata = { title: 'Resume Studio | OpenATS', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function ResumeStudioPage() {
  const account = await requireCandidateAccount();
  const [profile, contact] = await Promise.all([
    db.candidateProfile.findUnique({where:{candidateAccountId:account.id},include:{skills:true,experience:{orderBy:{startDate:'desc'}},education:{orderBy:{startDate:'desc'}},projects:true,certifications:true,languages:true}}),
    db.candidateAccount.findUnique({where:{id:account.id},select:{phoneE164:true}})
  ]);
  const date = (value: Date | null) => value?.toISOString().slice(0,10);
  const join = (values: (string | null | undefined)[]) => values.filter(Boolean).join('\n');
  const initial = [
    {title:'Contact information',content:join([account.name,account.email,contact?.phoneE164,profile?.location,profile?.linkedinUrl,profile?.githubUrl,profile?.portfolioUrl,profile?.websiteUrl])},
    {title:'Professional summary',content:join([profile?.headline,profile?.summary])},
    {title:'Experience',content:(profile?.experience??[]).map(e=>join([e.title,e.company,e.location,e.employmentType,[date(e.startDate),e.isCurrent?'Present':date(e.endDate)].filter(Boolean).join(' – '),e.description,e.responsibilities,e.achievements])).join('\n\n')},
    {title:'Education',content:(profile?.education??[]).map(e=>join([e.degree,e.fieldOfStudy,e.institution,e.location,date(e.startDate),date(e.endDate),e.gradeGpa,e.description])).join('\n\n')},
    {title:'Skills',content:(profile?.skills??[]).map(s=>s.name).join(', ')},
    {title:'Projects',content:(profile?.projects??[]).map(p=>join([p.name,p.role,p.description,p.technologies.join(', '),p.url,date(p.startDate),date(p.endDate)])).join('\n\n')},
    {title:'Certifications',content:(profile?.certifications??[]).map(c=>join([c.name,c.issuer,c.credentialId,c.credentialUrl,date(c.issuedAt),date(c.expiresAt)])).join('\n\n')},
    {title:'Languages',content:(profile?.languages??[]).map(l=>[l.name,l.proficiency].filter(Boolean).join(' — ')).join('\n')}
  ];
  return <CandidateWorkspaceShell><div className="mx-auto max-w-7xl"><header className="mb-6"><p className="text-xs text-ink-3">Career workspace / Resume Studio</p><h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">Resume Studio</h1><p className="mt-2 text-sm text-ink-2">Build a resume draft from your saved profile.</p></header>{profile?<ResumeStudioEditor initial={initial}/>:<div className="rounded-card border border-line bg-surface p-6"><p className="text-sm text-ink-2">Upload a resume and complete your profile before creating a draft.</p><Link href="/candidate/resumes" className="mt-4 inline-block text-sm font-medium underline">My resumes</Link></div>}</div></CandidateWorkspaceShell>;
}
