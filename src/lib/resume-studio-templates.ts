export const resumeTemplates = {
 classic:{label:'Classic',font:'Noto Serif',size:11,heading:12,color:'202020',margin:18},
 modern:{label:'Modern',font:'Noto Sans',size:10.5,heading:13,color:'23465B',margin:18},
 executive:{label:'Executive',font:'Noto Serif',size:11,heading:14,color:'263B50',margin:22},
 graduate:{label:'Graduate',font:'Noto Sans',size:10.5,heading:12,color:'284B40',margin:16},
} as const;
export type ResumeTemplate = keyof typeof resumeTemplates;
export function isResumeTemplate(value:unknown):value is ResumeTemplate {
 return typeof value==='string' && Object.prototype.hasOwnProperty.call(resumeTemplates,value);
}
