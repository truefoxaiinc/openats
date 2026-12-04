import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/server/candidate-auth/service',()=>({loginCandidate:vi.fn()}));
vi.mock('@/server/candidate-auth/rate-limit',()=>({allowCandidateAuthAttempt:vi.fn()}));
import { loginCandidate } from '@/server/candidate-auth/service';
import { allowCandidateAuthAttempt } from '@/server/candidate-auth/rate-limit';
import { POST } from './route';
function request(body:unknown, origin='http://localhost:3000') {
 return new Request('http://localhost:3000/api/candidate-auth/login',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
}
const valid={email:'candidate@example.test',password:'test password',rememberMe:true};
describe('candidate login JSON contract',()=>{
 beforeEach(()=>{vi.resetAllMocks();vi.mocked(allowCandidateAuthAttempt).mockResolvedValue(true);});
 it('passes remember preference and returns a private JSON success',async()=>{
  vi.mocked(loginCandidate).mockResolvedValue({ok:true});
  const res=await POST(request(valid));
  expect(res.status).toBe(200);
  expect(res.headers.get('content-type')).toContain('application/json');
  expect(res.headers.get('cache-control')).toBe('private, no-store');
  expect(await res.json()).toEqual({ok:true});
  expect(loginCandidate).toHaveBeenCalledWith(valid);
 });
 it('returns JSON for invalid input and origin',async()=>{
  for(const req of [request(null),request({...valid,rememberMe:'true'})]){
   const res=await POST(req);expect(res.status).toBe(400);expect(await res.json()).toHaveProperty('error');
  }
  const res=await POST(request(valid,'https://other.example'));
  expect(res.status).toBe(403);expect(await res.json()).toHaveProperty('error');
  expect(loginCandidate).not.toHaveBeenCalled();
 });
 it('returns JSON for service failures without disclosing internal messages',async()=>{
  vi.mocked(loginCandidate).mockRejectedValue(new Error('private database error'));
  const res=await POST(request(valid));
  expect(res.status).toBe(500);
  expect(await res.json()).toEqual({error:'Unable to sign in right now.'});
 });
});
