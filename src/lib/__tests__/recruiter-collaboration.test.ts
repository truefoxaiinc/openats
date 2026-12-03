import {describe,it,expect} from 'vitest';
import {canCollaborate,comparisonIds} from '../recruiter-collaboration';
describe('recruiter collaboration',()=>{
 it('allows recruiter roles only',()=>{for(const r of ['ADMIN','SUPER_ADMIN','TEAM_MEMBER']) expect(canCollaborate(r)).toBe(true);for(const r of ['INTERVIEWER','LIMITED_TEAM_MEMBER','unknown','']) expect(canCollaborate(r)).toBe(false);});
 it('accepts two to four unique ids',()=>{expect(comparisonIds('a,b')).toEqual(['a','b']);expect(comparisonIds('a,b,c,d')).toHaveLength(4);});
 it('rejects invalid, duplicate or oversized selections',()=>{for(const v of ['','a','a,a','a,b,c,d,e','a,../b','a,'+'b'.repeat(101)]) expect(comparisonIds(v)).toEqual([]);});
});
