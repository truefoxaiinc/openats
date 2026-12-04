import {describe,it,expect} from 'vitest';
import {hasDb} from './setup';
import {createOrg,candidate} from './fixtures';
import {db} from '@/lib/db';
import {createSchedulingLink,getSchedulingLink,bookSchedulingSlot} from '@/server/scheduling';

describe.skipIf(!hasDb)('scheduling security',()=>{
 async function fixture(){
  const {org,admin,stages}=await createOrg();
  const {opportunity}=await candidate(org.id,stages,[[0,0]]);
  const ctx={orgId:org.id,userId:admin.id,accessRole:'SUPER_ADMIN'};
  const input={opportunityId:opportunity.id,title:'Interview',durationMins:30,panelistIds:[admin.id]};
  return {org,admin,opportunity,ctx,input};
 }
 it('rejects foreign opportunity and mixed tenant panelists',async()=>{
  const a=await fixture(),b=await fixture();
  await expect(createSchedulingLink(b.ctx,a.input)).rejects.toThrow('Opportunity not found');
  await expect(createSchedulingLink(a.ctx,{...a.input,panelistIds:[a.admin.id,b.admin.id]})).rejects.toThrow();
  expect(await db.schedulingLink.count({where:{opportunityId:a.opportunity.id}})).toBe(0);
 });
 it('rejects deactivated panelists',async()=>{
  const a=await fixture();
  await db.user.update({where:{id:a.admin.id},data:{deactivatedAt:new Date()}});
  await expect(createSchedulingLink(a.ctx,a.input)).rejects.toThrow();
 });
 it('invalidates access and booking after archival',async()=>{
  const a=await fixture();
  const link=await createSchedulingLink(a.ctx,a.input);
  expect(await getSchedulingLink(link.token)).not.toBeNull();
  await db.opportunity.update({where:{id:a.opportunity.id},data:{status:'ARCHIVED'}});
  expect(await getSchedulingLink(link.token)).toBeNull();
  await expect(bookSchedulingSlot(link.token,new Date(Date.now()+86400000).toISOString())).rejects.toThrow('no longer active');
  await expect(createSchedulingLink(a.ctx,a.input)).rejects.toThrow();
  expect(await db.interview.count({where:{opportunityId:a.opportunity.id}})).toBe(0);
 });
});
