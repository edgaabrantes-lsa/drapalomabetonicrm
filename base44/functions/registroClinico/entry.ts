import { contaWorkspace } from '../../shared/acessoEquipe.js';
import {createClientFromRequest} from 'npm:@base44/sdk@0.8.74'
import {perfilAtivo,permitido} from '../../shared/acessoClinico.js'
// Instância dedicada a uma única clínica. Não compartilhar entre organizações.
Deno.serve(async req=>{
 const fail=(status=403)=>Response.json({error:'Operação clínica indisponível.'},{status})
 try{
 const sdk=createClientFromRequest(req),user=await sdk.auth.me()
 if(!user?.email)return fail(401)
 const db=sdk.asServiceRole.entities
 if(await contaWorkspace(db,user))return fail(403)
 const links=await db.ClinicUser.filter({email:user.email},'-created_date',2)
 const perfil=perfilAtivo(user,links)
 const {table,action,id,data,filter,limit,sort,skip}=await req.json()
 if(!permitido(perfil,table,action))return fail()
 const repo=db[table]
 const valid=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x)
 const strip=(obj,fields)=>Object.fromEntries(Object.entries(obj).filter(([k])=>fields.includes(k)))
 const fields=['full_name','phone','email','whatsapp','birth_date','document_number','document_type','address','status','gender','source','dossie_status']
 const reduce=obj=>perfil==='financeiro'?strip(obj,['id','full_name']):perfil==='recepcao'?strip(obj,['id',...fields]):obj
 if(action==='list'||action==='filter'){
 const query={}
 if(action==='filter'&&table!=='Patient'){
 if(!valid(filter?.patient_id))return fail(400)
 query['patient_id']=filter.patient_id
 }
 const order=['-created_date','full_name','-record_date','-data_avaliacao'].includes(sort)?sort:'-created_date'
 const rows=await repo.filter(query,order,Math.min(1000,Math.max(1,Number(limit)||100)),Math.max(0,Number(skip)||0))
 return Response.json({result:rows.map(reduce)})
 }
 if(!data||typeof data!=='object'||Array.isArray(data))return fail(400)
 let payload=Object.fromEntries(Object.entries(data).filter(([k])=>/^[a-z][a-z0-9_]*$/i.test(k)&&!['id','created_date','updated_date','created_by','created_by_id','clinic_id','tenant_id','constructor','prototype'].includes(k)))
 if(perfil==='recepcao')payload=strip(payload,fields)
 if(table!=='Patient'){
 if(!valid(data.patient_id)||!(await db.Patient.get(data.patient_id))?.id)return fail(400)
 if(table==='AutorizacaoAtendimento'){
 if(!['Paciente','Responsável legal'].includes(data.vinculo)||typeof data.declarante!=='string'||data.declarante.trim().length<3||data.declarante.length>180||data.ciencia!==true||data.versao!=='2026.12.29'||typeof data.lembretes!=='boolean'||typeof data.fotos!=='boolean')return fail(400)
 payload={...strip(payload,['declarante','patient_id','fotos','lembretes','ciencia','versao','vinculo']),registrado_por:user.id}
 }
 }
 if(action==='update'){
 if(!valid(id))return fail(400)
 const original=await repo.get(id)
 if(!original||table!=='Patient'&&original.patient_id!==payload.patient_id)return fail()
 if(table==='Anamnese'&&original.status==='finalizada'&&payload.status!=='retificada')return fail(409)
 }
 const result=action==='create'?await repo.create(payload):await repo.update(id,payload)
 return Response.json({result:reduce(result)})
 }catch{return fail(400)}
})