import {describe,it,expect} from 'vitest';
import {resumeHtml,renderResumeDocx} from './resume-studio-export';
import {parseResumeDraft} from './resume-studio-validation';
import {resumeTemplates,isOriginalResumeTemplate,type ResumeTemplate} from '@/lib/resume-studio-templates';
describe('resume export',()=>{
 for(const template of (Object.keys(resumeTemplates) as ResumeTemplate[]).filter(t=>!isOriginalResumeTemplate(t))){
  it('supports '+template,()=>{
   const draft={title:'Resume',template,sections:[{title:'Skills',content:'മലയാളം 日本語 & <script>alert(1)</script>'}]};
   expect(parseResumeDraft(draft)).toEqual(draft);
   const html=resumeHtml(draft);
   expect(html).toContain('size:letter');
   expect(html).not.toContain('<script>');
   expect(html).toContain('മലയാളം 日本語');
   const docx=renderResumeDocx(draft);
   expect(docx.readUInt32LE(0)).toBe(0x04034b50);
   expect(docx.readUInt32LE(docx.length-22)).toBe(0x06054b50);
   expect(docx.toString('utf8')).toContain('മലയാളം 日本語 &amp; &lt;script&gt;');
   expect(docx.toString('utf8')).toContain('w:w="12240" w:h="15840"');
  });
 }
 it('rejects unknown templates',()=>expect(parseResumeDraft({title:'Resume',template:'__proto__',sections:[]})).toBeNull());
});
