export const profileSections = {
 experience: {required:['company','title'], optional:['employmentType','location','startDate','endDate','description','responsibilities','achievements','isCurrent']},
 education: {required:['institution'], optional:['degree','fieldOfStudy','location','startDate','endDate','description','gradeGpa']},
 skills: {required:['name'], optional:['category','proficiency','yearsExperience']},
 projects: {required:['name'], optional:['role','description','technologies','url','startDate','endDate']},
 certifications: {required:['name'], optional:['issuer','credentialId','credentialUrl','issuedAt','expiresAt']},
 languages: {required:['name'], optional:['proficiency']},
} as const;
export type ProfileSection = keyof typeof profileSections;
export function isProfileSection(v: unknown): v is ProfileSection {
 return typeof v === 'string' && Object.prototype.hasOwnProperty.call(profileSections,v);
}
export function parseProfileEntry(section: ProfileSection, raw: unknown): Record<string, string | number | boolean | Date | string[] | null> | null {
 if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
 const input = raw as Record<string,unknown>;
 const spec = profileSections[section];
 const data: Record<string,string|number|boolean|Date|string[]|null> = {};
 for (const key of [...spec.required,...spec.optional]) {
  const v = input[key];
  if (key === 'isCurrent') { if (v !== undefined && typeof v !== 'boolean') return null; data[key]=v===true; continue; }
  if (key === 'technologies') { if (!Array.isArray(v) || v.length>50 || v.some(x=>typeof x!=='string'||!x.trim()||x.length>100)) return null; data[key]=v.map(x=>x.trim()); continue; }
  if (key === 'yearsExperience') { if(v==null||v==='') data[key]=null; else if(typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=100)data[key]=v; else return null; continue; }
  if(v!=null && typeof v!=='string') return null;
  const s=typeof v==='string'?v.trim():'';
  if(!s){if((spec.required as readonly string[]).includes(key))return null;data[key]=null;continue;}
  if(s.length>(['description','responsibilities','achievements'].includes(key)?10000:500))return null;
  if(['startDate','endDate','issuedAt','expiresAt'].includes(key)){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;
   const d=new Date(s+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==s)return null;data[key]=d;
  }else{if(['url','credentialUrl'].includes(key)){try{const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password)return null;}catch{return null;}}data[key]=s;}
 }
 if(data.isCurrent) data.endDate=null;
 for(const [a,b] of [['startDate','endDate'],['issuedAt','expiresAt']]){const start=data[a],end=data[b];if(start instanceof Date&&end instanceof Date&&start>end)return null;}
 return data;
}
