import {describe,it,expect} from 'vitest';
import {hasDb} from './setup';
import {createOrg,candidate} from './fixtures';
import {db} from '@/lib/db';
import {scheduleInterview,rescheduleInterview,setInterviewState} from '@/server/interviews';
describe.skipIf(!hasDb)('interview management',()=>{
 async function fixture(){
  const {org,admin,stages}=await createOrg();
  const {opportunity}=await candidate(org.id,stages,[[0,0]]);
  const ctx={orgId:org.id,userId:admin.id,accessRole:'SUPER_ADMIN' as const};
  const input={opportunityId:opportunity.id,title:'Interview',startAt:new Date(Date.now()+86400000),durationMins:60,panelistIds:[admin.id]};
  return {ctx,input,admin,opportunity};
 }
 it('rejects foreign panelists and unauthorized roles',async()=>{
  const a=await fixture(),b=await fixture();
  await expect(scheduleInterview(a.ctx,{...a.input,panelistIds:[b.admin.id]})).rejects.toThrow('Invalid interviewer');
  await expect(scheduleInterview({...a.ctx,accessRole:'INTERVIEWER'},a.input)).rejects.toThrow('Forbidden');
 });
 it('rejects overlapping interviews and permits adjacent slots',async()=>{
  const a=await fixture();
  const first=await scheduleInterview(a.ctx,a.input);
  await expect(scheduleInterview(a.ctx,a.input)).rejects.toThrow('conflicts');
  const next=new Date(a.input.startAt.getTime()+3600000);
  const second=await scheduleInterview(a.ctx,{...a.input,startAt:next});
  await expect(rescheduleInterview(a.ctx,second.id,a.input.startAt,60,a.input.panelistIds)).rejects.toThrow('conflicts');
  await setInterviewState(a.ctx,first.id,'CANCELED');
  const updated=await rescheduleInterview(a.ctx,second.id,a.input.startAt,60,a.input.panelistIds);
  expect(updated.startAt).toEqual(a.input.startAt);
  await expect(setInterviewState(a.ctx,first.id,'COMPLETED')).rejects.toThrow('Invalid interview state');
 });
 it('rejects inactive applications',async()=>{
  const a=await fixture();
  await db.opportunity.update({where:{id:a.opportunity.id},data:{status:'ARCHIVED'}});
  await expect(scheduleInterview(a.ctx,a.input)).rejects.toThrow('Opportunity not found');
 });
});
