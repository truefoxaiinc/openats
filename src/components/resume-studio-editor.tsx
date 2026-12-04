'use client';

import { useEffect, useState } from 'react';
import { resumeTemplates, originalResumeFiles, resumeFontOptions, defaultResumeTemplate, decodeResumeStyle, encodeResumeStyle, isOriginalResumeTemplate, type ResumeTemplate, type ResumeFont, type OriginalResumeTemplate } from '@/lib/resume-studio-templates';
import { OriginalResumeThumbnail } from '@/components/original-resume-thumbnail';
import { Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';

type Section = {title:string;content:string};
export function ResumeStudioEditor({initial,targetJob}:{initial:Section[];targetJob?:{id:string;title:string}}) {
  const [sections,setSections] = useState(()=>initial.map((s,id)=>({...s,id})));
  const [nextId,setNextId] = useState(initial.length);
  const [template,setTemplate] = useState<ResumeTemplate>(defaultResumeTemplate);
  const [font,setFont] = useState<ResumeFont>('default');
  const [drafts,setDrafts] = useState<{id:string;revision:number;versions:{title:string}[]}[]>([]);
  const [active,setActive] = useState<{id:string;revision:number}|null>(null);
  const [history,setHistory] = useState<{revision:number;title:string;createdAt:string}[]>([]);
  const [title,setTitle] = useState('Untitled resume');
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [dirty,setDirty] = useState(false);
  const [suggestions,setSuggestions] = useState<{index:number;original:string;suggested:string;advice:string;sectionId:number}[]>([]);
  const [pdfPreview,setPdfPreview] = useState('');
  const [loadedRevision,setLoadedRevision] = useState<number|null>(null);
  useEffect(()=>()=>{if(pdfPreview)URL.revokeObjectURL(pdfPreview);},[pdfPreview]);
  async function exportResume(format:'pdf'|'docx',preview=false) {
    if(!active||!loadedRevision||dirty)return;
    setBusy(true);setMessage('');
    try {
      const response=await fetch('/api/candidate/resume-studio/'+encodeURIComponent(active.id)+'/export?revision='+loadedRevision+'&format='+format,{cache:'no-store'});
      if(!response.ok)throw new Error((await response.json()).error||'Export failed.');
      const url=URL.createObjectURL(await response.blob());
      if(preview)setPdfPreview(url);
      else {const a=document.createElement('a');a.href=url;a.download='resume-v'+loadedRevision+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}
    }catch(e){setMessage(e instanceof Error?e.message:'Export failed.');}finally{setBusy(false);}
  }
  const [consent,setConsent] = useState(false);
  async function optimize(mode:'analyze'|'build'='analyze') {
    if(!active || dirty || !consent || loadedRevision!==active.revision) return;
    setBusy(true);setMessage('');setSuggestions([]);
    try {
      const data=await api('/api/candidate/resume-studio/'+encodeURIComponent(active.id)+'/optimize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:active.revision,consent:true,mode,jobId:targetJob?.id})});
      setSuggestions(data.suggestions.map((s:{index:number;original:string;suggested:string;advice:string})=>({...s,sectionId:sections[s.index]?.id})).filter((s:{sectionId:number;original:string})=>sections.some(row=>row.id===s.sectionId&&row.content===s.original)));
      setMessage(data.suggestions.length?(mode==='build'?'AI draft ready. Review the proposed changes before applying.':'Review AI suggestions before saving.'):'No improvements suggested.');
    } catch(e){setMessage(e instanceof Error?e.message:'AI optimization failed.');} finally{setBusy(false);setConsent(false);}
  }
  async function api(url:string, options?:RequestInit) {
    const response = await fetch(url,{...options,cache:'no-store'});
    const data = response.status===204 ? null : await response.json();
    if (!response.ok) throw new Error(data?.error || 'Unable to access resume drafts.');
    return data;
  }
  async function refresh() {
    const data = await api('/api/candidate/resume-studio');
    setDrafts(data.drafts);
  }
  useEffect(()=>{void refresh().catch(()=>setMessage('Unable to load saved resumes.'));},[]);
  function reset() {
    setPdfPreview('');setLoadedRevision(null);setSuggestions([]);setConsent(false);setActive(null);setHistory([]);setTitle('Untitled resume');setTemplate(defaultResumeTemplate);setFont('default');
    setSections(initial.map((s,id)=>({...s,id})));setNextId(initial.length);setDirty(false);
  }
  async function load(id:string,revision?:number) {
    if(dirty && !window.confirm('Discard unsaved changes?')) return;
    setBusy(true);setMessage('');
    try {
      const data=await api('/api/candidate/resume-studio/'+encodeURIComponent(id)+(revision?'?revision='+revision:''));
      setSuggestions([]);setConsent(false);
      setPdfPreview('');setLoadedRevision(data.version.revision);
      const rows:Section[]=data.version.sections;
      setSections(rows.map((s,id)=>({...s,id})));setNextId(rows.length);
      const savedStyle=decodeResumeStyle(data.version.template);
      setTitle(data.version.title);setTemplate(savedStyle?.template??defaultResumeTemplate);setFont(savedStyle?.font??'default');
      setActive({id:data.draft.id,revision:data.draft.revision});setHistory(data.draft.versions);
      setDirty(false);
      setMessage(revision && revision!==data.draft.revision?'Historical version loaded. Save to create a new version.':'Resume loaded.');
    } catch(e){setMessage(e instanceof Error?e.message:'Unable to load resume.');} finally{setBusy(false);}
  }
  async function save() {
    setBusy(true);setMessage('');
    try {
      const data=await api('/api/candidate/resume-studio'+(active?'/'+encodeURIComponent(active.id):''),{method:active?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title,template:encodeResumeStyle(template,font),sections:sections.map(({title,content})=>({title,content})),revision:active?.revision})});
      setPdfPreview('');setLoadedRevision(data.draft.revision);setSuggestions([]);setConsent(false);setActive(data.draft);setDirty(false);setMessage('Resume saved.');
      const detail=await api('/api/candidate/resume-studio/'+encodeURIComponent(data.draft.id));
      setHistory(detail.draft.versions);await refresh();
    } catch(e){setMessage(e instanceof Error?e.message:'Unable to save resume.');} finally{setBusy(false);}
  }
  async function removeDraft() {
    if(!active || !window.confirm('Delete this saved resume and all its versions?')) return;
    setBusy(true);setMessage('');
    try {await api('/api/candidate/resume-studio/'+encodeURIComponent(active.id),{method:'DELETE'});reset();await refresh();setMessage('Resume deleted.');}
    catch(e){setMessage(e instanceof Error?e.message:'Unable to delete resume.');} finally{setBusy(false);}
  }
  function update(id:number,key:keyof Section,value:string){setDirty(true);setSections(rows=>rows.map(s=>s.id===id?{...s,[key]:value}:s));}
  function move(index:number,delta:number){setDirty(true);setSections(rows=>{const target=index+delta;if(target<0||target>=rows.length)return rows;const copy=[...rows];[copy[index],copy[target]]=[copy[target],copy[index]];return copy;});}
  return <fieldset disabled={busy} className="min-w-0">
    <div className="mb-4 space-y-3 rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-3">
        <select aria-label="Saved resumes" value={active?.id??''} onChange={e=>{if(e.target.value)void load(e.target.value);else if(!dirty||window.confirm('Discard unsaved changes?'))reset();}} className="rounded-field border border-line bg-canvas p-2 text-sm text-ink"><option value="">New resume from profile</option>{drafts.map(d=><option key={d.id} value={d.id}>{d.versions[0]?.title??'Resume'}</option>)}</select>
        <button type="button" onClick={()=>{if(!dirty||window.confirm('Discard unsaved changes?')){reset();setMessage('New draft from profile snapshot. Saved resumes are unchanged.');}}} className="rounded-field border border-line px-3 py-2 text-sm text-ink">New from profile</button>
        <input aria-label="Resume name" maxLength={100} value={title} onChange={e=>{setTitle(e.target.value);setDirty(true);}} className="rounded-field border border-line bg-canvas p-2 text-sm text-ink"/>
        <button type="button" onClick={()=>void save()} className="rounded-field border border-line bg-canvas px-4 py-2 text-sm font-medium text-ink">Save resume</button>
        {active&&<button type="button" onClick={()=>void removeDraft()} className="rounded-field border border-line px-3 py-2 text-sm text-ink">Delete resume</button>}
        {active&&<select aria-label="Version history" value="" onChange={e=>{if(e.target.value)void load(active.id,Number(e.target.value));}} className="rounded-field border border-line bg-canvas p-2 text-sm text-ink"><option value="">Version history</option>{history.map(v=><option key={v.revision} value={v.revision}>Version {v.revision} — {new Date(v.createdAt).toLocaleDateString()}</option>)}</select>}
      </div>
      <div className="flex flex-wrap gap-2">{(["pdf","docx"] as const).map(format=><button key={format} type="button" disabled={!active||dirty} onClick={()=>void exportResume(format)} className="rounded-field border border-line px-3 py-2 text-sm text-ink disabled:opacity-40">Download {format.toUpperCase()}</button>)}<button type="button" disabled={!active||dirty} onClick={()=>void exportResume("pdf",true)} className="rounded-field border border-line px-3 py-2 text-sm text-ink disabled:opacity-40">Preview saved PDF</button></div>
      <p role="status" className="text-sm text-ink-2">{message || (dirty?'Unsaved changes':active?'Saved resume':'New draft')} · Original resume and profile are unchanged.</p>
    </div>
    <section className="mb-4 rounded-card border border-line bg-surface p-4">
      <h2 className="font-semibold text-ink">Choose a resume template</h2>
      <p className="mb-3 text-sm text-ink-2">Choose a design. Uploaded Word templates show their source layout with personal text hidden. Save and preview the generated PDF to check your own resume.</p>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm font-medium text-ink">Font style
          <select aria-label="Resume font style" value={font} disabled={!isOriginalResumeTemplate(template)} onChange={e=>{setFont(e.target.value as ResumeFont);setDirty(true);setPdfPreview('');}} className="rounded-field border border-line bg-canvas p-2 text-sm text-ink">{Object.entries(resumeFontOptions).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
        </label>
        <p className="rounded-field border border-line bg-white px-4 py-2 text-base text-black" style={{fontFamily:font==='default'?resumeTemplates[template].font:resumeFontOptions[font]}}>Aa Bb Cc 123 · {font==='default'?resumeTemplates[template].font:resumeFontOptions[font]}</p>
      </div>
      {!isOriginalResumeTemplate(template)&&<p className="mb-3 text-sm text-ink-2">This saved version uses a legacy template. Select an uploaded design to change its font.</p>}
      <div role="group" aria-label="Resume templates" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {(Object.keys(originalResumeFiles) as OriginalResumeTemplate[]).map(key=><button key={key} type="button" aria-pressed={template===key} onClick={()=>{if(template!==key){setTemplate(key);setDirty(true);setPdfPreview('');}}} className={'rounded-card border p-3 text-left focus-visible:outline focus-visible:outline-2 '+(template===key?'border-current bg-muted text-ink':'border-line bg-canvas text-ink')}>
          <div className="mb-2 aspect-[8.5/11] overflow-hidden bg-white shadow-sm"><OriginalResumeThumbnail template={key}/></div>
          <span className="block text-sm font-medium">{resumeTemplates[key].label}</span><span className="text-xs text-ink-2">{template===key?'Selected':'Select template'}</span>
        </button>)}
      </div>
    </section>
    <section className="mb-4 space-y-3 rounded-card border border-line bg-surface p-4">
      <h2 className="font-semibold text-ink">AI resume builder &amp; analysis</h2>{targetJob&&<p className="text-sm text-ink-2">Target role: {targetJob.title}. Analysis includes the public job description.</p>}
      <p className="text-sm text-ink-2">Save your latest resume first. Analyze provides source-based suggestions. Build with AI rewrites eligible summary, experience and project descriptions into professional wording. Verify every claim before applying; AI can make mistakes. Contact sections are excluded by title, but other sections may contain personal information.</p>
      <label className="flex items-start gap-2 text-sm text-ink-2"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I agree to send eligible saved resume sections to the configured AI provider for this analysis or AI build.</label>
      <button type="button" disabled={!active||dirty||!consent||busy||loadedRevision!==active.revision} onClick={()=>void optimize()} className="rounded-field border border-line px-4 py-2 text-sm font-medium text-ink disabled:opacity-40">{busy?'Working…':'Analyze saved resume'}</button>
      <button type="button" disabled={!active||dirty||!consent||busy||loadedRevision!==active.revision} onClick={()=>void optimize('build')} className="ml-2 rounded-field border border-line bg-canvas px-4 py-2 text-sm font-medium text-ink disabled:opacity-40">Build resume with AI</button>
      {!!suggestions.length&&<div className="flex flex-wrap items-center gap-2"><p className="text-sm text-ink-2">Review the original and proposed content below. Applying changes updates only your unsaved draft.</p><button type="button" disabled={suggestions.some(s=>!s.suggested.trim()||!sections.some(row=>row.id===s.sectionId&&row.content===s.original))} onClick={()=>{if(!window.confirm('Have you reviewed every proposed change and verified all facts?'))return;setSections(rows=>rows.map(row=>{const s=suggestions.find(item=>item.sectionId===row.id&&item.original===row.content);return s?{...row,content:s.suggested}:row;}));setSuggestions([]);setDirty(true);setPdfPreview('');setMessage('AI changes applied. Save the resume to create a new version.');}} className="rounded-field border border-line px-3 py-2 text-sm font-medium text-ink disabled:opacity-40">Apply all reviewed changes</button><button type="button" onClick={()=>setSuggestions([])} className="rounded-field border border-line px-3 py-2 text-sm text-ink">Discard suggestions</button></div>}
      {suggestions.map(s=>{
        const row=sections.find(row=>row.id===s.sectionId);
        const stale=!row||row.content!==s.original;
        return <article key={s.sectionId} className="space-y-3 rounded-card border border-line bg-canvas p-3">
          <h3 className="font-medium text-ink">{row?.title??'Removed section'}</h3>
          <p className="text-sm text-ink-2">{s.advice}</p>
          <div className="grid gap-3 md:grid-cols-2"><div><p className="mb-1 text-xs text-ink-3">Original</p><p className="whitespace-pre-wrap break-words text-sm text-ink">{s.original}</p></div><label className="text-xs text-ink-3">Suggested / edit before accepting<textarea value={s.suggested} maxLength={20000} rows={6} onChange={e=>setSuggestions(items=>items.map(item=>item.sectionId===s.sectionId?{...item,suggested:e.target.value}:item))} className="mt-1 w-full rounded-field border border-line bg-surface p-2 text-sm text-ink"/></label></div>
          {stale&&<p className="text-sm text-ink-2">Section changed. Reject this suggestion and analyze the latest saved version.</p>}
          <div className="flex gap-2"><button type="button" disabled={stale} onClick={()=>{update(s.sectionId,'content',s.suggested);setSuggestions(items=>items.filter(item=>item.sectionId!==s.sectionId));setMessage('Suggestion applied to unsaved draft. Save to create a version.');}} className="rounded-field border border-line px-3 py-2 text-sm text-ink disabled:opacity-40">Accept</button><button type="button" onClick={()=>setSuggestions(items=>items.filter(item=>item.sectionId!==s.sectionId))} className="rounded-field border border-line px-3 py-2 text-sm text-ink">Reject</button></div>
        </article>;
      })}
    </section>
    {pdfPreview&&!dirty&&<section className="mb-4 rounded-card border border-line bg-surface p-3"><div className="flex justify-between"><h2 className="font-medium text-ink">Saved PDF preview</h2><button type="button" onClick={()=>setPdfPreview('')} className="text-sm underline">Close</button></div><iframe title="Saved resume PDF" src={pdfPreview} className="mt-2 h-[75vh] w-full"/></section>}
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="space-y-3"><div className="flex items-center justify-between"><h2 className="font-semibold text-ink">Resume content</h2><button type="button" onClick={()=>{setDirty(true);setSections(rows=>[...rows,{id:nextId,title:'',content:''}]);setNextId(n=>n+1);}} className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-2 text-sm text-ink"><Plus size={15}/> Add section</button></div>
      {sections.map((s,index)=><div key={s.id} className="rounded-card border border-line bg-surface p-4"><div className="flex items-center gap-2"><input aria-label="Section title" value={s.title} onChange={e=>update(s.id,'title',e.target.value)} maxLength={100} className="min-w-0 flex-1 rounded-field border border-line bg-canvas px-3 py-2 text-sm font-medium text-ink"/><button type="button" aria-label="Move section up" disabled={index===0} onClick={()=>move(index,-1)} className="p-2 disabled:opacity-30"><ArrowUp size={16}/></button><button type="button" aria-label="Move section down" disabled={index===sections.length-1} onClick={()=>move(index,1)} className="p-2 disabled:opacity-30"><ArrowDown size={16}/></button><button type="button" aria-label="Remove section" onClick={()=>{setDirty(true);setSections(rows=>rows.filter(row=>row.id!==s.id));}} className="p-2"><Trash2 size={16}/></button></div><textarea aria-label={s.title+' content'} value={s.content} onChange={e=>update(s.id,'content',e.target.value)} rows={Math.min(12,Math.max(3,s.content.split('\n').length+1))} className="mt-3 w-full rounded-field border border-line bg-canvas p-3 text-sm text-ink"/></div>)}
      </section>
      <section className="min-w-0 rounded-card border border-line bg-muted p-4"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold text-ink">{isOriginalResumeTemplate(template)?'Rendered resume preview':'Draft preview'}</h2><select aria-label="Resume template" value={template} onChange={e=>{setTemplate(e.target.value as OriginalResumeTemplate);setDirty(true);setPdfPreview('');}} className="rounded-field border border-line bg-surface p-2 text-sm text-ink">{!isOriginalResumeTemplate(template)&&<option value={template} disabled>{resumeTemplates[template].label} (saved legacy version)</option>}{(Object.keys(originalResumeFiles) as OriginalResumeTemplate[]).map(key=><option key={key} value={key}>{resumeTemplates[key].label}</option>)}</select></div>{isOriginalResumeTemplate(template)?<div className="space-y-3"><div className="mx-auto max-w-[360px] overflow-hidden shadow-sm"><OriginalResumeThumbnail template={template}/></div><p className="text-sm text-ink-2">Source design preview, with original text hidden. Save your draft and render a PDF to see your own resume in the selected design.</p><button type="button" disabled={!active||dirty} onClick={()=>void exportResume('pdf',true)} className="rounded-field border border-line bg-surface px-4 py-2 text-sm font-medium text-ink disabled:opacity-40">Preview saved PDF</button></div>:<div className={'mx-auto aspect-[8.5/11] max-w-[816px] break-words bg-white p-6 text-black shadow-sm sm:p-9 '+(template==='classic'||template==='executive'?'font-serif':'font-sans')} style={{fontFamily:resumeTemplates[template].font+', serif',padding:resumeTemplates[template].margin+'mm',fontSize:resumeTemplates[template].size+'pt'}}>{sections.filter(s=>s.content.trim()).map(s=><section key={s.id} className="mb-5"><h3 style={{color:"#"+resumeTemplates[template].color,fontSize:resumeTemplates[template].heading+"pt"}} className="border-b border-neutral-300 pb-1 font-bold">{s.title}</h3><p className="mt-2 whitespace-pre-wrap leading-relaxed">{s.content}</p></section>)}</div>}</section>
    </div>
  </fieldset>;
}
