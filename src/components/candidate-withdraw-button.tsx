'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
export function CandidateWithdrawButton({id}:{id:string}){
 const router=useRouter();const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 return <div className="mt-3"><button type="button" disabled={busy} className="rounded-field border border-line px-3 py-2 text-xs text-ink" onClick={async()=>{if(!window.confirm('Withdraw this application? You cannot apply again through this account for this posting. Scheduled interviews will be canceled in OpenATS.'))return;setBusy(true);setError('');try{const r=await fetch('/api/candidate/applications/'+encodeURIComponent(id)+'/withdraw',{method:'POST'});if(!r.ok)throw new Error();router.refresh();}catch{setError('Unable to confirm withdrawal. Refresh and try again.');}finally{setBusy(false);}}}>{busy?'Withdrawing…':'Withdraw application'}</button>{error&&<p role="alert" className="mt-2 text-xs text-ink-2">{error}</p>}</div>;
}
