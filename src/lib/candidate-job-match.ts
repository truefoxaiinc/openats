// Candidate-facing evidence only. Never expose internal recruiter evaluation criteria.
export function publicJobDescription(content:unknown):string {
 return content && typeof content==='object' && 'description' in content && typeof content.description==='string'?content.description:'';
}
const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
const unique=(items:string[])=>[...new Map(items.filter(s=>s.trim()).map(s=>[normalize(s),s.trim()])).values()];
export function mentionsSkill(text:string,skill:string):boolean {
 const hay=normalize(text),needle=normalize(skill);
 if(!needle)return false;
 let i=hay.indexOf(needle);
 while(i>=0){
  if(!/[\p{L}\p{N}_+#]/u.test(hay[i-1]??'')&&!/[\p{L}\p{N}_+#]/u.test(hay[i+needle.length]??''))return true;
  i=hay.indexOf(needle,i+1);
 }
 return false;
}
// Only explicit public skill lists are treated as requirements, not arbitrary prose.
export function publicRequiredSkills(description:string):string[] {
 const lines=description.replace(/<[^>]*>/g,' ').split(/\r?\n/);
 const result:string[]=[];
 for(const line of lines){
  const match=line.trim().match(/^(?:#{1,6}\s*|[-*]\s*)?(?:\*\*)?(?:required skills|technical skills required|must-have skills)(?:\*\*)?\s*:\s*(.*)$/i);
  if(match)result.push(...match[1].split(/[,;|]/).map(s=>s.trim()).filter(s=>s.length>0&&s.length<=80));
 }
 return unique(result).slice(0,50);
}
export function candidateJobMatch(skills:string[],job:{title:string;content:unknown}){
 const description=publicJobDescription(job.content);
 const known=unique(skills);
 const required=publicRequiredSkills(description);
 const matched=required.filter(s=>known.some(k=>normalize(k)===normalize(s)));
 const missing=required.filter(s=>!matched.includes(s));
 const hits=known.filter(s=>mentionsSkill(job.title+' '+description.replace(/<[^>]*>/g,' '),s));
 return {hits,matched,missing,score:known.length&&required.length?Math.round(100*matched.length/required.length):null};
}
export function compareCandidateMatches(a:ReturnType<typeof candidateJobMatch>,b:ReturnType<typeof candidateJobMatch>){
 return (b.score??-1)-(a.score??-1)||b.hits.length-a.hits.length;
}
