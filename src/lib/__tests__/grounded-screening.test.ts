import {describe,it,expect} from 'vitest';
import {groundedCriterionResults,evidenceCoverage} from '../match-criteria';
const criteria=[{id:'sql',label:'SQL experience',must:true}];
const sources=['Built SQL reporting pipelines for finance.'];
const run=(answers:unknown)=>groundedCriterionResults(criteria,answers,sources);
describe('grounded screening',()=>{
 it('accepts literal evidence with normalized whitespace',()=>{expect(run([{id:'sql',score:75,evidence:'Built SQL  reporting pipelines'}])[0].score).toBe(75);});
 it('rejects fabricated evidence',()=>{expect(run([{id:'sql',score:100,evidence:'Ten years of SQL experience'}])[0]).toMatchObject({score:null,evidence:''});});
 it('rejects duplicate criterion answers',()=>{const a={id:'sql',score:75,evidence:sources[0]};expect(run([a,a])[0].score).toBeNull();});
 it('rejects invalid score and unknown ids',()=>{expect(run([{id:'sql',score:999,evidence:sources[0]}])[0].score).toBeNull();expect(run([{id:'other',score:100,evidence:sources[0]}])[0].score).toBeNull();});
 it('reports unknown evidence separately',()=>{expect(evidenceCoverage(run([]))).toBe(0);});
});
