import { describe,it,expect } from 'vitest';
import { isProfileSection,parseProfileEntry } from './candidate-profile-fields';
describe('structured profile validation',()=>{
 it('rejects unknown and inherited section keys',()=>{expect(isProfileSection('__proto__')).toBe(false);expect(isProfileSection('candidateAccount')).toBe(false);});
 it('requires actual entry data',()=>{expect(parseProfileEntry('experience',{company:'A'})).toBeNull();});
 it('rejects invalid dates and reversed ranges',()=>{expect(parseProfileEntry('education',{institution:'A',startDate:'2025-02-30'})).toBeNull();expect(parseProfileEntry('education',{institution:'A',startDate:'2025-01-01',endDate:'2024-01-01'})).toBeNull();});
 it('rejects unsafe credential links',()=>{expect(parseProfileEntry('certifications',{name:'A',credentialUrl:'javascript:alert(1)'})).toBeNull();});
 it('does not accept ownership overrides',()=>{expect(parseProfileEntry('skills',{name:'TypeScript',candidateProfileId:'other'})).not.toHaveProperty('candidateProfileId');});
});
