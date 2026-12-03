import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
import { sameOriginRequest } from '@/server/candidate-auth/validation';
import { invalidatePipelineCounts } from '@/server/lists/cache';

export async function POST(request: Request, {params}: {params:Promise<{id:string}>}) {
  if (!await sameOriginRequest(request)) return NextResponse.json({error:'Invalid origin'},{status:403});
  const account = await requireCandidateAccount();
  const {id} = await params;
  try {
    const result = await db.$transaction(async tx=>{
      const app = await tx.candidateApplication.findFirst({where:{id,candidateAccountId:account.id,opportunity:{confidential:false,contact:{isAnonymized:false}}},select:{id:true,postingId:true,withdrawnAt:true,opportunity:{select:{id:true,orgId:true,postingId:true,status:true,contact:{select:{orgId:true}},posting:{select:{orgId:true}}}}}});
      if (!app || app.postingId!==app.opportunity.postingId || app.opportunity.orgId!==app.opportunity.contact.orgId || app.opportunity.orgId!==app.opportunity.posting?.orgId) return null;
      const o=app.opportunity;
      if(app.withdrawnAt) return o.orgId;
      if(o.status!=='ACTIVE') return null;
      const now=new Date();
      const changed=await tx.opportunity.updateMany({where:{id:o.id,orgId:o.orgId,status:'ACTIVE'},data:{status:'ARCHIVED',archivedAt:now,archiveReasonId:null}});
      if(changed.count!==1) throw new Error('Conflict');
      await tx.candidateApplication.update({where:{id:app.id},data:{withdrawnAt:now}});
      await tx.schedulingLink.deleteMany({where:{orgId:o.orgId,opportunityId:o.id,usedAt:null}});
      await tx.interview.updateMany({where:{orgId:o.orgId,opportunityId:o.id,state:'SCHEDULED'},data:{state:'CANCELED'}});
      await tx.event.create({data:{orgId:o.orgId,actorType:'system',verb:'opportunity.candidate_withdrawn',subjectType:'opportunity',subjectId:o.id,payload:{}}});
      return o.orgId;
    },{isolationLevel:'Serializable'});
    if(!result) return NextResponse.json({error:'Application unavailable for withdrawal'},{status:409});
    invalidatePipelineCounts(result);
    return NextResponse.json({ok:true},{headers:{'Cache-Control':'private, no-store'}});
  } catch {
    return NextResponse.json({error:'Withdrawal could not be confirmed. Refresh your applications before retrying.'},{status:409});
  }
}
