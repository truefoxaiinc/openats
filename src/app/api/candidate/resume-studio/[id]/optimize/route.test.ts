import { beforeEach,describe,it,expect,vi } from 'vitest';
vi.mock('@/lib/db',()=>({db:{candidateResumeDraftVersion:{findFirst:vi.fn()},posting:{findFirst:vi.fn()}}}));
vi.mock('@/server/candidate-auth/session',()=>({getCandidateSession:vi.fn()}));
vi.mock('@/server/candidate-auth/validation',()=>({sameOriginRequest:vi.fn()}));
vi.mock('@/server/candidate-auth/rate-limit',()=>({allowCandidateAuthAttempt:vi.fn()}));
vi.mock('@/server/resume-studio-ai',async(importOriginal)=>({...await importOriginal<typeof import('@/server/resume-studio-ai')>(),optimizeStudioSections:vi.fn(),buildStudioSections:vi.fn()}));
import { db } from '@/lib/db';
import { getCandidateSession } from '@/server/candidate-auth/session';
import { sameOriginRequest } from '@/server/candidate-auth/validation';
import { optimizeStudioSections,buildStudioSections } from '@/server/resume-studio-ai';
import { POST } from './route';
const context={params:Promise.resolve({id:'draft'})};
const req=(consent=true)=>new Request('http://localhost/api/candidate/resume-studio/draft/optimize',{method:'POST',body:JSON.stringify({revision:1,consent})});
describe('studio optimization authorization',()=>{
 beforeEach(()=>{vi.resetAllMocks();vi.mocked(sameOriginRequest).mockResolvedValue(true);vi.mocked(getCandidateSession).mockResolvedValue({candidateAccount:{id:'owner'}} as never);});
 it('requires authentication',async()=>{vi.mocked(getCandidateSession).mockResolvedValue(null);expect((await POST(req(),context)).status).toBe(401);expect(optimizeStudioSections).not.toHaveBeenCalled();});
 it('rejects invalid AI modes before loading a draft',async()=>{
  const request=new Request('http://localhost/optimize',{method:'POST',body:JSON.stringify({revision:1,consent:true,mode:'unknown'})});
  expect((await POST(request,context)).status).toBe(400);
  expect(db.candidateResumeDraftVersion.findFirst).not.toHaveBeenCalled();
  expect(buildStudioSections).not.toHaveBeenCalled();
 });
 it('requires consent',async()=>{expect((await POST(req(false),context)).status).toBe(400);expect(db.candidateResumeDraftVersion.findFirst).not.toHaveBeenCalled();});
 it('rejects foreign or stale versions before AI calls',async()=>{
  vi.mocked(db.candidateResumeDraftVersion.findFirst).mockResolvedValue(null);
  expect((await POST(req(),context)).status).toBe(404);
  expect(db.candidateResumeDraftVersion.findFirst).toHaveBeenCalledWith({where:{draftId:'draft',revision:1,draft:{candidateAccountId:'owner',revision:1}}});
  expect(optimizeStudioSections).not.toHaveBeenCalled();
 });
 it('rejects unavailable job targets before AI calls',async()=>{
 vi.mocked(db.candidateResumeDraftVersion.findFirst).mockResolvedValue({title:'Resume',template:'classic',sections:[],revision:1} as never);
 vi.mocked(db.posting.findFirst).mockResolvedValue(null);
 const request=new Request('http://localhost/optimize',{method:'POST',body:JSON.stringify({revision:1,consent:true,jobId:'closed'})});
 expect((await POST(request,context)).status).toBe(404);
 expect(db.posting.findFirst).toHaveBeenCalledWith({where:{id:'closed',state:'PUBLISHED',org:{slug:{not:{startsWith:'sample-'}}}},select:{title:true,content:true}});
 expect(optimizeStudioSections).not.toHaveBeenCalled();
 });
 it('rejects cross-origin requests',async()=>{vi.mocked(sameOriginRequest).mockResolvedValue(false);expect((await POST(req(),context)).status).toBe(403);expect(optimizeStudioSections).not.toHaveBeenCalled();});
});
