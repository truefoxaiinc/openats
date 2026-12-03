import {describe,it,expect} from 'vitest';
import {candidateJobMatch,mentionsSkill,publicRequiredSkills,compareCandidateMatches} from './candidate-job-match';
describe('candidate job matching',()=>{
 it('uses explicit public requirements and deduplicates',()=>{
 const result=candidateJobMatch(['typescript','TypeScript'],{title:'Developer',content:{description:'Required skills: TypeScript, SQL, sql'}});
 expect(result.score).toBe(50);expect(result.matched).toEqual(['TypeScript']);expect(result.missing).toEqual(['sql']);
 });
 it('does not invent requirements from prose',()=>{expect(candidateJobMatch(['SQL'],{title:'Engineer',content:{description:'SQL is optional'}}).score).toBeNull();});
 it('avoids substring matches',()=>{expect(mentionsSkill('JavaScript C++','Java')).toBe(false);expect(mentionsSkill('C++','C')).toBe(false);expect(mentionsSkill('Use C++ daily','C++')).toBe(true);});
 it('does not score empty profiles',()=>{expect(candidateJobMatch([],{title:'Engineer',content:{description:'Required skills: SQL'}}).score).toBeNull();});
 it('reads only explicit lists',()=>{expect(publicRequiredSkills('Benefits: SQL training\nRequired skills: SQL; Python')).toEqual(['SQL','Python']);});
 it('ranks higher coverage first',()=>{const job={title:'Engineer',content:{description:'Required skills: SQL, Python'}};expect(compareCandidateMatches(candidateJobMatch(['SQL'],job),candidateJobMatch(['SQL','Python'],job))).toBeGreaterThan(0);});
});
