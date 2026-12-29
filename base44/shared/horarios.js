export const rows=r=>Array.isArray(r)?r:r?.items||[];
export function local(t){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t))
 const v=Object.fromEntries(parts.map(p=>[p.type,p.value]))
 return {date:v.year+'-'+v.month+'-'+v.day,time:v.hour+':'+v.minute}
}
export function blocked(b,a){
 if(b.ativo===false||b.professional_id&&a.professional_id&&b.professional_id!==a.professional_id)return false
 const x=local(a.start_time),y=local(Date.parse(a.end_time)-1)
 if(x.date>(b.data_fim||b.data_inicio)||y.date<b.data_inicio)return false
 return b.dia_inteiro||x.date!==y.date||x.time<(b.hora_fim||'24:00')&&y.time>=(b.hora_inicio||'00:00')
}
export function overlaps(a,b){
 if(b.id&&a.id===b.id||['cancelled','no_show'].includes(b.status))return false
 const same=!a.professional_id||!b.professional_id||a.professional_id===b.professional_id||a.room_id&&a.room_id===b.room_id||a.patient_id===b.patient_id
 return !!same&&Date.parse(a.start_time)<(Date.parse(b.end_time)||Date.parse(b.start_time)+(b.duration_minutes||60)*60000)&&Date.parse(b.start_time)<Date.parse(a.end_time)
}
export function slot(a,portal=false,now=Date.now()){
 const start=Date.parse(a.start_time),dur=Number(a.duration_minutes||60)
 if(!Number.isFinite(start)||start<=now||!Number.isInteger(dur)||dur<1||dur>720)return 'Horário passado ou duração inválida.'
 if(portal){
 const {date,time}=local(start),dow=new Date(date+'T12:00:00Z').getUTCDay()
 if(!dow||dur!==60||time<'09:00'||time>=(dow===6?'13:00':'18:00')||!time.endsWith(':00')||start%60000)return 'Escolha um horário de atendimento disponível.'
 }
 a.start_time=new Date(start).toISOString();a.duration_minutes=dur;a.end_time=new Date(start+dur*60000).toISOString()
 return ''
}
export async function check(db,a,portal=false){
 const error=slot(a,portal);if(error)return error
 const [ap,bl]=await Promise.all([db.Appointment.filter({start_time:{$gte:new Date(Date.parse(a.start_time)-86400000).toISOString(),$lt:a.end_time}},'start_time',1000),db.BloqueioAgenda.filter({data_inicio:{$lte:local(a.end_time).date}},'-data_inicio',1000)])
 if(rows(ap).some(b=>overlaps(a,b))||rows(bl).some(b=>blocked(b,a)))return 'Horário ocupado ou bloqueado. Selecione outro.'
 return ''
}
export function plan(a,yes){
 const active=yes===true&&['scheduled','confirmed'].includes(a.status||'scheduled')&&Date.parse(a.start_time)>Date.now()
 return {email_opt_in:yes===true,reminder_sent:false,reminder_state:active?'pendente':'inativo',reminder_key:crypto.randomUUID(),reminder_due:new Date(Math.max(Date.now()+120000,Date.parse(a.start_time)-86400000)).toISOString(),reminder_attempts:0}
}
// Uma única trava por instalação, com expiração para tolerar interrupções.
export async function reserve(db,a,portal,save){
 const M=db.AgendaGuard
 let [guard]=rows(await M.list('id',1))
 if(!guard){await M.create({until_ms:0,nonce:'init'});[guard]=rows(await M.list('id',1))}
 const now=Date.now(),nonce=crypto.randomUUID()
 const held=await M.updateMany({id:guard.id,until_ms:{$lte:now}},{$set:{until_ms:now+45000,nonce}})
 if(held.updated!==1)return {error:'Agenda sendo atualizada. Tente novamente em instantes.'}
 try{
 const error=await check(db,a,portal)
 if(error)return {error}
 if(Date.now()>=now+40000)return {error:'Atualize a disponibilidade antes de salvar.'}
 return {item:await save()}
 }finally{await M.updateMany({id:guard.id,nonce},{$set:{until_ms:0}}).catch(()=>{})}
}
export async function receipt(svc,a){
 if(!a?.email_opt_in||!['scheduled','confirmed'].includes(a.status)||Date.parse(a.start_time)<=Date.now())return 'inativo'
 let state='revisar'
 try{
 const p=await svc.entities.Patient.get(a.patient_id)
 const to=p.email?.trim()
 const {date,time}=local(a.start_time)
 if(!to||!/^\S+@[^\s@]+\.\S+$/.test(to))state='sem_email'
 else{
 const response=await svc.integrations.Core.SendEmail({to,subject:'Horário reservado',body:'Seu agendamento foi registrado para '+date.split('-').reverse().join('/')+' às '+time+' (Brasília). Anote no seu calendário. Se precisar alterar o horário, fale com a recepção.'})
 if(response?.success!==false)state='aceito'
 }
 }catch{}
 await svc.entities.Appointment.updateMany({id:a.id,reminder_key:a.reminder_key},{$set:{receipt_state:state,confirmation_sent:state==='aceito',...(state==='aceito'&&Date.parse(a.start_time)-Date.now()<=86400000?{reminder_state:'aceito',reminder_sent:true}:{})}}).catch(()=>{})
 return state
}