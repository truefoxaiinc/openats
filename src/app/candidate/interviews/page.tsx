import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarDays, Clock, MapPin } from 'lucide-react';
import { db } from '@/lib/db';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
import { CandidateWorkspaceShell } from '@/components/candidate-workspace-shell';

export const metadata: Metadata = { title: 'My interviews | OpenATS', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function InterviewsPage() {
  const account = await requireCandidateAccount();
  const links = await db.candidateContactLink.findMany({where:{candidateAccountId:account.id},select:{contactId:true}});
  const records = await db.interview.findMany({
    where:{opportunity:{confidential:false,contact:{isAnonymized:false},OR:[
      {candidateApplication:{is:{candidateAccountId:account.id,withdrawnAt:null}}},
      {candidateApplication:{is:null},contactId:{in:links.map(l=>l.contactId)}}
    ]}},
    select:{id:true,orgId:true,startAt:true,durationMins:true,location:true,state:true,org:{select:{name:true}},opportunity:{select:{orgId:true,posting:{select:{title:true,clientCompany:{select:{name:true}}}}}}},
    orderBy:{startAt:'asc'}
  });
  const interviews = records.filter(i=>i.orgId===i.opportunity.orgId);
  const now = Date.now();
  const upcoming = interviews.filter(i=>i.state==='SCHEDULED'&&i.startAt.getTime()>=now);
  const history = interviews.filter(i=>!upcoming.some(u=>u.id===i.id)).reverse();
  const groups = [{title:'Upcoming interviews',rows:upcoming,empty:'No upcoming interviews scheduled.'},{title:'Interview history',rows:history,empty:'No past interviews yet.'}];
  return <CandidateWorkspaceShell><div className="mx-auto w-full max-w-6xl">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs text-ink-3">Career workspace / Recruitment</p><h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">My interviews</h1><p className="mt-2 text-sm text-ink-2">View your interview schedule and previous interviews.</p></div><Link href="/candidate/applications" className="rounded-full border border-line px-5 py-2.5 text-sm font-medium text-ink">My applications</Link></header>
    <div className="mt-6 grid gap-3 sm:grid-cols-3">{[{label:'Upcoming',count:upcoming.length},{label:'Completed',count:interviews.filter(i=>i.state==='COMPLETED').length},{label:'Canceled',count:interviews.filter(i=>i.state==='CANCELED').length}].map(item=><div key={item.label} className="rounded-card border border-line bg-surface p-5"><p className="text-sm text-ink-2">{item.label}</p><p className="mt-2 text-2xl font-semibold tabular-nums text-ink">{item.count}</p></div>)}</div>
    {groups.map(group=><section key={group.title} className="mt-6 overflow-hidden rounded-card border border-line bg-surface"><h2 className="border-b border-line p-5 text-base font-semibold text-ink">{group.title}</h2>{group.rows.length?<div className="divide-y divide-line">{group.rows.map(i=><article key={i.id} className="flex flex-wrap items-start gap-4 p-5"><span className="flex size-11 shrink-0 items-center justify-center rounded-field bg-muted text-ink"><CalendarDays size={20}/></span><div className="min-w-0 flex-1"><h3 className="break-words font-semibold text-ink">Interview</h3><p className="mt-1 text-sm text-ink-2">{i.opportunity.posting?.title ?? 'General application'} · {i.opportunity.posting?.clientCompany?.name ?? i.org.name}</p><div className="mt-3 flex flex-wrap gap-3 text-sm text-ink-2"><span className="inline-flex items-center gap-1"><CalendarDays size={14}/><time dateTime={i.startAt.toISOString()}>{i.startAt.toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'})} UTC</time></span><span className="inline-flex items-center gap-1"><Clock size={14}/>{i.durationMins} min</span></div>{i.state==='SCHEDULED'&&i.location&&<p className="mt-3 flex items-start gap-2 break-all text-sm text-ink-2"><MapPin size={15} className="shrink-0"/>{i.location}</p>}</div><span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-ink">{i.state==='COMPLETED'?'Completed':i.state==='CANCELED'?'Canceled':i.startAt.getTime()<now?'Awaiting status update':'Scheduled'}</span></article>)}</div>:<p className="p-6 text-sm text-ink-2">{group.empty}</p>}</section>)}
    <p className="mt-5 text-xs text-ink-3">Use the invitation sent by your recruiter to book or request changes to an interview.</p>
  </div></CandidateWorkspaceShell>;
}
