export const resumeTemplates = {
 classic:{label:'Classic',font:'Noto Serif',size:11,heading:12,color:'202020',margin:18},
 modern:{label:'Modern',font:'Noto Sans',size:10.5,heading:13,color:'23465B',margin:18},
 executive:{label:'Executive',font:'Noto Serif',size:11,heading:14,color:'263B50',margin:22},
 graduate:{label:'Graduate',font:'Noto Sans',size:10.5,heading:12,color:'284B40',margin:16},
 'original-2':{label:'Original 2 · Two-column',font:'Aptos',size:10,heading:14,color:'404040',margin:19},
 'original-3':{label:'Original 3 · Sidebar',font:'Aptos',size:10,heading:14,color:'404040',margin:13},
 'original-4':{label:'Original 4 · Professional',font:'Book Antiqua',size:10,heading:14,color:'404040',margin:19},
 'original-6':{label:'Original 6 · Monogram',font:'Aptos',size:10,heading:14,color:'404040',margin:13},
 'original-gcc':{label:'Original · GCC CV',font:'Calibri',size:10,heading:12,color:'1F3864',margin:16},
 'original-lorem':{label:'Original · Lorem Ipsum',font:'Calibri',size:10,heading:12,color:'1F3864',margin:16},
} as const;
export const originalResumeFiles = {
 'original-2':'resume-template -2.docx',
 'original-3':'resume-template -3.docx',
 'original-4':'resume-template -4.docx',
 'original-6':'Document 6resume-template - 6.docx',
 'original-gcc':'Muhammed_Fuhad_MK_GCC_CV.docx',
 'original-lorem':'Resume_Template_Lorem_Ipsum.docx',
} as const;
export type OriginalResumeTemplate = keyof typeof originalResumeFiles;
export function isOriginalResumeTemplate(value: ResumeTemplate): value is OriginalResumeTemplate {
 return Object.prototype.hasOwnProperty.call(originalResumeFiles,value);
}
export type ResumeTemplate = keyof typeof resumeTemplates;
export function isResumeTemplate(value:unknown):value is ResumeTemplate {
 return typeof value==='string' && Object.prototype.hasOwnProperty.call(resumeTemplates,value);
}

 // Legacy template IDs remain readable for previously saved versions.
export const resumeFontOptions = {
 'default':'Original template font',
 'noto-sans':'Noto Sans',
 'noto-serif':'Noto Serif',
 'liberation-sans':'Liberation Sans',
 'liberation-serif':'Liberation Serif',
 'liberation-mono':'Liberation Mono',
} as const;
export type ResumeFont = keyof typeof resumeFontOptions;
export const defaultResumeTemplate: OriginalResumeTemplate = 'original-2';
export function decodeResumeStyle(value: unknown): {template:ResumeTemplate;font:ResumeFont}|null {
 if(typeof value!=='string') return null;
 const [template,font='default',...extra]=value.split(':');
 if(extra.length || !isResumeTemplate(template) || !Object.prototype.hasOwnProperty.call(resumeFontOptions,font)) return null;
 if(font!=='default' && !isOriginalResumeTemplate(template)) return null;
 return {template,font:font as ResumeFont};
}
export function encodeResumeStyle(template:ResumeTemplate,font:ResumeFont) {
 return font==='default'?template:template+':'+font;
}
