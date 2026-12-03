import {describe,it,expect} from 'vitest';
import {pipelineFilterFor,pipelineFilterSql} from './pipeline';
import {listKey,PIPELINE_KEYS} from '@/lib/list-client/list-key';
describe('pipeline applicant source',()=>{
 it('whitelists source values',()=>{expect(pipelineFilterFor('org',{source:'invalid'},null).source).toBeUndefined();});
 it('uses actual application relation and tenant scope',()=>{
 const f=pipelineFilterFor('tenant',{source:'portal'},null);
 const sql=pipelineFilterSql(f,'ACTIVE');
 expect(sql.text).toContain('EXISTS (SELECT 1 FROM "CandidateApplication"');
 expect(sql.text).toContain('ca."postingId" = o."postingId"');
 expect(sql.values).toContain('tenant');
 });
 it('excludes linked applications in other sources',()=>{expect(pipelineFilterSql(pipelineFilterFor('org',{source:'other'},null),'ACTIVE').text).toContain('NOT (EXISTS');});
 it('keeps source in canonical cache key',()=>{expect(listKey({source:'portal'},PIPELINE_KEYS)).toBe('source=portal');});
});
