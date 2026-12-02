import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
import { sameOriginRequest } from '@/server/candidate-auth/validation';
import { parseResumeDraft } from '@/server/resume-studio-validation';

export async function GET() {
  const account = await requireCandidateAccount();
  const drafts = await db.candidateResumeDraft.findMany({where:{candidateAccountId:account.id},orderBy:{updatedAt:'desc'},take:100,include:{versions:{orderBy:{revision:'desc'},take:1,select:{title:true}}}});
  return NextResponse.json({drafts},{headers:{'Cache-Control':'private, no-store'}});
}
export async function POST(request:Request) {
  if (!(await sameOriginRequest(request))) return NextResponse.json({error:'Invalid request origin.'},{status:403});
  const account = await requireCandidateAccount();
  const data = parseResumeDraft(await request.json().catch(()=>null));
  if (!data) return NextResponse.json({error:'Invalid resume draft.'},{status:400});
  const draft = await db.candidateResumeDraft.create({data:{candidateAccountId:account.id,versions:{create:{...data,revision:1}}},select:{id:true,revision:true}});
  return NextResponse.json({draft},{status:201});
}
