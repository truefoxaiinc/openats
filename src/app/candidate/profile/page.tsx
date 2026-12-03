import type { Metadata } from 'next';
import Link from 'next/link';
import { UserRound, MapPin } from 'lucide-react';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
import { db } from '@/lib/db';
import { CandidateProfileSection } from '@/components/candidate-profile-section';
import { profileSections, type ProfileSection } from '@/lib/candidate-profile-fields';
import { CandidateProfileForm } from '@/components/candidate-profile-form';
import { CandidateWorkspaceShell } from '@/components/candidate-workspace-shell';

export const metadata: Metadata = { title: 'My profile | OpenATS', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function CandidateProfilePage() {
  const account = await requireCandidateAccount();
  const profile = await db.candidateProfile.findUnique({
    where: { candidateAccountId: account.id },
    include: { skills: true, experience: { orderBy: { startDate: 'desc' } }, education: { orderBy: { startDate: 'desc' } }, certifications: true, projects: true, languages: true, fieldReviews: { where: { reviewStatus: 'PENDING' } } },
  });

  const sections: ProfileSection[]=['experience','education','skills','projects','certifications','languages'];
  const kinds={experience:'EXPERIENCE',education:'EDUCATION',skills:'SKILL',projects:'PROJECT',certifications:'CERTIFICATION',languages:'LANGUAGE'} as const;
  const checks=[['Professional headline',Boolean(profile?.headline?.trim())],['Summary',Boolean(profile?.summary?.trim())],['Location',Boolean(profile?.city||profile?.location||profile?.country)],['Skills',Boolean(profile?.skills.length)],['Education, experience or projects',Boolean(profile?.education.length||profile?.experience.length||profile?.projects.length)]] as const;
  const completeness=Math.round(100*checks.filter(([,done])=>done).length/checks.length);
  return (
    <CandidateWorkspaceShell>
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3"><div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">My profile</h1>
          <p className="mt-2 text-sm text-ink-2">Review and update information extracted from your resume.</p></div><Link href="/candidate/resumes" className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink">Manage resumes</Link>
        </header>
        <section className="rounded-card border border-line bg-surface p-6"><div className="flex items-start gap-4"><span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-muted text-ink"><UserRound size={26}/></span><div className="min-w-0"><h2 className="break-words text-xl font-semibold text-ink">{account.name}</h2><p className="mt-1 break-words text-sm text-ink-2">{profile?.headline || "Add your professional headline"}</p>{(profile?.city || profile?.location || profile?.country)&&<p className="mt-2 flex items-center gap-1 text-xs text-ink-3"><MapPin size={14}/>{[profile.city,profile.country].filter(Boolean).join(", ") || profile.location}</p>}</div></div></section>
        <div className="mt-5"><CandidateProfileForm key={profile?.updatedAt.toISOString()??'empty'} pendingFields={profile?.fieldReviews.filter(r=>r.entityType==='PROFILE'&&r.entityId===profile.id).map(r=>r.fieldKey)??[]} initialProfile={profile ? {
          headline: profile.headline ?? '', summary: profile.summary ?? '', location: profile.location ?? '',
          city: profile.city ?? '', country: profile.country ?? '', address: profile.address ?? '',
          linkedinUrl: profile.linkedinUrl ?? '', githubUrl: profile.githubUrl ?? '',
          websiteUrl: profile.websiteUrl ?? '', portfolioUrl: profile.portfolioUrl ?? '',
        } : null} /></div>
        <section className="mt-5 rounded-card border border-line bg-surface p-5"><h2 className="font-semibold text-ink">Profile completeness · {completeness}%</h2><progress className="mt-3 w-full" max={100} value={completeness} aria-label="Profile completeness"/><p className="mt-2 text-sm text-ink-2">{checks.filter(([,done])=>!done).map(([name])=>name).join(' · ')||'Core profile complete'}</p><p className="mt-2 text-sm text-ink-2">{profile?.fieldReviews.length??0} extracted fields or entries awaiting review.</p><Link href="/candidate/resume-studio" className="mt-3 inline-block text-sm font-medium text-ink underline">Open Resume Studio</Link></section>
        <nav aria-label="Profile sections" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-b border-line pb-3 text-sm text-ink-2">{["Experience","Education","Skills","Projects","Certifications","Languages"].map(label=><a key={label} href={"#"+label.toLowerCase()} className="hover:underline">{label}</a>)}</nav>
        <div className="mt-5 flex flex-col gap-4">
          {sections.map(section=><CandidateProfileSection key={section} section={section} entries={(profile?.[section]??[]).map(item=>{
            const row=item as unknown as Record<string,unknown>;
            const spec=profileSections[section];
            const values=Object.fromEntries([...spec.required,...spec.optional].map(key=>{
              const v=row[key];return [key,v instanceof Date?v.toISOString().slice(0,10):Array.isArray(v)?v.join(', '):v==null?'':String(v)];
            }));
            return {id:item.id,values,pending:Boolean(profile?.fieldReviews.some(r=>r.entityType===kinds[section]&&r.entityId===item.id))};
          })}/>)}
        </div>
      </div>
    </CandidateWorkspaceShell>
  );
}
