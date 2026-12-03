import { beforeEach,describe,expect,it,vi } from 'vitest';
vi.mock('@/lib/db',()=>({db:{$transaction:vi.fn()}}));
vi.mock('@/server/candidate-auth/session',()=>({getCandidateSession:vi.fn()}));
vi.mock('@/server/candidate-auth/validation',()=>({sameOriginRequest:vi.fn()}));
import { db } from '@/lib/db';
import { getCandidateSession } from '@/server/candidate-auth/session';
import { sameOriginRequest } from '@/server/candidate-auth/validation';
import { POST } from './route';
const findUnique=vi.fn(),updateMany=vi.fn(),deleteMany=vi.fn(),findFirst=vi.fn(),review=vi.fn();
const request=(action:unknown)=>new Request('http://localhost/api/candidate/profile/entries',{method:'POST',body:JSON.stringify({section:'skills',action,id:'foreign',values:{name:'TypeScript'},candidateAccountId:'foreign-owner'})});
describe('candidate profile ownership',()=>{
 beforeEach(()=>{
 vi.resetAllMocks();
 vi.mocked(sameOriginRequest).mockResolvedValue(true);
 vi.mocked(getCandidateSession).mockResolvedValue({candidateAccount:{id:'owner'}} as never);
 findUnique.mockResolvedValue({id:'owned-profile'});
 updateMany.mockResolvedValue({count:0});deleteMany.mockResolvedValue({count:0});findFirst.mockResolvedValue(null);
 vi.mocked(db.$transaction).mockImplementation(async callback=>callback({candidateProfile:{findUnique},candidateSkill:{updateMany,deleteMany,findFirst},candidateProfileFieldReview:{updateMany:review,deleteMany:review,upsert:review}} as never));
 });
 it('rejects unauthenticated requests',async()=>{vi.mocked(getCandidateSession).mockResolvedValue(null);expect((await POST(request('delete'))).status).toBe(401);expect(db.$transaction).not.toHaveBeenCalled();});
 it('rejects cross-origin requests',async()=>{vi.mocked(sameOriginRequest).mockResolvedValue(false);expect((await POST(request('delete'))).status).toBe(403);expect(db.$transaction).not.toHaveBeenCalled();});
 it('rejects non-string actions',async()=>{expect((await POST(request(['delete']))).status).toBe(400);expect(db.$transaction).not.toHaveBeenCalled();});
 it.each(['update','delete','confirm'])('scopes %s to the authenticated profile',async action=>{
 expect((await POST(request(action))).status).toBe(404);
 expect(findUnique).toHaveBeenCalledWith({where:{candidateAccountId:'owner'}});
 const delegate=action==='update'?updateMany:action==='delete'?deleteMany:findFirst;
 expect(delegate).toHaveBeenCalledWith(expect.objectContaining({where:{id:'foreign',candidateProfileId:'owned-profile'}}));
 expect(review).not.toHaveBeenCalled();
 });
});
