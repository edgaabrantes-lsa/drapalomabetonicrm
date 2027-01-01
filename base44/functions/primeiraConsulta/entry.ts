import { contaWorkspace } from '../../shared/acessoEquipe.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { perfilAtivo } from '../../shared/acessoClinico.js';
export default async function(req) {
 try {
  const sdk=createClientFromRequest(req);
  const user=await sdk.auth.me().catch(e=>e.status===401||e.status===403?null:Promise.reject(e));
  if(!user?.email)return Response.json({error:"Entre com sua conta."},{status:401});
  const body=await req.json().catch(()=>({}));
  const db=sdk.asServiceRole.entities;
  const repo=db.FirstConsultationRequest;
  if(body.action==="request"){
    const name=String(body.name||"").trim().slice(0,120),phone=String(body.phone||"").replace(/\D/g,""),date=String(body.preferred_date||""),modality=body.modality;
    if(name.length<3||phone.length<10||phone.length>15||!["online","presencial"].includes(modality)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||date<new Date().toISOString().slice(0,10))return Response.json({error:"Confira os dados da solicitação."},{status:400});
    const existing=await repo.filter({requester_id:user.id,status:"pendente"},"-created_date",1);
    if(existing.length)return Response.json({error:"Já existe uma solicitação pendente para sua conta."},{status:409});
    await repo.create({requester_id:user.id,name,email:user.email,phone,preferred_date:date,modality,status:"pendente"});
    return Response.json({ok:true});
  }
  if(await contaWorkspace(db,user))return Response.json({error:"Use o ambiente individual."},{status:403});
  const links=await db.ClinicUser.filter({email:user.email},"-created_date",2);
  const profile=perfilAtivo(user,links);
  if(!["super_admin","gestor","recepcao"].includes(profile))return Response.json({error:"Acesso não autorizado."},{status:403});
  if(body.action==="list")return Response.json({items:await repo.filter({status:"pendente"},"-created_date",100)});
  if(body.action==="contacted"&&typeof body.id==="string"){await repo.update(body.id,{status:"contatada"});return Response.json({ok:true});}
  return Response.json({error:"Ação inválida."},{status:400});
 }catch{return Response.json({error:"Não foi possível processar a solicitação."},{status:500});}
}
