'use client';

import { useState } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';

type Section = {title:string;content:string};
export function ResumeStudioEditor({initial}:{initial:Section[]}) {
  const [sections,setSections] = useState(()=>initial.map((s,id)=>({...s,id})));
  const [nextId,setNextId] = useState(initial.length);
  const [template,setTemplate] = useState('classic');
  function update(id:number,key:keyof Section,value:string){setSections(rows=>rows.map(s=>s.id===id?{...s,[key]:value}:s));}
  function move(index:number,delta:number){setSections(rows=>{const target=index+delta;if(target<0||target>=rows.length)return rows;const copy=[...rows];[copy[index],copy[target]]=[copy[target],copy[index]];return copy;});}
  return <div>
    <p role="status" className="mb-4 rounded-card border border-line bg-surface p-3 text-sm text-ink-2">Editing an unsaved draft. Changes stay on this page only and do not modify your original resume or profile. Saving and AI optimization are not available yet.</p>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="space-y-3"><div className="flex items-center justify-between"><h2 className="font-semibold text-ink">Resume content</h2><button type="button" onClick={()=>{setSections(rows=>[...rows,{id:nextId,title:'',content:''}]);setNextId(n=>n+1);}} className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-2 text-sm text-ink"><Plus size={15}/> Add section</button></div>
      {sections.map((s,index)=><div key={s.id} className="rounded-card border border-line bg-surface p-4"><div className="flex items-center gap-2"><input aria-label="Section title" value={s.title} onChange={e=>update(s.id,'title',e.target.value)} maxLength={100} className="min-w-0 flex-1 rounded-field border border-line bg-canvas px-3 py-2 text-sm font-medium text-ink"/><button type="button" aria-label="Move section up" disabled={index===0} onClick={()=>move(index,-1)} className="p-2 disabled:opacity-30"><ArrowUp size={16}/></button><button type="button" aria-label="Move section down" disabled={index===sections.length-1} onClick={()=>move(index,1)} className="p-2 disabled:opacity-30"><ArrowDown size={16}/></button><button type="button" aria-label="Remove section" onClick={()=>setSections(rows=>rows.filter(row=>row.id!==s.id))} className="p-2"><Trash2 size={16}/></button></div><textarea aria-label={s.title+' content'} value={s.content} onChange={e=>update(s.id,'content',e.target.value)} rows={Math.min(12,Math.max(3,s.content.split('\n').length+1))} className="mt-3 w-full rounded-field border border-line bg-canvas p-3 text-sm text-ink"/></div>)}
      </section>
      <section className="min-w-0 rounded-card border border-line bg-muted p-4"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold text-ink">Live preview</h2><select aria-label="Resume template" value={template} onChange={e=>setTemplate(e.target.value)} className="rounded-field border border-line bg-surface p-2 text-sm text-ink"><option value="classic">Classic</option><option value="modern">Modern</option></select></div><div className={'mx-auto min-h-[600px] max-w-[794px] break-words bg-white p-6 text-black shadow-sm sm:p-9 '+(template==='classic'?'font-serif':'font-sans')}>{sections.filter(s=>s.content.trim()).map(s=><section key={s.id} className="mb-5"><h3 className="border-b border-neutral-300 pb-1 text-xs font-bold uppercase tracking-wide">{s.title}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-5">{s.content}</p></section>)}</div></section>
    </div>
  </div>;
}
