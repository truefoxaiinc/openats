import type { Metadata } from 'next';
import Link from 'next/link';
import { UserRound, MapPin, BriefcaseBusiness, GraduationCap, Code, Award, Languages, FolderOpen } from 'lucide-react';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
import { db } from '@/lib/db';
import { CandidateProfileForm } from '@/components/candidate-profile-form';
import { CandidateWorkspaceShell } from '@/components/candidate-workspace-shell';

export const metadata: Metadata = { title: 'My profile | OpenATS', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function CandidateProfilePage() {
  const account = await requireCandidateAccount();
  const profile = await db.candidateProfile.findUnique({
    where: { candidateAccountId: account.id },
    include: { skills: true, experience: { orderBy: { startDate: 'desc' } }, education: { orderBy: { startDate: 'desc' } }, certifications: true, projects: true, languages: true },
  });

  return (
    <CandidateWorkspaceShell>
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3"><div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">My profile</h1>
          <p className="mt-2 text-sm text-ink-2">Review and update information extracted from your resume.</p></div><Link href="/candidate/resumes" className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink">Manage resumes</Link>
        </header>
        <section className="rounded-card border border-line bg-surface p-6"><div className="flex items-start gap-4"><span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-muted text-ink"><UserRound size={26}/></span><div className="min-w-0"><h2 className="break-words text-xl font-semibold text-ink">{account.name}</h2><p className="mt-1 break-words text-sm text-ink-2">{profile?.headline || "Add your professional headline"}</p>{(profile?.city || profile?.location || profile?.country)&&<p className="mt-2 flex items-center gap-1 text-xs text-ink-3"><MapPin size={14}/>{[profile.city,profile.country].filter(Boolean).join(", ") || profile.location}</p>}</div></div></section>
        <div className="mt-5"><CandidateProfileForm initialProfile={profile ? {
          headline: profile.headline ?? '', summary: profile.summary ?? '', location: profile.location ?? '',
          city: profile.city ?? '', country: profile.country ?? '', address: profile.address ?? '',
          linkedinUrl: profile.linkedinUrl ?? '', githubUrl: profile.githubUrl ?? '',
          websiteUrl: profile.websiteUrl ?? '', portfolioUrl: profile.portfolioUrl ?? '',
        } : null} /></div>
        <nav aria-label="Profile sections" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-b border-line pb-3 text-sm text-ink-2">{["Experience","Education","Skills","Projects","Certifications","Languages"].map(label=><a key={label} href={"#"+label.toLowerCase()} className="hover:underline">{label}</a>)}</nav>
        <div className="mt-5 flex flex-col gap-4">
          <section id="skills" className="scroll-mt-6 rounded-card border border-line bg-surface p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink"><Code size={18} className="text-ink-3"/>Skills <span className="text-sm font-normal text-ink-3">{profile?.skills.length ?? 0}</span></h2>
            {profile?.skills.length ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {profile.skills.map((skill) => (
                  <li key={skill.id} className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-ink-2">{skill.name}</li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-ink-3">No skills added yet.</p>}
          </section>

          <section id="experience" className="scroll-mt-6 rounded-card border border-line bg-surface p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink"><BriefcaseBusiness size={18} className="text-ink-3"/>Experience <span className="text-sm font-normal text-ink-3">{profile?.experience.length ?? 0}</span></h2>
            {profile?.experience.length ? (
              <div className="mt-3 divide-y divide-line">
                {profile.experience.map((item) => (
                  <article key={item.id} className="py-4 first:pt-0 last:pb-0">
                    <h3 className="text-sm font-semibold text-ink">{item.title} · {item.company}</h3>
                    <p className="mt-1 text-xs text-ink-3">
                      {[item.location, item.startDate?.getFullYear(), item.isCurrent ? 'Present' : item.endDate?.getFullYear()].filter(Boolean).join(' · ')}
                    </p>
                    {item.description ? <p className="mt-2 whitespace-pre-line text-sm leading-6 text-ink-2">{item.description}</p> : null}
                    {item.responsibilities ? <p className="mt-2 whitespace-pre-line text-sm leading-6 text-ink-2">{item.responsibilities}</p> : null}
                    {item.achievements ? <p className="mt-2 whitespace-pre-line text-sm leading-6 text-ink-2">{item.achievements}</p> : null}
                  </article>
                ))}
              </div>
            ) : <p className="mt-3 text-sm text-ink-3">No experience added yet.</p>}
          </section>

          <section id="education" className="scroll-mt-6 rounded-card border border-line bg-surface p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink"><GraduationCap size={18} className="text-ink-3"/>Education <span className="text-sm font-normal text-ink-3">{profile?.education.length ?? 0}</span></h2>
            {profile?.education.length ? (
              <div className="mt-3 divide-y divide-line">
                {profile.education.map((item) => (
                  <article key={item.id} className="py-4 first:pt-0 last:pb-0">
                    <h3 className="text-sm font-semibold text-ink">{item.degree ? `${item.degree} · ` : ''}{item.institution}</h3>
                    <p className="mt-1 text-xs text-ink-3">
                      {[item.fieldOfStudy, item.location, item.startDate?.getFullYear(), item.endDate?.getFullYear(), item.gradeGpa].filter(Boolean).join(' · ')}
                    </p>
                    {item.description ? <p className="mt-2 whitespace-pre-line text-sm leading-6 text-ink-2">{item.description}</p> : null}
                  </article>
                ))}
              </div>
            ) : <p className="mt-3 text-sm text-ink-3">No education added yet.</p>}
          </section>

          <section id="projects" className="scroll-mt-6 rounded-card border border-line bg-surface p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink"><FolderOpen size={18} className="text-ink-3"/>Projects <span className="text-sm font-normal text-ink-3">{profile?.projects.length ?? 0}</span></h2>
            {profile?.projects.length ? (
              <div className="mt-3 divide-y divide-line">
                {profile.projects.map((item) => (
                  <article key={item.id} className="py-4 first:pt-0 last:pb-0">
                    <h3 className="text-sm font-semibold text-ink">{item.name}{item.role ? ` · ${item.role}` : ''}</h3>
                    {item.description ? <p className="mt-1 text-sm leading-6 text-ink-2">{item.description}</p> : null}
                    {item.technologies.length ? <p className="mt-2 text-xs text-ink-3">{item.technologies.join(' · ')}</p> : null}
                    {item.url ? <a href={item.url} className="mt-2 inline-flex text-xs font-medium text-ink underline underline-offset-4">View project</a> : null}
                  </article>
                ))}
              </div>
            ) : <p className="mt-3 text-sm text-ink-3">No projects added yet.</p>}
          </section>

          <section id="certifications" className="scroll-mt-6 rounded-card border border-line bg-surface p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink"><Award size={18} className="text-ink-3"/>Certifications <span className="text-sm font-normal text-ink-3">{profile?.certifications.length ?? 0}</span></h2>
            {profile?.certifications.length ? (
              <div className="mt-3 divide-y divide-line">
                {profile.certifications.map((item) => (
                  <article key={item.id} className="py-4 first:pt-0 last:pb-0">
                    <h3 className="text-sm font-semibold text-ink">{item.name}</h3>
                    {item.issuer ? <p className="mt-1 text-xs text-ink-2">{item.issuer}</p> : null}
                    {item.credentialId ? <p className="mt-1 text-xs text-ink-3">Credential {item.credentialId}</p> : null}
                    {item.credentialUrl ? <a href={item.credentialUrl} className="mt-2 inline-flex text-xs font-medium text-ink underline underline-offset-4">View credential</a> : null}
                  </article>
                ))}
              </div>
            ) : <p className="mt-3 text-sm text-ink-3">No certifications added yet.</p>}
          </section>

          <section id="languages" className="scroll-mt-6 rounded-card border border-line bg-surface p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink"><Languages size={18} className="text-ink-3"/>Languages <span className="text-sm font-normal text-ink-3">{profile?.languages.length ?? 0}</span></h2>
            {profile?.languages.length ? (
              <ul className="mt-3 divide-y divide-line">
                {profile.languages.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                    <span className="text-sm font-semibold text-ink">{item.name}</span>
                    {item.proficiency ? <span className="text-xs text-ink-3">{item.proficiency}</span> : null}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-ink-3">No languages added yet.</p>}
          </section>
        </div>
      </div>
    </CandidateWorkspaceShell>
  );
}
