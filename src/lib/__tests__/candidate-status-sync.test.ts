import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
const read=(p:string)=>readFileSync(p,'utf8');
describe('candidate status sync contracts',()=>{
 it('selects stage types rather than internal stage names for timeline',()=>{const s=read('src/app/candidate/applications/page.tsx');expect(s).toContain('toStage: { select: { orgId: true, type: true } }');expect(s).toContain('t.toStage.orgId===opp.orgId');});
 it('requires ownership and same origin for withdrawal',()=>{const s=read('src/app/api/candidate/applications/[id]/withdraw/route.ts');expect(s).toContain('candidateAccountId:account.id');expect(s).toContain('sameOriginRequest(request)');expect(s).toContain("isolationLevel:'Serializable'");});
 it('guards recruiter transitions',()=>{const s=read('src/server/opportunities.ts');expect(s.match(/Application withdrawn/g)).toHaveLength(3);});
});
