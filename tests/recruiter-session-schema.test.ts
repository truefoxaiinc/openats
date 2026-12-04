import {describe,it,expect} from 'vitest';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {db} from '@/lib/db';
import {hasDb} from './setup';
import {createOrg} from './fixtures';

const hash=()=>createHash('sha256').update(randomBytes(32)).digest('hex');
describe.skipIf(!hasDb)('recruiter session registry schema',()=>{
 it('supports multiple sessions and isolates ownership during revocation',async()=>{
  const a=await createOrg(), b=await createOrg();
  const expiresAt=new Date(Date.now()+3600000);
  const first=await db.recruiterSession.create({data:{userId:a.admin.id,tokenHash:hash(),expiresAt}});
  const second=await db.recruiterSession.create({data:{userId:a.admin.id,tokenHash:hash(),expiresAt}});
  const other=await db.recruiterSession.create({data:{userId:b.admin.id,tokenHash:hash(),expiresAt}});
  expect(first.revokedAt).toBeNull();
  expect(first.lastSeenAt).toBeInstanceOf(Date);
  expect(await db.recruiterSession.updateMany({where:{userId:a.admin.id,revokedAt:null},data:{revokedAt:new Date()}})).toEqual({count:2});
  expect((await db.recruiterSession.findUniqueOrThrow({where:{id:second.id}})).revokedAt).not.toBeNull();
  expect((await db.recruiterSession.findUniqueOrThrow({where:{id:other.id}})).revokedAt).toBeNull();
 });
 it('rejects duplicate hashes, missing owners, malformed hashes and invalid expiry',async()=>{
  const {admin}=await createOrg();
  const data={userId:admin.id,tokenHash:hash(),expiresAt:new Date(Date.now()+3600000)};
  await db.recruiterSession.create({data});
  await expect(db.recruiterSession.create({data})).rejects.toMatchObject({code:'P2002'});
  await expect(db.recruiterSession.create({data:{...data,userId:randomUUID(),tokenHash:hash()}})).rejects.toMatchObject({code:'P2003'});
  await expect(db.recruiterSession.create({data:{...data,tokenHash:'x'.repeat(64)}})).rejects.toThrow();
  await expect(db.recruiterSession.create({data:{...data,tokenHash:hash(),expiresAt:new Date(0)}})).rejects.toThrow();
 });
 it('cascades session deletion when its owning user is deleted',async()=>{
  const {org}=await createOrg();
  const user=await db.user.create({data:{orgId:org.id,email:randomUUID()+'@example.test',name:'Session owner'}});
  const session=await db.recruiterSession.create({data:{userId:user.id,tokenHash:hash(),expiresAt:new Date(Date.now()+3600000)}});
  await db.user.delete({where:{id:user.id}});
  expect(await db.recruiterSession.findUnique({where:{id:session.id}})).toBeNull();
 });
});
