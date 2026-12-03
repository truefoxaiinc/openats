import {describe,it,expect} from 'vitest';
import {pipelineFilterFor,pipelineFilterSql,countsSql} from './pipeline';
import {listKey,PIPELINE_KEYS} from '@/lib/list-client/list-key';
describe('advanced applicant filters',()=>{
 it('bounds evidence and whitelists screening',()=>{
 const f=pipelineFilterFor('org',{evidence:'x'.repeat(200),screening:'invalid'},null);
 expect(f.evidence?.length).toBe(120);expect(f.screening).toBeUndefined();
 });
 it('binds literal evidence and scopes contact to tenant',()=>{
 const f=pipelineFilterFor('org',{evidence:"SQL%_'"},null);
 const sql=pipelineFilterSql(f,'ACTIVE');
 expect(sql.text).toContain('evidence."orgId" = o."orgId"');
 expect(sql.text).not.toContain("SQL%_'");
 expect(sql.values).toContain("%SQL\\%\\_'%");
 });
 it('uses latest real job evaluation',()=>{
 const sql=pipelineFilterSql(pipelineFilterFor('org',{screening:'75'},null),'ACTIVE');
 expect(sql.text).toContain('ev."orgId" = o."orgId"');
 expect(sql.text).toContain("ev.model <> 'mock'");
 expect(sql.text).toContain('LIMIT 1');
 expect(sql.values).toContain(75);
 });
 it('counts use the same filters',()=>{expect(countsSql(pipelineFilterFor('org',{screening:'pending',evidence:'SQL'},null)).text).toContain('NOT EXISTS');});
 it('keys include both filters',()=>{expect(listKey({evidence:'SQL',screening:'75'},PIPELINE_KEYS)).toBe('evidence=SQL&screening=75');});
});
