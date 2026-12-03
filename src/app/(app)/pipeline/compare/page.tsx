import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/session';
import { db } from '@/lib/db';
import { canCollaborate, comparisonIds } from '@/lib/recruiter-collaboration';
import { readCriterionResults } from '@/lib/match-criteria';
import { surface } from '@/components/form-controls';

export default async function ComparePage({searchParams}: {searchParams: Promise<{ids?: string}>}) {
  const ctx = await requireSession();
  if (!canCollaborate(ctx.accessRole)) notFound();
  const {ids: raw} = await searchParams;
  const ids = comparisonIds(typeof raw === 'string' ? raw : '');
  if (!ids.length) notFound();
  const rows = await db.opportunity.findMany({
    where: {id:{in:ids},orgId:ctx.orgId,confidential:false,contact:{orgId:ctx.orgId,isAnonymized:false},posting:{orgId:ctx.orgId},stage:{orgId:ctx.orgId}},
    select:{id:true,postingId:true,posting:{select:{title:true}},stage:{select:{name:true}},contact:{select:{name:true,headline:true}},aiEvaluations:{where:{orgId:ctx.orgId,model:{not:'mock'}},orderBy:[{createdAt:'desc'},{id:'desc'}],take:1,select:{matchScore:true,criteria:true,createdAt:true}}}
  });
  if (rows.length !== ids.length || !rows[0].postingId || rows.some(r=>r.postingId!==rows[0].postingId)) notFound();
  return <main className="p-6"><Link href="/pipeline" className="text-sm text-ink-2">Back to pipeline</Link><h1 className="my-4 text-2xl font-medium">Compare candidates</h1><p className="mb-4 text-sm text-ink-2">{rows[0].posting?.title} · Advisory screening only. Verify evidence before decisions. Historical evaluations may be unverified.</p><div className="grid gap-3 md:grid-cols-2">{ids.map(id=>{const r=rows.find(row=>row.id===id)!;const ev=r.aiEvaluations[0];return <article key={id} className={surface+' p-5'}><Link className="text-lg font-medium underline" href={'/candidates/'+id}>{r.contact.name}</Link><p className="text-sm text-ink-2">{r.contact.headline}</p><p className="my-2 text-sm">Stage: {r.stage.name}</p><p className="text-sm">Evidence score: {ev?.matchScore == null?'Not available':ev.matchScore+'%'}</p>{ev?<p className="text-xs text-ink-2">Evaluated {ev.createdAt.toISOString().slice(0,10)}</p>:null}<ul className="mt-3 space-y-3">{readCriterionResults(ev?.criteria).map(c=><li key={c.id} className="text-sm"><strong>{c.label}</strong> · {c.score===null?'Unknown':c.score+'%'}<p className="text-ink-2">{c.evidence || 'No evidence available'}</p></li>)}</ul></article>})}</div></main>;
}
