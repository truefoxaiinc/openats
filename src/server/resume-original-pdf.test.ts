import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { originalResumeFiles, type OriginalResumeTemplate } from '@/lib/resume-studio-templates';
import { renderOriginalResume } from './resume-original-export';

// Requires real LibreOffice and Poppler, provisioned in CI. No candidate
// records are used, and generated files are deleted after each test.
describe.skipIf(process.env.RESUME_PDF_SMOKE!=='1')('original resume PDF rendering',()=>{
  for(const template of Object.keys(originalResumeFiles) as OriginalResumeTemplate[]){
    it('renders readable content and the source page size for '+template,async()=>{
      const dir=await mkdtemp(join(tmpdir(),'openats-pdf-smoke-'));
      try {
        const pdf=await renderOriginalResume({title:'PDF smoke test',template,sections:[
          {title:'Contact information',content:'Regression Candidate\nSidebarContact'},
          {title:'Professional summary',content:'SummaryContent'},
          {title:'Experience',content:'ExperienceContent\nEmployerContent\n'+Array.from({length:55},(_,i)=>'Experience detail '+(i+1)+' with verifiable achievements.').join('\n')},
          {title:'Education',content:'EducationContent'},
          {title:'Skills',content:'SkillsContent'},
          {title:'Projects',content:'ProjectContent'},
          {title:'Certifications',content:'CertificationContent'},
          {title:'Languages',content:'LanguageContent'},
        ]},'pdf');
        const filename=join(dir,'resume.pdf');
        await writeFile(filename,pdf);
        const text=execFileSync('pdftotext',[filename,'-'],{encoding:'utf8',timeout:10000});
        for(const marker of ['Regression','Candidate','SidebarContact','SummaryContent','ExperienceContent','EducationContent','SkillsContent','ProjectContent','CertificationContent','LanguageContent']){
          expect(text).toContain(marker);
        }
        const bbox=execFileSync('pdftotext',['-bbox',filename,'-'],{encoding:'utf8',timeout:10000});
        expect(bbox).toMatch(/<page width="612(?:\.0+)?" height="792(?:\.0+)?"/);
        if(template==='original-3'||template==='original-6'){
          function x(word:string){
            const match=bbox.match(new RegExp('<word xMin="([0-9.]+)"[^>]*>'+word+'</word>'));
            expect(match,'Missing word '+word).not.toBeNull();
            return Number(match![1]);
          }
          expect(x('SummaryContent')-x('SidebarContact')).toBeGreaterThan(70);
        }
      } finally {
        await rm(dir,{recursive:true,force:true});
      }
    },60000);
  }
});
