import { db } from '@/lib/db';
import { getCandidateSession } from '@/server/candidate-auth/session';
import { allowCandidateAuthAttempt } from '@/server/candidate-auth/rate-limit';
import { parseResumeDraft } from '@/server/resume-studio-validation';
import { renderResumePdf,renderResumeDocx } from '@/server/resume-studio-export';
import { isOriginalResumeTemplate, decodeResumeStyle, resumeFontOptions } from '@/lib/resume-studio-templates';
import { renderOriginalResume } from '@/server/resume-original-export';
export const runtime='nodejs';
export const maxDuration=60;
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
 const error=(message:string,status:number)=>Response.json({error:message},{status,headers});
 const session=await getCandidateSession();
 if(!session)return error('Sign in required.',401);
 const {id}=await params;
 const query=new URL(request.url).searchParams;
 const revision=Number(query.get('revision')),format=query.get('format');
 if(!Number.isSafeInteger(revision)||revision<1||revision>2147483647||(format!=='pdf'&&format!=='docx'))return error('Invalid export request.',400);
 const version=await db.candidateResumeDraftVersion.findFirst({where:{draftId:id,revision,draft:{candidateAccountId:session.candidateAccount.id}}});
 if(!version)return error('Resume version not found.',404);
 const draft=parseResumeDraft(version);
 if(!draft)return error('Invalid saved resume.',400);
 if(!await allowCandidateAuthAttempt(new Request('http://localhost'),'resume-studio-export',session.candidateAccount.id,20,60*60*1000))return error('Export limit reached.',429);
 try {
  const style=decodeResumeStyle(draft.template);
  if(!style)return error('Invalid saved resume style.',400);
  const exportDraft={...draft,template:style.template,...(style.font==='default'?{}:{font:resumeFontOptions[style.font]})};
  const bytes=isOriginalResumeTemplate(style.template)?await renderOriginalResume(exportDraft,format):format==='pdf'?await renderResumePdf(exportDraft):renderResumeDocx(exportDraft);
  const filename='resume-v'+revision+'.'+format;
  return new Response(new Uint8Array(bytes),{headers:{...headers,'Content-Type':format==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','Content-Disposition':(format==='pdf'&&query.get('preview')==='1'?'inline':'attachment')+'; filename="'+filename+'"'}});
 }catch{return error('Export unavailable. Please try again later.',503);}
}
