import { describe,it,expect,vi } from 'vitest';
import { validateStudioSuggestions,optimizeStudioSections } from './resume-studio-ai';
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
