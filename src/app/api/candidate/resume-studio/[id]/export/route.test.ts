import {beforeEach,describe,it,expect,vi} from 'vitest';
vi.mock('@/lib/db',()=>({db:{candidateResumeDraftVersion:{findFirst:vi.fn()}}}));
vi.mock('@/server/candidate-auth/session',()=>({getCandidateSession:vi.fn()}));
vi.mock('@/server/candidate-auth/rate-limit',()=>({allowCandidateAuthAttempt:vi.fn()}));
vi.mock('@/server/resume-studio-export',()=>({renderResumePdf:vi.fn(),renderResumeDocx:vi.fn()}));
import {db} from '@/lib/db';
import {getCandidateSession} from '@/server/candidate-auth/session';
import {allowCandidateAuthAttempt} from '@/server/candidate-auth/rate-limit';
import {renderResumePdf,renderResumeDocx} from '@/server/resume-studio-export';
vi.mock('@/server/resume-original-export',()=>({renderOriginalResume:vi.fn()}));
import {renderOriginalResume} from '@/server/resume-original-export';
import {GET} from './route';
const ctx={params:Promise.resolve({id:'draft'})};
const req=(query='revision=2&format=pdf')=>new Request('http://localhost/export?'+query);
describe('saved version export',()=>{
 beforeEach(()=>{vi.resetAllMocks();vi.mocked(getCandidateSession).mockResolvedValue({candidateAccount:{id:'owner'}} as never);});
 it('requires authentication',async()=>{vi.mocked(getCandidateSession).mockResolvedValue(null);expect((await GET(req(),ctx)).status).toBe(401);});
 it('rejects invalid format',async()=>{expect((await GET(req('revision=2&format=html'),ctx)).status).toBe(400);expect(db.candidateResumeDraftVersion.findFirst).not.toHaveBeenCalled();});
 it('scopes historical version to owner',async()=>{vi.mocked(db.candidateResumeDraftVersion.findFirst).mockResolvedValue(null);expect((await GET(req(),ctx)).status).toBe(404);expect(db.candidateResumeDraftVersion.findFirst).toHaveBeenCalledWith({where:{draftId:'draft',revision:2,draft:{candidateAccountId:'owner'}}});expect(renderResumePdf).not.toHaveBeenCalled();});
 it('exports a saved original template with its selected font',async()=>{
  vi.mocked(db.candidateResumeDraftVersion.findFirst).mockResolvedValue({title:'Resume',template:'original-3:noto-serif',sections:[]} as never);
  vi.mocked(allowCandidateAuthAttempt).mockResolvedValue(true);
  vi.mocked(renderOriginalResume).mockResolvedValue(Buffer.from('test'));
  expect((await GET(req('revision=2&format=docx'),ctx)).status).toBe(200);
  expect(renderOriginalResume).toHaveBeenCalledWith({title:'Resume',template:'original-3',font:'Noto Serif',sections:[]},'docx');
 });
 it('returns private attachment for owned version',async()=>{
  vi.mocked(db.candidateResumeDraftVersion.findFirst).mockResolvedValue({title:'Resume',template:'classic',sections:[]} as never);
  vi.mocked(allowCandidateAuthAttempt).mockResolvedValue(true);
  vi.mocked(renderResumeDocx).mockReturnValue(Buffer.from('test'));
  const response=await GET(req('revision=2&format=docx'),ctx);
  expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toBe('private, no-store');expect(response.headers.get('content-disposition')).toContain('attachment');
 });
});
