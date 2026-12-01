'use client';
import {useRef,useState} from 'react';
import {JobDescription} from '@/components/job-description';
import {textareaClass} from '@/components/form-controls';
export function JobDescriptionEditor(){
 const [value,setValue]=useState('');
 const [preview,setPreview]=useState(false);
 const ref=useRef<HTMLTextAreaElement>(null);
 function format(before:string,after='',fallback='Text'){
   const el=ref.current;if(!el)return;
   const start=el.selectionStart,end=el.selectionEnd;
   const selected=value.slice(start,end)||fallback;
   const next=value.slice(0,start)+before+selected+after+value.slice(end);
   setValue(next);requestAnimationFrame(()=>{el.focus();el.setSelectionRange(start+before.length,start+before.length+selected.length);});
 }
 return <div className="overflow-hidden rounded-field border border-line bg-surface">
 <div className="flex flex-wrap gap-1 border-b border-line p-2" role="group" aria-label="Description formatting">
 {([{label:'Heading 1',before:'\n# '},{label:'Heading 2',before:'\n## '},{label:'Heading 3',before:'\n### '},{label:'Bold',before:'**',after:'**'},{label:'Italic',before:'*',after:'*'},{label:'Underline',before:'__',after:'__'},{label:'Bullet list',before:'\n- '},{label:'Numbered list',before:'\n1. '}] as const).map(t=><button key={t.label} type="button" disabled={preview} className="rounded-field px-2 py-1 text-xs font-medium text-ink hover:bg-muted disabled:opacity-50" onClick={()=>format(t.before,'after' in t?t.after:'')}>{t.label}</button>)}
 <button type="button" aria-pressed={preview} onClick={()=>setPreview(!preview)} className="ml-auto rounded-field px-2 py-1 text-xs font-medium text-ink hover:bg-muted">{preview?'Edit':'Preview'}</button></div>
 <textarea ref={ref} name="description" aria-label="Job description" rows={12} value={value} onChange={e=>setValue(e.target.value)} className={textareaClass+(preview?' hidden':' w-full border-0')} placeholder="Describe the role, responsibilities, qualifications and benefits."/>
 {preview&&<div className="min-h-48 p-4">{value.trim()?<JobDescription description={value}/>:<p className="text-sm text-ink-3">No description entered.</p>}</div>}
 </div>;
}
