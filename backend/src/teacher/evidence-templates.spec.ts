import {EVIDENCE_TEMPLATES,validateEvidenceDocument} from './evidence-templates';
import {EVIDENCE_KINDS} from './editable.service';
describe('Fillable teacher evidence records',()=>{
 it('provides a template for all 18 checklist categories',()=>expect(EVIDENCE_TEMPLATES.map(t=>t.kind)).toEqual(EVIDENCE_KINDS));
 it.each(EVIDENCE_TEMPLATES.map(t=>[t.kind,t] as const))('validates a genuinely completed %s record',(kind,t)=>{
  const values=Object.fromEntries(t.fields.map(f=>[f.key,f.type==='date'?'2026-03-04':f.key==='maximum'?'100':'Actual teacher-entered evidence']));
  const rows=t.columns.length?[t.columns.map((_,i)=>kind==='ASSESSMENTS'&&i===1?'0':'Actual entry')]:[];
  expect(validateEvidenceDocument(kind,{status:'PREPARED',values,rows,confirmed:true}).status).toBe('PREPARED');
 });
 it('allows incomplete drafts but never counts them as prepared',()=>{
  expect(validateEvidenceDocument('IEP',{status:'DRAFT',values:{},rows:[]}).confirmed).toBe(false);
  expect(()=>validateEvidenceDocument('IEP',{status:'PREPARED',values:{},rows:[],confirmed:true})).toThrow();
 });
 it('rejects invented approval states and incomplete tables',()=>{
  expect(()=>validateEvidenceDocument('APPRAISAL',{status:'TSC_APPROVED',values:{},rows:[]})).toThrow();
  expect(()=>validateEvidenceDocument('MEETINGS',{status:'DRAFT',values:{date:'2026-02-30'},rows:[]})).toThrow();
  expect(()=>validateEvidenceDocument('ASSESSMENTS',{status:'DRAFT',values:{maximum:'100'},rows:[['L001','101','Feedback']]})).toThrow();
  expect(()=>validateEvidenceDocument('ASSESSMENTS',{status:'DRAFT',values:{},rows:Array.from({length:61},()=>['A','1','B'])})).toThrow();
 });
});
