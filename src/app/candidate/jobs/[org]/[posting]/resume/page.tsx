import { redirect, notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
export default async function ResumeBuilder({params}:{params:Promise<{org:string;posting:string}>}){
 await requireCandidateAccount();
 const {org,posting}=await params;
 const job=await db.posting.findFirst({where:{slug:posting,state:'PUBLISHED',org:{slug:org,NOT:{slug:{startsWith:'sample-'}}}},select:{id:true}});
 if(!job)notFound();
 redirect('/candidate/resume-studio?job='+encodeURIComponent(job.id));
}
