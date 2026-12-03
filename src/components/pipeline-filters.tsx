'use client';

import { useMemo } from 'react';
import { Dropdown } from '@/components/dropdown';
import { usePipelineNav } from '@/components/pipeline-nav';

export function PipelineFilters({
  postingGroups,
  clients,
}: {
  /** The rail's groups: the Posting dropdown lists the same postings, by title. */
  postingGroups: { label: string | null; postings: { id: string; title: string }[] }[];
  clients: { id: string; name: string }[];
}) {
  const nav = usePipelineNav();
  const postings = useMemo(
    () => postingGroups.flatMap((g) => g.postings).sort((a, b) => a.title.localeCompare(b.title)),
    [postingGroups],
  );

  return (
    <>
      <Dropdown label="Application source" value={nav.input.source ?? ''} allLabel="All sources" options={[{value:'portal',label:'Candidate portal'},{value:'other',label:'Other sources'}]} onSelect={value=>nav.go({source:value})}/>
      <form key={nav.input.evidence ?? ''} className="flex items-center gap-1" onSubmit={e=>{e.preventDefault();nav.go({evidence:String(new FormData(e.currentTarget).get('evidence')??'').trim()});}}>
        <input name="evidence" aria-label="Resume evidence" placeholder="Skill or experience text" maxLength={120} defaultValue={nav.input.evidence??''} className="w-40 rounded-field border border-line bg-surface px-2 py-2 text-sm"/>
        <button type="submit" className="rounded-field border border-line px-2 py-2 text-sm">Search</button>
      </form>
      <Dropdown label="Screening" value={nav.input.screening??''} allLabel="All evaluations" options={[{value:'pending',label:'Not evaluated'},{value:'reviewed',label:'Evaluated'},{value:'50',label:'Match ≥ 50%'},{value:'75',label:'Match ≥ 75%'},{value:'90',label:'Match ≥ 90%'}]} onSelect={value=>nav.go({screening:value})}/>
      {clients.length > 0 ? (
        <Dropdown
          label="Client"
          value={nav.input.client ?? ''}
          allLabel="All clients"
          options={clients.map((c) => ({ value: c.id, label: c.name }))}
          // A client change resets the posting.
          onSelect={(value) => nav.go({ client: value, posting: '' })}
        />
      ) : null}
      <Dropdown
        label="Posting"
        value={nav.input.posting ?? ''}
        allLabel="All postings"
        options={postings.map((p) => ({ value: p.id, label: p.title }))}
        onSelect={(value) => nav.go({ posting: value })}
      />
    </>
  );
}
