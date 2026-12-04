import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { originalResumeFiles, type OriginalResumeTemplate } from '@/lib/resume-studio-templates';
import { parseResumeDraft } from './resume-studio-validation';
import { renderOriginalResume } from './resume-original-export';

describe('original resume DOCX export', () => {
  for (const template of Object.keys(originalResumeFiles) as OriginalResumeTemplate[]) {
    it('renders only candidate content for ' + template, async () => {
      const draft = { title: 'Test resume', template, sections: [
        { title: 'Contact information', content: 'Regression Candidate\ncandidate@example.invalid' },
        { title: 'Professional summary', content: 'Summary & <markup>' },
        { title: 'Experience', content: 'Experience entry' },
        { title: 'Education', content: 'Education entry' },
        { title: 'Skills', content: 'Skills entry' },
        { title: 'Custom section', content: 'Custom entry മലയാളം' },
      ] };
      expect(parseResumeDraft(draft)).toEqual(draft);
      const bytes = await renderOriginalResume({...draft,font:'Noto Serif'}, 'docx');
      const result = JSON.parse(execFileSync(process.env.RESUME_PYTHON_PATH || (process.platform === 'win32' ? 'python' : 'python3'), ['-c', [
        'import sys,io,zipfile,json,xml.etree.ElementTree as E',
        'z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))',
        'w="{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"',
        'r=E.fromstring(z.read("word/document.xml"))',
        's=r.find(".//"+w+"pgSz")',
        'print(json.dumps({"text":[x.text for x in r.iter(w+"t")],"width":s.get(w+"w"),"height":s.get(w+"h"),"parts":z.namelist(),"fills":[e.get(w+"fill") for e in r.iter(w+"shd")],"fonts":[[e.get(w+"ascii"),e.get(w+"hAnsi")] for e in r.iter(w+"rFonts")],"paragraphBorders":len(list(r.iter(w+"pBdr"))),"ruledText":["".join(t.text or "" for t in p.iter(w+"t")) for p in r.iter(w+"p") if p.find("./"+w+"pPr/"+w+"pBdr/"+w+"bottom") is not None],"boldRuledText":["".join(t.text or "" for t in p.iter(w+"t")) for p in r.iter(w+"p") if p.find("./"+w+"pPr/"+w+"pBdr/"+w+"bottom") is not None and p.find("./"+w+"r/"+w+"rPr/"+w+"b") is not None],"cellBorders":len(list(r.iter(w+"tcBorders"))),"grids":[[c.get(w+"w") for c in g.findall(w+"gridCol")] for g in r.iter(w+"tblGrid")]}))',
      ].join('\n')], { input: bytes, encoding: 'utf8', timeout: 10000 }));
      for (const s of draft.sections) {
        for (const line of s.content.split('\n')) expect(result.text).toContain(line);
      }
      const palette: Partial<Record<OriginalResumeTemplate,string>> = {
        'original-2':'D2EEFF','original-3':'D3CCF8','original-4':'E5D3C3','original-6':'D14140',
      };
      if (palette[template]) expect(result.fills).toContain(palette[template]);
      expect(result.fonts.length).toBeGreaterThan(0);
      expect(result.fonts.every((fonts: string[]) => fonts[0]==='Noto Serif' && fonts[1]==='Noto Serif')).toBe(true);
      expect(result.parts).toContain('word/styles.xml');
      expect(result.parts).toContain('word/theme/theme1.xml');
      expect(result.parts).toContain('word/fontTable.xml');
      for (const section of draft.sections.slice(1)) {
        expect(result.boldRuledText).toContain(section.title);
        expect(result.ruledText).toContain(section.content.split('\n').at(-1));
      }
      expect(result.paragraphBorders).toBeGreaterThanOrEqual(10);
      if (template==='original-3'||template==='original-4'||template==='original-6') {
        expect(result.cellBorders).toBeGreaterThan(0);
      }
      if (template==='original-4') expect(result.grids).toContainEqual(['216','3294','216','6175']);
      if (template==='original-6') expect(result.grids).toContainEqual(['2497','867','686','810','90','1710','3691']);
      if (template==='original-2') expect(result.grids).toContainEqual(['3360','3360','3360']);
      expect(result.width).toBe('12240');
      expect(result.height).toBe('15840');
      expect(result.parts.every((p: string) => ['[Content_Types].xml','_rels/.rels','word/document.xml','word/_rels/document.xml.rels','word/styles.xml','word/theme/theme1.xml','word/fontTable.xml'].includes(p))).toBe(true);
    }, 30000);
  }
});
