'use client';
import {useActionState} from 'react';
import {rescheduleInterviewAction,type FormState} from '@/app/(app)/actions';
import {Field,inputClass,btnPrimary,surface} from '@/components/form-controls';
export function InterviewReschedule({id,startAt,durationMins,people,selected}:{id:string;startAt:string;durationMins:number;people:{id:string;name:string}[];selected:string[]}){
 const [state,action,pending]=useActionState<FormState,FormData>(rescheduleInterviewAction.bind(null,id),undefined);
 return <details className={surface+' mt-4 p-5'}><summary className="cursor-pointer text-sm font-medium">Reschedule interview</summary><form action={action} className="mt-4 grid gap-3"><Field label="New date and time (UTC)"><input name="startAt" type="datetime-local" required defaultValue={startAt.slice(0,16)} className={inputClass}/></Field><Field label="Duration (minutes)"><input name="durationMins" type="number" min={15} max={480} required defaultValue={durationMins} className={inputClass}/></Field><Field label="Interviewers"><div className="flex flex-wrap gap-3">{people.map(p=><label key={p.id} className="text-sm"><input type="checkbox" name="panelistIds" value={p.id} defaultChecked={selected.includes(p.id)}/> {p.name}</label>)}</div></Field>{state?.error&&<p role="alert" className="text-sm text-critical">{state.error}</p>}<button disabled={pending} className={btnPrimary}>{pending?'Saving…':'Save schedule'}</button></form></details>;
}
