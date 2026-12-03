'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { profileSections, type ProfileSection } from '@/lib/candidate-profile-fields';
type Entry={id:string; values:Record<string,string>; pending:boolean};
const label=(key:string)=>key.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase());
const dates=['startDate','endDate','issuedAt','expiresAt'];
export function CandidateProfileSection({section,entries}:{section:ProfileSection;entries:Entry[]}){
 const router=useRouter();
 const [editing,setEditing]=useState<string|null>(null);
 const [values,setValues]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const spec=profileSections[section];
 const fields=[...spec.required,...spec.optional];
 function edit(entry?:Entry){setEditing(entry?.id??'');setValues(entry?.values??{});setError('');}
 async function mutate(action:string,id?:string){
 if(busy)return;
 setBusy(true);setError('');
 try{
 const payload=Object.fromEntries(fields.map(key=>[key,key==='isCurrent'?values[key]==='true':key==='technologies'?(values[key]??'').split(',').map(x=>x.trim()).filter(Boolean):key==='yearsExperience'?(values[key]?Number(values[key]):null):values[key]??'']));
 const response=await fetch('/api/candidate/profile/entries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({section,action,id,values:payload})});
 const result=await response.json();
 if(!response.ok)throw new Error(result.error||'Unable to save.');
 setEditing(null);router.refresh();
 }catch(e){setError(e instanceof Error?e.message:'Unable to save.');}finally{setBusy(false);}
 }
 return <section id={section} className="scroll-mt-6 rounded-card border border-line bg-surface p-5 sm:p-6">
 <div className="flex items-center justify-between gap-3"><h2 className="text-base font-semibold text-ink">{label(section)} <span className="text-sm font-normal text-ink-3">{entries.length}</span></h2><button type="button" disabled={busy||editing!==null} onClick={()=>edit()} className="rounded-full border border-line px-4 py-2 text-sm text-ink">Add</button></div>
 {error&&<p role="alert" className="mt-3 text-sm text-ink">{error}</p>}
 {!entries.length&&editing===null&&<p className="mt-3 text-sm text-ink-3">No entries added yet.</p>}
 <div className="divide-y divide-line">{entries.map(entry=><article key={entry.id} className="py-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold text-ink">{spec.required.map(k=>entry.values[k]).join(' · ')}</h3><div className="flex flex-wrap gap-3 text-sm text-ink">{entry.pending&&<button disabled={busy||editing!==null} onClick={()=>void mutate('confirm',entry.id)}>Confirm extracted data</button>}<button disabled={busy||editing!==null} onClick={()=>edit(entry)}>Edit</button><button disabled={busy||editing!==null} onClick={()=>{if(window.confirm('Delete this profile entry?'))void mutate('delete',entry.id);}}>Delete</button></div></div>{entry.pending&&<p className="mt-1 text-xs text-ink-3">AI extracted · Review required</p>}{spec.optional.map(key=>entry.values[key]&&entry.values[key]!=='false'?<p key={key} className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-2">{label(key)}: {entry.values[key]==='true'?'Yes':entry.values[key]}</p>:null)}</article>)}</div>
 {editing!==null&&<form className="mt-4 grid gap-3 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();void mutate(editing?'update':'create',editing||undefined);}}>
 {fields.map(key=><label key={key} className="grid gap-1 text-sm text-ink">{label(key)}{key==='isCurrent'?<input type="checkbox" checked={values[key]==='true'} onChange={e=>setValues(v=>({...v,[key]:String(e.target.checked)}))}/>:['description','responsibilities','achievements'].includes(key)?<textarea className="rounded-field border border-line bg-surface p-2" value={values[key]??''} onChange={e=>setValues(v=>({...v,[key]:e.target.value}))}/>:<input className="rounded-field border border-line bg-surface p-2" type={dates.includes(key)?'date':key==='yearsExperience'?'number':'text'} required={(spec.required as readonly string[]).includes(key)} value={values[key]??''} onChange={e=>setValues(v=>({...v,[key]:e.target.value}))}/>}</label>)}
 <div className="flex gap-3 sm:col-span-2"><button disabled={busy} className="rounded-full bg-ink px-4 py-2 text-sm text-white" type="submit">Save</button><button disabled={busy} type="button" onClick={()=>setEditing(null)} className="text-sm text-ink">Cancel</button></div></form>}
 </section>;
}
