import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import fs from 'node:fs';
import ts from 'typescript';
import {workspaceAction,patientWorkspaceAction,workspaceContext,allowed,plans} from '../base44/shared/healthivoWorkspace.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const a={id:'u-a',email:'a@example.invalid',role:'user'},b={id:'u-b',email:'b@example.invalid',role:'user'},doctor={id:'doctor-a',email:'doctor-a@example.invalid',role:'user'},recep={id:'recep-a',email:'recep-a@example.invalid',role:'user'},finance={id:'fin-a',email:'fin-a@example.invalid',role:'user'},patient={id:'patient-a',email:'patient-a@example.invalid',role:'user'};
let seq=0;
const data={HealthivoTenant:[{id:'ta',name:'Clínica A',status:'active',workspace_mode:'ready',plan_code:'agenda'},{id:'tb',name:'Clínica B',status:'active',workspace_mode:'ready',plan_code:'agenda'}],HealthivoMembership:[
{id:'ma',user_id:a.id,email:a.email,tenant_id:'ta',role:'owner',status:'active'},
{id:'mb',user_id:b.id,email:b.email,tenant_id:'tb',role:'owner',status:'active'},
{id:'mp',user_id:doctor.id,email:doctor.email,tenant_id:'ta',role:'professional',status:'active'},
{id:'mr',user_id:recep.id,email:recep.email,tenant_id:'ta',role:'reception',status:'active'},
{id:'mf',user_id:finance.id,email:finance.email,tenant_id:'ta',role:'finance',status:'active'}],
HealthivoWorkspaceLock:[{id:'lock-a',tenant_id:'ta',nonce:'init',until_ms:0},{id:'lock-b',tenant_id:'tb',nonce:'init',until_ms:0}],HealthivoWorkspaceRecord:[],HealthivoWorkspaceAccess:[],HealthivoWorkspaceAudit:[]};
const matches=(row,q)=>Object.entries(q).every(([k,v])=>v&&typeof v==='object'?Object.entries(v).every(([op,x])=>op==='$lte'?row[k]<=x:op==='$lt'?row[k]<x:op==='$gte'?row[k]>=x:false):row[k]===v);
const db=new Proxy({}, {get(_,k){if(!Object.hasOwn(data,k))throw Error('Forbidden legacy repository: '+k);const table=data[k];return {
 filter:async(q,sort,limit=100,skip=0)=>structuredClone(table.filter(r=>matches(r,q)).sort((a,b)=>sort?.startsWith('-')?(b.seq||0)-(a.seq||0):(a.seq||0)-(b.seq||0)).slice(skip,skip+limit)),
 get:async id=>{const row=table.find(x=>x.id===id);if(!row)throw Object.assign(Error(),{status:404});return structuredClone(row)},
 create:async v=>{let r={...structuredClone(v),id:'rec-'+(++seq),seq};table.push(r);return structuredClone(r)},
 update:async(id,v)=>{const r=table.find(x=>x.id===id);if(!r)throw Error();Object.assign(r,structuredClone(v));return structuredClone(r)},
 updateMany:async(q,v)=>{let n=0;for(const r of table.filter(x=>matches(x,q))){Object.assign(r,v.$set);n++}return {updated:n}}
}}});
const call=(u,action,opts={})=>workspaceAction(db,u,{action,...opts},null);
const denied=async(p,status)=>assert.rejects(p,e=>e.status===status);
assert.deepEqual(Object.values(plans),[57,97,147,297,497]);
assert.equal((await call(a,'bootstrap',{tenant_id:'tb'})).clinic.id,'ta');
await denied(call({id:'platform',email:'admin@example.invalid',role:'admin'},'bootstrap'),403);
await denied(call({id:'stranger',email:a.email,role:'user'},'bootstrap'),403);
await denied(call({...a,email:'spoof@example.invalid'},'bootstrap'),403);
const pa=(await call(a,'create',{kind:'patient',data:{full_name:'Paciente fictício A',email:patient.email,tenant_id:'tb',kind:'note',actor_user_id:'evil'}})).item;
const pb=(await call(b,'create',{kind:'patient',data:{full_name:'Paciente fictício B',email:'bpatient@example.invalid'}})).item;
assert.deepEqual((await call(a,'list',{kind:'patient',tenant_id:'tb',query:{tenant_id:'tb'}})).items.map(x=>x.id),[pa.id]);
await denied(call(a,'get',{kind:'patient',record_id:pb.id}),404);
await denied(call(a,'update',{kind:'patient',record_id:pb.id,data:{full_name:'invadido'}}),404);
await denied(call(a,'create',{kind:'note',data:{patient_id:pa.id,notes:'proibido'}}),403);
await denied(call(recep,'list',{kind:'note',patient_id:pa.id}),403);
await denied(call(finance,'list',{kind:'patient'}),403);
const note=(await call(doctor,'create',{kind:'note',data:{patient_id:pa.id,notes:'Evolução fictícia'}})).item;
await denied(call(doctor,'update',{kind:'note',record_id:note.id,data:{notes:'alterar'}}),409);
await denied(call(doctor,'create',{kind:'note',data:{patient_id:pb.id,notes:'outra clínica'}}),404);
const service=(await call(a,'create',{kind:'service',data:{name:'Consulta teste',duration_minutes:60,price_cents:10000}})).item;
const start=new Date(Date.now()+3600000).toISOString();
const ap={kind:'appointment',data:{patient_id:pa.id,service_id:service.id,professional_id:'mp',start_time:start,status:'scheduled'}};
await denied(call(b,'create',ap),404);
const results=await Promise.allSettled([call(a,'create',ap),call(a,'create',ap)]);
assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
await denied(call(a,'create',ap),409);
const code=(await call(a,'invite_patient',{record_id:pa.id})).code;
assert.ok(code.length===72);assert.ok(!JSON.stringify(data.HealthivoWorkspaceAccess).includes(code));
await denied(patientWorkspaceAction(db,{...patient,email:'other@example.invalid'},{action:'patient_redeem',code}),403);
const redeemed=await patientWorkspaceAction(db,patient,{action:'patient_redeem',code});
assert.equal(redeemed.patient.full_name,'Paciente fictício A');assert.equal(redeemed.appointments.length,1);
await denied(patientWorkspaceAction(db,patient,{action:'patient_redeem',code}),403);
assert.deepEqual(await patientWorkspaceAction(db,{id:'different',email:patient.email,role:'user'},{action:'patient_home',access_id:redeemed.access_id}),{accesses:[]});
data.HealthivoTenant[0].status='past_due';
await denied(call(a,'list',{kind:'patient'}),402);
assert.equal((await call(a,'bootstrap')).clinic.active,false);
assert.equal((await patientWorkspaceAction(db,patient,{action:'patient_home',access_id:redeemed.access_id})).appointments.length,1);
data.HealthivoTenant[0].status='active';assert.equal((await call(a,'list',{kind:'patient'})).items.length,1);
await patientWorkspaceAction(db,patient,{action:'patient_revoke',access_id:redeemed.access_id});
assert.deepEqual(await patientWorkspaceAction(db,patient,{action:'patient_home',access_id:redeemed.access_id}),{accesses:[]});
data.HealthivoMembership[0].status='revoked';await denied(call(a,'bootstrap'),403);
assert.ok(data.HealthivoWorkspaceAudit.length>0);
assert.ok(!JSON.stringify(data.HealthivoWorkspaceAudit).includes('Evolução fictícia'));
for(const n of ['Record','Audit','Lock','Access']){
 const s=JSON.parse(fs.readFileSync('base44/entities/HealthivoWorkspace'+n+'.jsonc','utf8'));
 assert.equal(s.rls.read,false);assert.equal(s.rls.delete,false);assert.equal(s.rls.create.$and.length,2);assert.equal(s.rls.update.$and.length,2);
}
for(const path of ['base44/functions/healthivoWorkspace/entry.ts','base44/functions/healthivoProvision/entry.ts','base44/functions/healthivoBilling/entry.ts']){
 const result=ts.transpileModule(fs.readFileSync(path,'utf8'),{fileName:path,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext}});
 assert.equal(result.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0,path);
}
console.log('OK: isolamento A/B, spoofing, papéis, admin sem prontuário, inadimplência/reativação, concorrência simulada, convite único, revogação e auditoria sem conteúdo clínico.');
console.log('SIMULAÇÃO em memória; não comprova comportamento real das regras/atomicidade/arquivos no Base44.');
