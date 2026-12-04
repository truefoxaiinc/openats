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
          expect(text.toLowerCase()).toContain(marker.toLowerCase());
        }
        expect(text).toMatch(/Experience detail 55\b/i);
        const bbox=execFileSync('pdftotext',['-bbox',filename,'-'],{encoding:'utf8',timeout:10000});
        expect(bbox).toMatch(/<page width="612(?:\.0+)?" height="792(?:\.0+)?"/);
        function x(word:string){
          const match=bbox.match(new RegExp('<word xMin="([0-9.]+)"[^>]*>'+word+'</word>','i'));
          expect(match,'Missing word '+word).not.toBeNull();
          return Number(match![1]);
        }
        // Assert physical placement, not merely the XML cell order:
        // template 2 has experience on the left and education on the right.
        if(template==='original-2'){
          expect(x('EducationContent')-x('ExperienceContent')).toBeGreaterThan(70);
          expect(x('SidebarContact')-x('Regression')).toBeGreaterThan(70);
        }
        // Templates 3 and 4 have contact/education/skills on the left,
        // while experience, summary and extra sections are on the right.
        if(template==='original-3'||template==='original-4'||template==='original-6'){
          for(const word of ['SummaryContent','ExperienceContent','ProjectContent','CertificationContent','LanguageContent']){
            expect(x(word)-x('SidebarContact'),template+' '+word).toBeGreaterThan(70);
          }
          if(template==='original-6'){
            expect(x('EducationContent')-x('SidebarContact')).toBeGreaterThan(70);
            expect(x('SkillsContent')-x('SidebarContact')).toBeGreaterThan(70);
          } else {
            expect(x('ExperienceContent')-x('EducationContent')).toBeGreaterThan(70);
            expect(x('ExperienceContent')-x('SkillsContent')).toBeGreaterThan(70);
          }
        }
      } finally {
        await rm(dir,{recursive:true,force:true});
      }
    },60000);
  }
});
