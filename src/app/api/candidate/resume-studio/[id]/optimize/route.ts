import { publicJobDescription } from '@/lib/candidate-job-match';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCandidateSession } from '@/server/candidate-auth/session';
import { sameOriginRequest } from '@/server/candidate-auth/validation';
import { allowCandidateAuthAttempt } from '@/server/candidate-auth/rate-limit';
import { resumeParserConfig } from '@/server/resume-parse/config';
import { parseResumeDraft } from '@/server/resume-studio-validation';
import { optimizeStudioSections, buildStudioSections, studioBuildLines } from '@/server/resume-studio-ai';
export const maxDuration=90;
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
  if(!await sameOriginRequest(request)) return reply({error:'Invalid request origin.'},403);
  const session=await getCandidateSession();
  if(!session) return reply({error:'Sign in required.'},401);
  const {id}=await params;
  const body=await request.json().catch(()=>null);
  if(body?.consent!==true || !Number.isSafeInteger(body?.revision) || body.revision<1 || body.revision>=2147483647) return reply({error:'Consent and saved revision required.'},400);
  if(body.mode!==undefined&&body.mode!=='analyze'&&body.mode!=='build')return reply({error:'Invalid AI resume mode.'},400);
  const version=await db.candidateResumeDraftVersion.findFirst({where:{draftId:id,revision:body.revision,draft:{candidateAccountId:session.candidateAccount.id,revision:body.revision}}});
  if(!version) return reply({error:'Current saved resume not found.'},404);
  const draft=parseResumeDraft(version);
  if(!draft) return reply({error:'Invalid saved resume.'},400);
  if(body.jobId!==undefined&&(typeof body.jobId!=='string'||!body.jobId||body.jobId.length>100))return reply({error:'Invalid target job.'},400);
  const job=body.jobId?await db.posting.findFirst({where:{id:body.jobId,state:'PUBLISHED',org:{slug:{not:{startsWith:'sample-'}}}},select:{title:true,content:true}}):null;
  if(body.jobId&&!job)return reply({error:'Published target job not found.'},404);
  const targetJob=job?{title:job.title,description:publicJobDescription(job.content)}:undefined;
  const cfg=resumeParserConfig();
  if(cfg.state!=='on'||cfg.dailyLimit===0||cfg.globalDailyLimit===0) return reply({error:'AI optimization is unavailable.'},503);
  if(cfg.thirdParty&&!cfg.baseUrl.startsWith('https://')) return reply({error:'AI provider requires HTTPS.'},503);
  // Use a fixed synthetic request to make the existing atomic throttle account-only,
  // rather than allowing changes to forwarded IP headers to bypass the quota.
  if(!await allowCandidateAuthAttempt(new Request('http://localhost'),'resume-studio-ai',session.candidateAccount.id,5,60*60*1000)) return reply({error:'AI request limit reached. Try again later.'},429);
  const indexed=draft.sections.map((section,index)=>({section,index})).filter(({section})=>section.content.trim()&&!/contact|personal|address|phone|email/i.test(section.title));
  if(!indexed.length) return reply({error:'No eligible resume sections.'},400);
  const sections=indexed.map(x=>x.section);
  const lines=body.mode==='build'?studioBuildLines(sections):null;
  if(lines&&!lines.length)return reply({error:'Add a professional summary or detailed experience/project descriptions before building with AI.'},400);
  const input=lines?(targetJob?{lines,targetJob}:{lines}):(targetJob?{sections,targetJob}:sections);
  if(Buffer.byteLength(JSON.stringify(input),'utf8')>cfg.maxChars) return reply({error:'Resume exceeds the configured AI input limit.'},413);
  try {
    const suggestions=body.mode==='build'?await buildStudioSections(cfg,sections,fetch,targetJob):await (targetJob?optimizeStudioSections(cfg,sections,fetch,targetJob):optimizeStudioSections(cfg,sections));
    return reply({revision:version.revision,suggestions:suggestions.map(s=>({...s,index:indexed[s.index].index}))});
  } catch {
    return reply({error:'AI optimization could not produce safe suggestions. Your resume is unchanged.'},502);
  }
}
