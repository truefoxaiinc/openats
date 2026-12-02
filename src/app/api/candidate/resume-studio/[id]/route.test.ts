import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/db',()=>({db:{candidateResumeDraft:{findFirst:vi.fn(),deleteMany:vi.fn()},candidateResumeDraftVersion:{findFirst:vi.fn()},$transaction:vi.fn()}}));
vi.mock('@/server/candidate-auth/guards',()=>({requireCandidateAccount:vi.fn()}));
vi.mock('@/server/candidate-auth/validation',()=>({sameOriginRequest:vi.fn()}));
import { db } from '@/lib/db';
import { requireCandidateAccount } from '@/server/candidate-auth/guards';
import { sameOriginRequest } from '@/server/candidate-auth/validation';
import { GET, PUT, DELETE } from './route';
const context={params:Promise.resolve({id:'draft-id'})};
const url='http://localhost/api/candidate/resume-studio/draft-id';
const updateMany=vi.fn(),create=vi.fn();
describe('candidate resume draft ownership',()=>{
 beforeEach(()=>{
  vi.resetAllMocks();
  vi.mocked(requireCandidateAccount).mockResolvedValue({id:'owner'} as never);
  vi.mocked(sameOriginRequest).mockResolvedValue(true);
  vi.mocked(db.$transaction).mockImplementation(async callback=>callback({candidateResumeDraft:{updateMany},candidateResumeDraftVersion:{create}} as never));
 });
 const request=()=>new Request(url,{method:'PUT',body:JSON.stringify({revision:1,title:'Resume',template:'classic',sections:[]})});
 it('scopes historical reads to the candidate',async()=>{
  vi.mocked(db.candidateResumeDraft.findFirst).mockResolvedValue(null);
  expect((await GET(new Request(url+'?revision=1'),context)).status).toBe(404);
  expect(db.candidateResumeDraft.findFirst).toHaveBeenCalledWith(expect.objectContaining({where:{id:'draft-id',candidateAccountId:'owner'}}));
  expect(db.candidateResumeDraftVersion.findFirst).not.toHaveBeenCalled();
 });
 it('rejects stale or foreign writes without creating versions',async()=>{
  updateMany.mockResolvedValue({count:0});
  expect((await PUT(request(),context)).status).toBe(409);
  expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({where:{id:'draft-id',candidateAccountId:'owner',revision:1}}));
  expect(create).not.toHaveBeenCalled();
 });
 it('appends a version after an owned revision update',async()=>{
  updateMany.mockResolvedValue({count:1});
  expect((await PUT(request(),context)).status).toBe(200);
  expect(create).toHaveBeenCalledWith({data:{draftId:'draft-id',revision:2,title:'Resume',template:'classic',sections:[]}});
 });
 it('rejects cross-origin writes',async()=>{
  vi.mocked(sameOriginRequest).mockResolvedValue(false);
  expect((await PUT(request(),context)).status).toBe(403);
  expect(db.$transaction).not.toHaveBeenCalled();
 });
 it('scopes deletion to the candidate',async()=>{
  vi.mocked(db.candidateResumeDraft.deleteMany).mockResolvedValue({count:0});
  expect((await DELETE(new Request(url,{method:'DELETE'}),context)).status).toBe(404);
  expect(db.candidateResumeDraft.deleteMany).toHaveBeenCalledWith({where:{id:'draft-id',candidateAccountId:'owner'}});
 });
});
