import { conflitoBloqueio } from './agendaBloqueios.js'
export const demo=import.meta.env?.DEV===true || (typeof sessionStorage!=="undefined"&&sessionStorage.getItem("sv_demo")==="1") || (typeof location!=='undefined' && /^\/demonstracao\/?$/i.test(location.pathname))
if(demo&&typeof sessionStorage!=="undefined")sessionStorage.setItem('sv_demo','1')
export function createDemo(){
const me={id:'demo-user',full_name:'Equipe Sanvirel',email:'equipe@example.invalid',role:'admin'}
const Patient=['Ana Exemplo','Beatriz Modelo','Carolina Teste','Daniela Exemplo','Elisa Modelo','Flávia Teste'].map((full_name,i)=>({full_name,id:'demo-'+i,birth_date:'1990-01-10',status:'active',created_date:new Date().toISOString(),email:'paciente'+i+'@example.invalid',phone:''}))
const db={Patient,ClinicUser:[{id:'equipe',email:me.email,perfil:'super_admin',status:'ativo',nome:me.full_name}],Professional:[{id:'prof',name:'Profissional de teste',full_name:'Profissional de teste',active:true}],Procedure:[{id:'proc',name:'Avaliação',duration_minutes:45,price:0,active:true}],Room:[{id:'sala',name:'Sala 01'}],Appointment:[],BloqueioAgenda:[]}
for(let [i,p] of Patient.entries()){
 const d=new Date();d.setDate(d.getDate()+Math.floor(i/3));d.setHours([9,11,15][i%3],0,0,0)
 db.Appointment.push({id:'hora'+i,patient_id:p.id,patient_name:p.full_name,professional_id:'prof',professional_name:'Profissional de teste',procedure_name:i%2?'Retorno':'Avaliação',duration_minutes:45,start_time:d.toISOString(),end_time:new Date(+d+2700000).toISOString(),price:0,status:i%2?'scheduled':'confirmed'})
}
let seq=0
const entities=new Proxy({}, {get(_,k){
const rows=db[k]??=[]
const select=async (filter={},sort='',limit=1000,skip=0)=>{
 if(typeof sort==='object'){limit=sort.limit??limit;sort=sort.sort||''}
 let field=sort.replace(/^-/,'')
 return structuredClone(rows.filter(row=>Object.entries(filter).every(([key,v])=>typeof v==='object'&&v!==null?Object.entries(v).every(([op,x])=>({$gte:row[key]>=x,$lte:row[key]<=x,$in:Array.isArray(x)&&x.includes(row[key]),$ne:row[key]!==x})[op]):row[key]===v)).sort((a,b)=>(sort.startsWith('-')?-1:1)*String(a[field]??'').localeCompare(String(b[field]??''))).slice(skip,skip+limit))
}
const create=async values=>{const row={...structuredClone(values),id:'registro-'+(++seq),created_date:new Date().toISOString(),created_by_id:me.id};rows.push(row);return {...row}}
return {list:(...args)=>select({},...args),filter:select,get:async id=>(await select({id}))[0],create,bulkCreate:values=>Promise.all(values.map(create)),update:async(id,v)=>{const row=rows.find(r=>r.id===id);if(!row)throw Error('Registro indisponível');return {...Object.assign(row,structuredClone(v),{id})}},delete:async id=>{let i=rows.findIndex(r=>r.id===id);if(i<0)throw Error('Registro indisponível');rows.splice(i,1);return {ok:true}},subscribe:()=>()=>{}}
}})
async function unavailable(){throw Error('Serviço externo desativado na demonstração.')}
async function invoke(name,{action,id,data,start,end}={}){
 if(name!=='agendaClinica')return unavailable()
 const entity=entities[action.endsWith('Bloqueio')||action==='listBloqueios'?'BloqueioAgenda':'Appointment']
 if(action.startsWith('list'))return {data:{items:(await entity.list()).filter(a=>!a.start_time||(!start||a.start_time>=start)&&(!end||a.start_time<=end))}}
 if(action.startsWith('delete'))return {data:await entity.delete(id)}
 if(action==='create'||action==='update'){
 const a={...db.Appointment.find(r=>r.id===id),...data}
 const d=new Date(a.start_time),e=new Date(a.end_time)
 if(!(e>d))throw Error('Intervalo inválido')
 if(!['cancelled','canceled'].includes(a.status)&&(conflitoBloqueio(db.BloqueioAgenda,d,(e-d)/60000,a.professional_id)||db.Appointment.some(b=>b.id!==id&&!['cancelled','canceled'].includes(b.status)&&b.start_time<a.end_time&&a.start_time<b.end_time&&(b.patient_id===a.patient_id||b.professional_id===a.professional_id||a.room_id&&b.room_id===a.room_id))))throw Error('Horário indisponível.')
 }
 return {data:{item:id?await entity.update(id,data):await entity.create(data)}}
}
return {entities,functions:{invoke},integrations:{Core:new Proxy({},{get:()=>unavailable})},auth:{me:async()=>me,isAuthenticated:async()=>true,logout:()=>{sessionStorage.removeItem("sv_demo");location.replace("/")}},appLogs:{logUserInApp:async()=>{}}}
}