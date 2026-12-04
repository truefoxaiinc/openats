import {describe,it,expect,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {hasDb} from './setup';
import {createOrg} from './fixtures';
import {db} from '@/lib/db';
import {validateRecruiterIdentity} from '@/server/session-user';
const jar=vi.hoisted(()=>new Map<string,string>());
vi.mock('next/headers',()=>({cookies:async()=>({get:(key:string)=>jar.has(key)?{value:jar.get(key)}:undefined,set:(key:string,value:string)=>jar.set(key,value),delete:(key:string)=>jar.delete(key)})}));
vi.mock('@/server/request-origin',()=>({requestOrigin:async()=>({https:true,origin:'https://example.test'})}));
import {createCandidateSession,getCandidateSession,revokeCandidateSession,CANDIDATE_SESSION_COOKIE} from '@/server/candidate-auth/session';
describe.skipIf(!hasDb)('session security',()=>{
 it('refreshes role and rejects foreign tenants and deactivated accounts',async()=>{
  const {org,admin}=await createOrg();
  expect((await validateRecruiterIdentity(admin.id,org.id))?.accessRole).toBe('SUPER_ADMIN');
  expect(await validateRecruiterIdentity(admin.id,'foreign')).toBeNull();
  await db.user.update({where:{id:admin.id},data:{accessRole:'INTERVIEWER'}});
  expect((await validateRecruiterIdentity(admin.id,org.id))?.accessRole).toBe('INTERVIEWER');
  await db.user.update({where:{id:admin.id},data:{deactivatedAt:new Date()}});
  expect(await validateRecruiterIdentity(admin.id,org.id)).toBeNull();
 });
 it('rejects replay of replaced and logged-out candidate tokens',async()=>{
  jar.clear();
  const account=await db.candidateAccount.create({data:{email:randomUUID()+'@example.test',name:'Session test'}});
  await createCandidateSession(account.id);
  const old=jar.get(CANDIDATE_SESSION_COOKIE)!;
  expect((await getCandidateSession())?.candidateAccount.id).toBe(account.id);
  await createCandidateSession(account.id);
  const current=jar.get(CANDIDATE_SESSION_COOKIE)!;
  expect(current).not.toBe(old);
  jar.set(CANDIDATE_SESSION_COOKIE,old);
  expect(await getCandidateSession()).toBeNull();
  jar.set(CANDIDATE_SESSION_COOKIE,current);
  await revokeCandidateSession();
  expect(jar.has(CANDIDATE_SESSION_COOKIE)).toBe(false);
  jar.set(CANDIDATE_SESSION_COOKIE,current);
  expect(await getCandidateSession()).toBeNull();
  jar.clear();
 });
});
