import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const source=readFileSync('base44/shared/horarios.js','utf8')
const {overlaps,blocked,slot,plan,check}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
const a={start_time:'2030-01-07T12:00:00Z',duration_minutes:60,patient_id:'a',professional_id:'1'}
assert.equal(slot(a,true),'')
assert.ok(slot({...a,start_time:'2030-01-06T12:00:00Z'},true))
assert.ok(slot({...a,start_time:'2000-01-01'},true))
assert.ok(slot({...a,duration_minutes:-2}))
assert.ok(overlaps(a,{...a,id:'2'}))
assert.ok(!overlaps(a,{...a,id:'2',status:'cancelled'}))
assert.ok(!overlaps(a,{...a,id:'2',start_time:a.end_time}))
assert.ok(!overlaps(a,{...a,professional_id:'2',patient_id:'b'}))
assert.ok(blocked({data_inicio:'2030-01-07',hora_inicio:'09:30',hora_fim:'11:00'},a))
assert.ok(!blocked({data_inicio:'2030-01-07',hora_inicio:'10:00',hora_fim:'11:00'},a))
assert.equal(plan(a,false).reminder_state,'inativo')
assert.equal(plan(a,true).reminder_due,'2030-01-06T12:00:00.000Z')
assert.equal(plan({...a,status:'cancelled'},true).reminder_state,'inativo')
const job=readFileSync('base44/functions/lembretesSanvirel/entry.ts','utf8').replace(/^import .*$/gm,'').replace('export default async function','async function handler')
let sent=0,record={...a,...plan(a,true),id:'A',status:'scheduled'}
const A={filter:async()=>[{...record}],get:async()=>record,updateMany:async(q,op)=>{if(record.reminder_state!==q.reminder_state)return{updated:0};Object.assign(record,op.$set);return {updated:1}}}
const api={auth:{me:async()=>({role:'admin'})},asServiceRole:{entities:{Appointment:A,Patient:{get:async()=>({email:'teste@example.invalid'})}},integrations:{Core:{SendEmail:async()=>{sent++;return {success:true}}}}}}
const handler=Function('createClientFromRequest','local','rows',job+';return handler')(()=>api,()=>({date:'2030-01-07',time:'09:00'}),x=>x)
await Promise.all([handler({}),handler({})])
assert.equal(sent,1);assert.equal(record.reminder_state,'aceito')
console.log('OK regras e disputa simulada entre dois envios')
const {reserve,receipt}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
let guard={id:'1',until_ms:0},savedCount=0,emails=0
const database={AgendaGuard:{list:async()=>[guard],updateMany:async(q,v)=>{
if(q.until_ms&&guard.until_ms>q.until_ms.$lte||q.nonce&&guard.nonce!==q.nonce)return {updated:0}
Object.assign(guard,v.$set);return {updated:1}}},Appointment:{filter:async()=>[],updateMany:async()=>({updated:1})},BloqueioAgenda:{filter:async()=>[]},Patient:{get:async()=>({email:'paciente@example.invalid'})}}
const book=()=>reserve(database,{...a},true,async()=>{savedCount++;return {...a}})
const result=await Promise.all([book(),book()])
assert.equal(savedCount,1);assert.equal(result.filter(r=>r.error).length,1);assert.equal(guard.until_ms,0)
const provider={entities:database,integrations:{Core:{SendEmail:async msg=>{emails++;assert.ok(msg.body.includes('09:00'));return {success:true}}}}}
const meeting={...a,...plan(a,true),id:'teste',status:'scheduled'}
assert.equal(await receipt(provider,{...meeting,email_opt_in:false}),'inativo')
assert.equal(await receipt(provider,meeting),'aceito')
database.Patient.get=async()=>({email:''})
assert.equal(await receipt(provider,meeting),'sem_email')
assert.equal(emails,1)
console.log('OK concorrência de reservas, consentimento, confirmação e contato ausente (simulação)')
