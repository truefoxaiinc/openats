import { describe, expect, it } from 'vitest';
import { parseResumeDraft } from './resume-studio-validation';
describe('resume studio validation',()=>{
 const valid={title:'Engineer',template:'classic',sections:[{title:'Skills',content:'TypeScript'}]};
 it('accepts bounded content and strips untrusted ownership fields',()=>expect(parseResumeDraft({...valid,candidateAccountId:'other'})).toEqual(valid));
 it('rejects invalid templates and oversized sections',()=>{
  expect(parseResumeDraft({...valid,template:'unknown'})).toBeNull();
  expect(parseResumeDraft({...valid,sections:[{title:'Skills',content:'x'.repeat(20001)}]})).toBeNull();
  expect(parseResumeDraft({...valid,sections:Array(41).fill(valid.sections[0])})).toBeNull();
 });
 it('round trips a selected font and preserves legacy templates',()=>{
  const selected={...valid,template:'original-3:noto-serif'};
  expect(parseResumeDraft(selected)).toEqual(selected);
  expect(parseResumeDraft({...valid,template:'original-3:default'})).toEqual({...valid,template:'original-3'});
  expect(parseResumeDraft({...valid,template:'classic:noto-serif'})).toBeNull();
  expect(parseResumeDraft({...valid,template:'original-3:__proto__'})).toBeNull();
  expect(parseResumeDraft({...valid,template:'original-3:noto-serif:extra'})).toBeNull();
 });
 it('rejects malformed payloads',()=>{expect(parseResumeDraft(null)).toBeNull();expect(parseResumeDraft({...valid,sections:[null]})).toBeNull();});
});
