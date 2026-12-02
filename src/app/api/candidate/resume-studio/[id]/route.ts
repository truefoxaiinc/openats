import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
import { sameOriginRequest } from '@/server/candidate-auth/validation';
import { parseResumeDraft } from '@/server/resume-studio-validation';
type Context = {params:Promise<{id:string}>};
export async function GET(request:Request,context:Context) {
  const account = await requireCandidateAccount();
  const {id} = await context.params;
  const revision = new URL(request.url).searchParams.get('revision');
  const draft = await db.candidateResumeDraft.findFirst({where:{id,candidateAccountId:account.id},include:{versions:{orderBy:{revision:'desc'},take:100,select:{revision:true,title:true,createdAt:true}}}});
  if (!draft) return NextResponse.json({error:'Draft not found.'},{status:404});
  const number = revision === null ? draft.revision : Number(revision);
  if (!Number.isSafeInteger(number) || number < 1) return NextResponse.json({error:'Invalid revision.'},{status:400});
  const version = await db.candidateResumeDraftVersion.findFirst({where:{draftId:id,revision:number,draft:{candidateAccountId:account.id}}});
  if (!version) return NextResponse.json({error:'Version not found.'},{status:404});
  return NextResponse.json({draft,version},{headers:{'Cache-Control':'private, no-store'}});
}
export async function PUT(request:Request,context:Context) {
  if (!(await sameOriginRequest(request))) return NextResponse.json({error:'Invalid request origin.'},{status:403});
  const account = await requireCandidateAccount();
  const {id} = await context.params;
  const body = await request.json().catch(()=>null);
  const data = parseResumeDraft(body);
  const revision = body?.revision;
  if (!data || !Number.isSafeInteger(revision) || revision < 1 || revision >= 2147483647) return NextResponse.json({error:'Invalid draft or revision.'},{status:400});
  const result = await db.$transaction(async tx=>{
    const changed = await tx.candidateResumeDraft.updateMany({where:{id,candidateAccountId:account.id,revision},data:{revision:{increment:1}}});
    if (!changed.count) return null;
    await tx.candidateResumeDraftVersion.create({data:{...data,draftId:id,revision:revision+1}});
    return {id,revision:revision+1};
  });
  if (!result) return NextResponse.json({error:'Draft unavailable or changed. Reload before saving.'},{status:409});
  return NextResponse.json({draft:result});
}
export async function DELETE(request:Request,context:Context) {
  if (!(await sameOriginRequest(request))) return NextResponse.json({error:'Invalid request origin.'},{status:403});
  const account = await requireCandidateAccount();
  const {id} = await context.params;
  const result = await db.candidateResumeDraft.deleteMany({where:{id,candidateAccountId:account.id}});
  return result.count ? new Response(null,{status:204}) : NextResponse.json({error:'Draft not found.'},{status:404});
}
