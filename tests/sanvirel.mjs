import assert from 'node:assert/strict'
import {createDemo} from '../src/lib/svDemo.js'
import {perfilAtivo,permitido} from '../base44/shared/acessoClinico.js'
import {canAccessMenu,MENU_PERMISSIONS} from '../src/lib/permissions.js'
import fs from 'node:fs'
const user={id:'1',email:'equipe@example.invalid',role:'user'}
const prof={perfil:'profissional',status:'ativo'}
assert.equal(perfilAtivo(user,[prof]),'profissional')
assert.equal(perfilAtivo(user,[prof,prof]),null)
assert.equal(perfilAtivo({...user,role:'admin'},[{...prof,status:'inativo'}]),null)
assert.equal(perfilAtivo(user,[]),null)
for(let k of Object.keys(MENU_PERMISSIONS)){
 assert.equal(canAccessMenu(k,'AnamnesePacientes'),permitido(k,'Anamnese','list'))
 assert.equal(permitido(k,'AutorizacaoAtendimento','update'),false)
 assert.equal(permitido(k,'Patient','delete'),false)
}
const layout=fs.readFileSync('src/Layout.jsx','utf8')
for(let key of MENU_PERMISSIONS.super_admin)assert.ok(new RegExp('href:\\s*"'+key+'"').test(layout),key)
for(let table of ['Anamnese','Patient','MedicalRecord','AutorizacaoAtendimento']){
 const r=JSON.parse(fs.readFileSync('base44/entities/'+table+'.jsonc')).rls
 for(let op of ['read','create','update'])assert.equal(r[op].user_condition.role,'admin')
}
console.log('OK perfis, menu, autorizações e restrições diretas')
let d=createDemo()
assert.equal((await d.entities.Patient.list()).length,3)
for(let t of ['Supply','DRELancamento','Transaction','SupplyMovement'])assert.equal((await d.entities[t].list()).length,0)
let record=await d.entities.Anamnese.create({patient_id:'demo-0',status:'rascunho'})
await d.entities.Anamnese.update(record.id,{status:'finalizada'})
assert.equal((await d.entities.Anamnese.filter({patient_id:'demo-0'}))[0].status,'finalizada')
assert.equal((await createDemo().entities.Anamnese.list()).length,0)
await assert.rejects(d.integrations.Core.SendEmail({}))
await assert.rejects(d.functions.invoke('generateFullFaceSimulation',{}))
let call=(action,data,id)=>d.functions.invoke('agendaClinica',{action,data,id})
const a=(await call('list')).data.items[0]
await assert.rejects(call('create',a))
let start=new Date(a.start_time);start.setDate(start.getDate()+5)
let next={...a,start_time:start.toISOString(),end_time:new Date(+start+3600000).toISOString()}
await call('update',next,a.id)
assert.equal((await d.entities.Appointment.get(a.id)).start_time,next.start_time)
await call('delete',null,a.id)
assert.equal((await call('list')).data.items.length,2)
console.log('OK isolamento, estoque, DRE, anamnese, serviços externos, conflito, reagendamento e cancelamento em memória')
