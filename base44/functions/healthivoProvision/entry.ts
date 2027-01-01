import {createClientFromRequest} from 'npm:@base44/sdk@0.8.74';
import {workspaceContext,WorkspaceError,rows,plans} from '../../shared/healthivoWorkspace.js';
const fail=(n,m)=>{throw new WorkspaceError(n,m)};
const emailFormat=v=>typeof v==='string'&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(v);
const memberRoles=['owner','manager','professional','reception','finance','viewer'];
export default async function(req){
 const headers={'Cache-Control':'no-store'};
 try{
  if(req.method!=='POST')fail(405,'Método inválido.');
  const sdk=createClientFromRequest(req);
  const user=await sdk.auth.me().catch(e=>e.status===401||e.status===403?null:Promise.reject(e));
  if(!user)fail(401,'Entre na sua conta.');
  const db=sdk.asServiceRole.entities;const body=await req.json().catch(()=>null);
  if(!body||typeof body!=='object'||Array.isArray(body))fail(400,'Solicitação inválida.');
  let tenant,role;
  if(user.role==='admin'){
   if(!validId(body.tenant_id))fail(400,'Clínica inválida.');
   tenant=await db.HealthivoTenant.get(body.tenant_id).catch(e=>e.status===404?null:Promise.reject(e));
   if(!tenant)fail(404,'Clínica indisponível.');
   role='platform_admin';
  }else{
   const ctx=await workspaceContext(db,user);
   tenant=ctx.tenant;role=ctx.m.role;
   if(!ctx.active||!['owner','manager'].includes(role))fail(403,'Acesso restrito à administração da clínica.');
  }
  const action=body.action;
  if(action==='enable_pilot'){
   if(role!=='platform_admin'||body.confirm_fictitious!==true||tenant.workspace_mode==='ready'||tenant.asaas_subscription_id)fail(403,'Piloto apenas para clínica de teste sem assinatura.');
   if(!Object.hasOwn(plans,tenant.plan_code))fail(400,'Selecione um dos cinco planos preliminares.');
   const locks=rows(await db.HealthivoWorkspaceLock.filter({tenant_id:tenant.id},'id',2));
   if(locks.length>1)fail(409,'Configuração duplicada: revisão necessária.');
   if(!locks.length)await db.HealthivoWorkspaceLock.create({tenant_id:tenant.id,nonce:'init',until_ms:0});
   await db.HealthivoTenant.update(tenant.id,{workspace_mode:'pilot'});
   return Response.json({ok:true,mode:'pilot'},{headers});
  }
  if(!['pilot','ready'].includes(tenant.workspace_mode))fail(403,'Ambiente não habilitado.');
  if(action==='members'){
   const list=rows(await db.HealthivoMembership.filter({tenant_id:tenant.id},'-created_date',100));
   return Response.json({items:list.map(m=>({id:m.id,email:m.email,role:m.role,status:m.status}))},{headers});
  }
  if(action==='assign'){
   const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
   if(!emailFormat(email)||!memberRoles.includes(body.role)||body.confirm_identity!==true)fail(400,'Confirme a identidade e o papel do usuário.');
   if(body.role==='owner'&&(role!=='platform_admin'||email!==String(tenant.owner_email).trim().toLowerCase()))fail(403,'O proprietário deve corresponder ao responsável cadastrado.');
   if(role==='manager'&&['owner','manager'].includes(body.role))fail(403,'Permissão insuficiente.');
   const users=rows(await db.User.filter({email},'-created_date',2));
   if(users.length!==1||users[0].role==='admin'||users[0].email_verified===false||!users[0].id)fail(409,'A conta profissional precisa existir, ser individual e ter identidade conferida.');
   const legacy=rows(await db.ClinicUser.filter({email},'-created_date',1));
   if(legacy.length)fail(409,'Conta vinculada à instalação legada. Use uma conta exclusiva para a nova clínica.');
   const existing=rows(await db.HealthivoMembership.filter({user_id:users[0].id},'-created_date',3));
   if(existing.some(m=>m.tenant_id!==tenant.id)||existing.length>1)fail(409,'Usuário já vinculado ou cadastro duplicado.');
   const all=rows(await db.HealthivoMembership.filter({tenant_id:tenant.id,status:'active'},'-created_date',100));
   if(all.length>=100)fail(409,'Limite de homologação atingido.');
   if(body.role==='owner'&&all.some(m=>m.role==='owner'&&m.user_id!==users[0].id))fail(409,'Já existe proprietário ativo.');
   if(tenant.plan_code==='agenda'&&['professional','reception'].includes(body.role)&&all.some(m=>m.role===body.role&&m.user_id!==users[0].id))fail(409,'O plano Agenda permite um profissional e uma recepção.');
   const values={tenant_id:tenant.id,user_id:users[0].id,email,role:body.role,status:'active'};
   await db.HealthivoWorkspaceAudit.create({tenant_id:tenant.id,actor_user_id:user.id,action:'assign_member',kind:'membership',record_id:existing[0]?.id||'',occurred_at:new Date().toISOString()});
   if(existing.length)await db.HealthivoMembership.update(existing[0].id,values);else await db.HealthivoMembership.create(values);
   return Response.json({ok:true},{headers});
  }
  if(action==='revoke'){
   if(!validId(body.member_id))fail(400,'Vínculo inválido.');
   const found=rows(await db.HealthivoMembership.filter({tenant_id:tenant.id,id:body.member_id},'-created_date',2));
   if(found.length!==1)fail(404,'Vínculo indisponível.');
   if(found[0].role==='owner'&&role!=='platform_admin'||role==='manager'&&found[0].role==='manager')fail(403,'Permissão insuficiente.');
   await db.HealthivoWorkspaceAudit.create({tenant_id:tenant.id,actor_user_id:user.id,action:'revoke_member',kind:'membership',record_id:found[0].id,occurred_at:new Date().toISOString()});
   await db.HealthivoMembership.update(found[0].id,{status:'revoked'});
   return Response.json({ok:true},{headers});
  }
  fail(400,'Ação inválida.');
 }catch(e){return Response.json({error:e instanceof WorkspaceError?e.message:'Operação indisponível.'},{status:e instanceof WorkspaceError?e.status:500,headers})}
}
