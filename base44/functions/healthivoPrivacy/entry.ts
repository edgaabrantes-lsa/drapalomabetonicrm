import {createClientFromRequest} from 'npm:@base44/sdk@0.8.74';
const types=['Excluir minha conta e dados associados','Acessar meus dados','Corrigir dados','Revogar autorização','Solicitar portabilidade','Contestar tratamento ou decisão automatizada','Consultar compartilhamento ou retenção'];
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
const rows=x=>Array.isArray(x)?x:x?.items||[];
export default async function(req){
 try{
  if(req.method!=='POST')return reply({error:'Método inválido.'},405);
  const sdk=createClientFromRequest(req);
  const user=await sdk.auth.me().catch(e=>e.status===401||e.status===403?null:Promise.reject(e));
  if(!user?.id)return reply({error:'Entre na conta.'},401);
  const body=await req.json().catch(()=>null);
  if(!body||typeof body!=='object')return reply({error:'Solicitação inválida.'},400);
  const db=sdk.asServiceRole.entities;
  if(body.action==='request'){
   if(!types.includes(body.tipo)||body.confirm!==true)return reply({error:'Confirme sua solicitação.'},400);
   const existing=rows(await db.PedidoConta.filter({titular:user.id,tipo:body.tipo,estado:'Recebido'},'-created_date',1));
   const r=existing[0]||await db.PedidoConta.create({titular:user.id,tipo:body.tipo,estado:'Recebido'});
   return reply({id:r.id});
  }
  if(user.role!=='admin'||body.action!=='revoke'||body.confirm_identity!==true||typeof body.request_id!=='string')return reply({error:'Acesso não autorizado.'},403);
  const r=await db.PedidoConta.get(body.request_id).catch(e=>e.status===404?null:Promise.reject(e));
  if(!r||r.tipo!==types[0]||!['Recebido','Em análise','Identidade pendente','Em execução','Acesso revogado; exclusão pendente'].includes(r.estado))return reply({error:'Pedido de exclusão não encontrado.'},404);
  const target=await db.User.get(r.titular).catch(e=>e.status===404?null:Promise.reject(e));
  if(!target||target.role==='admin'||target.id===user.id)return reply({error:'Conta administrativa ou não identificada. Encaminhe ao suporte.'},409);
  const tables=[
   [db.HealthivoMembership,{user_id:target.id},'revoked'],
   [db.HealthivoWorkspaceAccess,{bound_user_id:target.id},'revoked'],
   [db.PatientPortalAccess,{bound_user_id:target.id},'revogado'],
   [db.ClinicUser,{email:target.email},'bloqueado']
  ];
  const batches=[];
  for(const [repo,q,status] of tables){
   const list=rows(await repo.filter(q,'-created_date',501));
   if(list.length>500)return reply({error:'Volume acima do limite. Encaminhe ao suporte.'},409);
   batches.push([repo,list,status]);
  }
  for(const [repo,list,status] of batches)for(const l of list)if(l.status!==status)await repo.update(l.id,{status});
  await db.PedidoConta.update(r.id,{estado:'Acesso revogado; exclusão pendente'});
  return reply({ok:true,estado:'Acesso revogado; exclusão pendente'});
 }catch{return reply({error:'Operação não concluída. Confira o pedido e repita se necessário.'},500);}
}
