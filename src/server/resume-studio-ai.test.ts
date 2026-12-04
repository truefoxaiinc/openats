import { describe,it,expect,vi } from 'vitest';
import { validateStudioSuggestions,optimizeStudioSections,validateStudioBuild,studioBuildLines,buildStudioSections } from './resume-studio-ai';
import { resumeParserConfig } from './resume-parse/config';
const sections=[{title:'Experience',content:'Engineer at Acme\nBuilt TypeScript tools'}];
describe('studio AI output',()=>{
 it('accepts only source lines',()=>expect(validateStudioSuggestions({suggestions:[{index:0,suggested:'Built TypeScript tools\nEngineer at Acme',advice:'Improve ordering'}]},sections)?.[0].original).toBe(sections[0].content));
 it('rejects invented achievements and duplicate lines',()=>{
  for(const suggested of ['Managed 50 engineers','Engineer at Acme\nEngineer at Acme','Built TypeScript tools in 2025']) expect(validateStudioSuggestions({suggestions:[{index:0,suggested,advice:'Review'}]},sections)).toBeNull();
 });
 it('rejects invalid indices and malformed output',()=>{
  expect(validateStudioSuggestions({suggestions:[{index:1,suggested:'x',advice:'x'}]},sections)).toBeNull();
  expect(validateStudioSuggestions(null,sections)).toBeNull();
 });
 it('uses configured provider without following redirects and rejects invented output',async()=>{
  const cfg=resumeParserConfig({RESUME_PARSER_API_KEY:'test',RESUME_PARSER_BASE_URL:'https://openrouter.ai/api/v1',RESUME_PARSER_MODEL:'test-model'});
  if(cfg.state!=='on') throw new Error('configuration');
  const fetcher=vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({suggestions:[{index:0,suggested:'Invented claim',advice:'x'}]})}}]})));
  await expect(optimizeStudioSections(cfg,sections,fetcher)).rejects.toThrow('invalid_output');
  expect(fetcher).toHaveBeenCalledWith('https://openrouter.ai/api/v1/chat/completions',expect.objectContaining({redirect:'error'}));
 });
});

describe('AI resume build',()=>{
 const source='Maintained production Linux services and improved deployment reliability through automated checks for 12 applications.';
 const rewrite='Improved deployment reliability for 12 applications by maintaining production Linux services and automating checks.';
 const draft=[
  {title:'Contact information',content:'Private Candidate\nprivate@example.invalid'},
  {title:'Experience',content:'Backend Engineer\nEmployer\n2024-01-01 – Present\n'+source+'\n\nSecond job\nSecond employer'},
  {title:'Education',content:'Degree at University'},
 ];
 const edit={sectionIndex:1,lineIndex:3,source,rewrite,reason:'Clarify impact'};
 it('limits AI input to narrative evidence and preserves entry boundaries',()=>{
  expect(studioBuildLines(draft)).toEqual([{sectionIndex:1,lineIndex:3,sectionTitle:'Experience',source}]);
  const result=validateStudioBuild({edits:[edit]},draft);
  expect(result).toEqual([{index:1,original:draft[1].content,suggested:draft[1].content.replace(source,rewrite),advice:'Clarify impact'}]);
 });
 it('rejects changed numeric claims, fabricated evidence, noneligible fields and duplicates',()=>{
  for(const edits of [[{...edit,rewrite:rewrite.replace('12','50')}],[{...edit,source:'Not in profile'}],[{...edit,sectionIndex:0,lineIndex:0}],[{...edit,lineIndex:1}],[{...edit,rewrite:rewrite+'\nNew credential'}],[edit,edit]]){
   expect(validateStudioBuild({edits},draft)).toBeNull();
  }
 });
 it('uses configured AI provider and omits contact and education fields',async()=>{
  const cfg=resumeParserConfig({RESUME_PARSER_API_KEY:'test',RESUME_PARSER_BASE_URL:'https://openrouter.ai/api/v1',RESUME_PARSER_MODEL:'test-model'});
  if(cfg.state!=='on')throw new Error('configuration');
  const fetcher=vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({edits:[edit]})}}]})));
  expect(await buildStudioSections(cfg,draft,fetcher)).toHaveLength(1);
  const body=JSON.parse(String(fetcher.mock.calls[0][1]?.body));
  const input=body.messages[1].content;
  expect(input).toContain(source);
  expect(input).not.toContain('private@example.invalid');
  expect(input).not.toContain('Degree at University');
  expect(body.provider.data_collection).toBe('deny');
 });
});
