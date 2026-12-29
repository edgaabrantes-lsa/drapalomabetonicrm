import {createClientFromRequest} from 'npm:@base44/sdk@0.8.74'
import {rows,local} from '../../shared/horarios.js'
export default async function(req){
 const api=createClientFromRequest(req)
 const user=await api.auth.me().catch(()=>null)
 if(user?.role!=='admin')return Response.json({error:'Acesso restrito'},{status:user?403:401})
 const svc=api.asServiceRole, db=svc.entities, A=db.Appointment
 const now=new Date().toISOString()
 const batch=rows(await A.filter({email_opt_in:true,reminder_state:'pendente',reminder_due:{$lte:now},start_time:{$gt:now},status:{$in:['confirmed','scheduled']}},'start_time',40))
 let sent=0,failed=0
 for(const a of batch){
 if(!a.reminder_key||a.reminder_sent)continue
 const key={id:a.id,reminder_key:a.reminder_key}
 const mark=async data=>await A.updateMany({...key,reminder_state:'processando'},{$set:data})
 try{
 const claim=await A.updateMany({...key,reminder_state:'pendente',email_opt_in:true,status:{$in:['confirmed','scheduled']}},{$set:{reminder_state:'processando'}})
 if(claim.updated!==1)continue
 const p=await db.Patient.get(a.patient_id),to=p?.email?.trim()
 if(!to||!/^\S+@[^\s@]+\.\S+$/.test(to)){await mark({reminder_state:'sem_email'});failed++;continue}
 const current=await A.get(a.id)
 if(!current.email_opt_in||current.reminder_key!==a.reminder_key||current.patient_id!==a.patient_id||current.start_time!==a.start_time||Date.parse(current.start_time)<=Date.now()||!['scheduled','confirmed'].includes(current.status)){await mark({reminder_state:'inativo'});continue}
 const {date,time}=local(a.start_time)
 const result=await svc.integrations.Core.SendEmail({to,subject:'Lembrete de agendamento',body:'Olá! Seu horário está reservado para '+date.split('-').reverse().join('/')+' às '+time+' (horário de Brasília). Se precisar alterar ou cancelar, entre em contato com a equipe pelo canal habitual. Para deixar de receber lembretes, avise a recepção.'})
 if(result?.success===false)throw Error('Envio recusado')
 await mark({reminder_state:'aceito',reminder_sent:true});sent++
 }catch(e){
 failed++
 const n=Number(a.reminder_attempts||0)+1
 await mark({reminder_state:e?.status===429&&n<3?'pendente':'revisar',reminder_attempts:n,reminder_due:new Date(Date.now()+900000).toISOString()}).catch(()=>{})
 }
 }
 return Response.json({aceitos:sent,revisar:failed})
}