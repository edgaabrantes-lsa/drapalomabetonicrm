// Independent commercial workspace. Never query legacy clinical entities here.
// Tenant is resolved from the immutable authenticated user ID + server-managed membership.
export class WorkspaceError extends Error { constructor(status,message){super(message);this.status=status;} }
const deny=(status=403,msg='Acesso indisponível.')=>{throw new WorkspaceError(status,msg)};
export const rows=x=>Array.isArray(x)?x:x?.items||[];
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
const email=x=>typeof x==='string'&&x.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
const norm=x=>String(x||'').trim().toLowerCase();
const iso=x=>typeof x==='string'&&x.length<=40&&Number.isFinite(Date.parse(x));
const str=(v,max=500,required=false)=>{if(v===undefined||v===null)v='';if(typeof v!=='string'||v.length>max||required&&!v.trim())deny(400,'Campo inválido.');return v.trim()};
const pick=(obj,fields)=>Object.fromEntries(fields.filter(k=>obj[k]!==undefined).map(k=>[k,obj[k]]));
export const plans=Object.freeze({agenda:57,agenda_plus:97,clinic:147,professional:297,intelligence:497});
const fields={
 patient:['full_name','email','phone','birth_date','status'],
 service:['name','duration_minutes','price_cents','status'],
 appointment:['patient_id','professional_id','service_id','start_time','end_time','status'],
 note:['patient_id','professional_id','notes','record_date','status','portal_visible'],
 consent:['patient_id','consent_version','photos','audio','ai','record_date'],
 asset:['patient_id','file_name','file_type','size_bytes','record_date','status']
};
const rights={
 owner:{read:['patient','service','appointment','consent'],write:['patient','service','appointment','consent']},
 manager:{read:['patient','service','appointment','consent'],write:['patient','service','appointment','consent']},
 professional:{read:['patient','service','appointment','note','consent','asset'],write:['note','consent','asset']},
 reception:{read:['patient','service','appointment'],write:['patient','appointment']},
 finance:{read:['service'],write:[]},
 viewer:{read:['service'],write:[]}
};
export function allowed(role,kind,op){return !!rights[role]?.[op]?.includes(kind);}
export async function workspaceContext(db,user){
 if(!user?.id||!user?.email)deny(401,'Entre na sua conta.');
 // Platform admin controls licensing and membership, not the tenant's records.
 if(user.role==='admin')deny(403,'A conta-mãe não tem acesso clínico por esta rota.');
 const members=rows(await db.HealthivoMembership.filter({user_id:user.id,status:'active'},'-created_date',3));
 if(members.length!==1)deny(403,'Vínculo de clínica indisponível.');
 const m=members[0];if(norm(m.email)!==norm(user.email)||!rights[m.role]||!id(m.tenant_id))deny();
 const tenant=await db.HealthivoTenant.get(m.tenant_id).catch(e=>e.status===404?null:Promise.reject(e));
 if(!tenant||tenant.id!==m.tenant_id||!['pilot','ready'].includes(tenant.workspace_mode))deny(403,'Ambiente ainda não homologado.');
 const pilot=tenant.workspace_mode==='pilot';
 const active=pilot||tenant.status==='active';
 return {tenant,m,user,pilot,active};
}
export async function owned(db,ctx,kind,recordId){
 if(!id(recordId)||!fields[kind])deny(400,'Registro inválido.');
 const found=rows(await db.HealthivoWorkspaceRecord.filter({tenant_id:ctx.tenant.id,kind,id:recordId},'-created_date',2));
 if(found.length!==1)deny(404,'Registro indisponível.');
 return found[0];
}
async function audit(db,ctx,action,kind='',recordId=''){
 await db.HealthivoWorkspaceAudit.create({tenant_id:ctx.tenant.id,actor_user_id:ctx.user.id,action,kind,record_id:recordId,occurred_at:new Date().toISOString()});
}
const publicRow=(r,kind)=>({id:r.id,...pick(r,fields[kind]||[])});
function patientData(data){
 const e=str(data.email,254);if(e&&!email(e))deny(400,'E-mail inválido.');
 const b=str(data.birth_date,10);if(b&&!/^\d{4}-\d{2}-\d{2}$/.test(b))deny(400,'Data inválida.');
 return {full_name:str(data.full_name,180,true),email:norm(e),phone:str(data.phone,32),birth_date:b,status:data.status==='inactive'?'inactive':'active'};
}
function serviceData(data){
 if(!Number.isInteger(data.duration_minutes)||data.duration_minutes<5||data.duration_minutes>720||!Number.isInteger(data.price_cents)||data.price_cents<0||data.price_cents>10000000)deny(400,'Duração ou valor inválido.');
 return {name:str(data.name,150,true),duration_minutes:data.duration_minutes,price_cents:data.price_cents,status:data.status==='inactive'?'inactive':'active'};
}
async function memberProfessional(db,ctx,memberId){
 if(!id(memberId))deny(400,'Profissional inválido.');
 const a=rows(await db.HealthivoMembership.filter({tenant_id:ctx.tenant.id,id:memberId,status:'active'},'-created_date',2));
 if(a.length!==1||a[0].role!=='professional')deny(404,'Profissional indisponível.');
 return a[0];
}
async function lock(db,ctx,fn){
 const L=db.HealthivoWorkspaceLock;const l=rows(await L.filter({tenant_id:ctx.tenant.id},'id',2));
 if(l.length!==1)deny(409,'Trava de agenda indisponível. Contate o suporte.');
 const now=Date.now(),nonce=crypto.randomUUID();
 const held=await L.updateMany({id:l[0].id,tenant_id:ctx.tenant.id,until_ms:{$lte:now}},{$set:{until_ms:now+45000,nonce}});
 if(held.updated!==1)deny(409,'Agenda em atualização. Tente novamente.');
 try{return await fn(now)}finally{await L.updateMany({id:l[0].id,tenant_id:ctx.tenant.id,nonce},{$set:{until_ms:0}}).catch(()=>{})}
}
export async function workspaceAction(db,user,body,integrations){
 const ctx=await workspaceContext(db,user);
 const {action,kind,record_id:rid}=body||{};
 if(action==='bootstrap'){
  return {clinic:{id:ctx.tenant.id,name:ctx.tenant.name,plan:ctx.tenant.plan_code,pilot:ctx.pilot,active:ctx.active,status:ctx.tenant.status},role:ctx.m.role,rights:rights[ctx.m.role]};
 }
 if(!ctx.active)deny(402,'Assinatura indisponível. Entre em contato com a administração. Seus registros permanecem protegidos.');
 if(action==='professionals'){
  if(!['owner','manager','reception','professional'].includes(ctx.m.role))deny();
  const members=rows(await db.HealthivoMembership.filter({tenant_id:ctx.tenant.id,role:'professional',status:'active'},'email',100));
  return {items:members.map(m=>({id:m.id,name:m.email}))};
 }
 if(action==='list'){
  if(!allowed(ctx.m.role,kind,'read'))deny();
  const query={tenant_id:ctx.tenant.id,kind};
  if(kind==='note'||kind==='asset'){if(!id(body.patient_id))deny(400,'Selecione o paciente.');await owned(db,ctx,'patient',body.patient_id);query.patient_id=body.patient_id;}
  if(kind==='note')query.professional_id=ctx.m.id;
  if(kind==='asset')query.professional_id=ctx.m.id;
  if(kind==='consent'){if(!id(body.patient_id))deny(400,'Selecione o paciente.');await owned(db,ctx,'patient',body.patient_id);query.patient_id=body.patient_id;}
  const limit=Math.min(100,Math.max(1,Number(body.limit)||50)); const skip=Math.min(10000,Math.max(0,Number(body.skip)||0));
  if(!Number.isInteger(limit)||!Number.isInteger(skip))deny(400,'Página inválida.');
  const found=rows(await db.HealthivoWorkspaceRecord.filter(query,'-created_date',limit,skip));
  await audit(db,ctx,'list',kind);
  return {items:found.map(r=>publicRow(r,kind)),has_more:found.length===limit};
 }
 if(action==='get'){
  if(!allowed(ctx.m.role,kind,'read'))deny();
  const r=await owned(db,ctx,kind,rid);
  if(['note','asset'].includes(kind)&&r.professional_id!==ctx.m.id)deny(404,'Registro indisponível.');
  await audit(db,ctx,'read',kind,rid);return {item:publicRow(r,kind)};
 }
 if(action==='invite_patient'){
  if(!['owner','manager','reception','professional'].includes(ctx.m.role))deny();
  const p=await owned(db,ctx,'patient',rid);
  if(!email(p.email)||p.status!=='active')deny(400,'Paciente sem e-mail cadastrado ou inativo.');
  const code=crypto.randomUUID()+crypto.randomUUID();
  const token_hash=await hashToken(code);
  const old=rows(await db.HealthivoWorkspaceAccess.filter({tenant_id:ctx.tenant.id,patient_id:p.id,status:'invited'},'-created_date',100));
  // Revoke pending invites before issuing new one.
  for(const i of old)await db.HealthivoWorkspaceAccess.update(i.id,{status:'revoked'});
  await audit(db,ctx,'invite','patient',p.id);
  const expires_at=new Date(Date.now()+72*3600000).toISOString();
  await db.HealthivoWorkspaceAccess.create({tenant_id:ctx.tenant.id,patient_id:p.id,email:p.email,token_hash,status:'invited',expires_at});
  return {code,expires_at};
 }
 if(action==='asset_url'){
  if(!allowed(ctx.m.role,'asset','read'))deny();
  const r=await owned(db,ctx,'asset',rid);
  if(r.professional_id!==ctx.m.id||r.status!=='active'||!r.file_uri)deny(404,'Arquivo indisponível.');
  await audit(db,ctx,'view_file','asset',rid);
  const res=await integrations.CreateFileSignedUrl({file_uri:r.file_uri,expires_in:300});
  return {signed_url:res.signed_url};
 }
 if(action==='upload_asset'){
  if(!allowed(ctx.m.role,'asset','write'))deny();
  const p=await owned(db,ctx,'patient',body.patient_id);
  const consents=rows(await db.HealthivoWorkspaceRecord.filter({tenant_id:ctx.tenant.id,kind:'consent',patient_id:p.id},'-created_date',1));
  if(consents[0]?.photos!==true)deny(403,'Registre a autorização de fotografia primeiro.');
  const mime=body.mime;
  if(!['image/jpeg','image/png'].includes(mime)||typeof body.base64!=='string'||body.base64.length>7000000||!/^[A-Za-z0-9+/]+={0,2}$/.test(body.base64))deny(400,'Use JPEG ou PNG de até 5 MB.');
  let bytes;try{bytes=Uint8Array.from(atob(body.base64),c=>c.charCodeAt(0))}catch{deny(400,'Arquivo inválido.')}
  if(bytes.length>5*1024*1024||bytes.length<12||!(mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes[0]===137&&String.fromCharCode(...bytes.slice(1,4))==='PNG'&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10))deny(400,'Conteúdo incompatível.');
  await audit(db,ctx,'upload','asset',p.id);
  const filename='arquivo-'+crypto.randomUUID()+(mime==='image/png'?'.png':'.jpg');
  const uploaded=await integrations.UploadPrivateFile({file:new File([bytes],filename,{type:mime})});
  if(typeof uploaded.file_uri!=='string'||!uploaded.file_uri)deny(502,'Armazenamento privado indisponível.');
  const r=await db.HealthivoWorkspaceRecord.create({tenant_id:ctx.tenant.id,kind:'asset',patient_id:p.id,professional_id:ctx.m.id,file_uri:uploaded.file_uri,file_name:filename,file_type:mime,size_bytes:bytes.length,status:'active',record_date:new Date().toISOString(),actor_user_id:user.id});
  return {item:publicRow(r,'asset')};
 }
 if(!['create','update'].includes(action)||!allowed(ctx.m.role,kind,'write'))deny();
 const input=body.data;if(!input||typeof input!=='object'||Array.isArray(input))deny(400,'Dados inválidos.');
 const original=action==='update'?await owned(db,ctx,kind,rid):null;
 const merged={...(original||{}),...pick(input,fields[kind])};
 let clean;
 if(kind==='patient')clean=patientData(merged);
 else if(kind==='service')clean=serviceData(merged);
 else if(kind==='note'){
  if(action==='update')deny(409,'Registro clínico preservado. Adicione uma nova evolução.');
  const patient=await owned(db,ctx,'patient',merged.patient_id);
  clean={patient_id:patient.id,professional_id:ctx.m.id,notes:str(merged.notes,20000,true),record_date:new Date().toISOString(),status:'recorded',portal_visible:false};
 }else if(kind==='consent'){
  if(action==='update')deny(409,'Registre uma nova decisão; o histórico anterior é preservado.');
  const patient=await owned(db,ctx,'patient',merged.patient_id);
  if(body.data?.confirm_patient_choice!==true||!['photos','audio','ai'].every(k=>typeof merged[k]==='boolean')||merged.consent_version!=='2027.01.01')deny(400,'Autorização incompleta.');
  // IA e áudio permanecem desativados até avaliação de fornecedores; consent is not a feature switch.
  clean={patient_id:patient.id,consent_version:'2027.01.01',photos:merged.photos,audio:merged.audio,ai:merged.ai,record_date:new Date().toISOString()};
 }else if(kind==='appointment'){
  return await lock(db,ctx,async now=>{
   const p=await owned(db,ctx,'patient',merged.patient_id);
   const s=await owned(db,ctx,'service',merged.service_id);
   await memberProfessional(db,ctx,merged.professional_id);
   if(p.status!=='active'||s.status!=='active'||!iso(merged.start_time))deny(400,'Paciente, serviço ou horário inválido.');
   const start=Date.parse(merged.start_time);const status=merged.status||'scheduled';
   if(!['scheduled','confirmed','completed','cancelled','no_show'].includes(status))deny(400,'Situação inválida.');
   if((!original||original.start_time!==merged.start_time)&&start<=now)deny(400,'Escolha horário futuro.');
   const end=start+s.duration_minutes*60000;
   if(!['cancelled','no_show'].includes(status)){
    const ap=rows(await db.HealthivoWorkspaceRecord.filter({tenant_id:ctx.tenant.id,kind:'appointment',start_time:{$gte:new Date(start-86400000).toISOString(),$lt:new Date(end).toISOString()}},'start_time',1000));
    if(ap.length>=1000)deny(409,'Período com muitos registros. Contate suporte.');
    if(ap.some(x=>x.id!==rid&&!['cancelled','no_show'].includes(x.status)&&Date.parse(x.end_time)>start&&(x.professional_id===merged.professional_id||x.patient_id===p.id)))deny(409,'Horário indisponível.');
   }
   if(Date.now()>=now+40000)deny(409,'Prazo de reserva expirado.');
   await audit(db,ctx,action,kind,rid||'');
   const values={patient_id:p.id,professional_id:merged.professional_id,service_id:s.id,start_time:new Date(start).toISOString(),end_time:new Date(end).toISOString(),status};
   const item=original?await db.HealthivoWorkspaceRecord.update(original.id,values):await db.HealthivoWorkspaceRecord.create({...values,tenant_id:ctx.tenant.id,kind,actor_user_id:user.id});
   return {item:publicRow(item,kind)};
  });
 }else deny();
 await audit(db,ctx,action,kind,rid||'');
 const item=original?await db.HealthivoWorkspaceRecord.update(original.id,clean):await db.HealthivoWorkspaceRecord.create({...clean,tenant_id:ctx.tenant.id,kind,actor_user_id:user.id});
 return {item:publicRow(item,kind)};
}
async function hashToken(token){
 const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
 return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function patientWorkspaceAction(db,user,body){
 if(!user?.id||!user.email)deny(401,'Entre usando o e-mail cadastrado na clínica.');
 if(user.role==='admin')deny();
 let access;
 if(body.action==='patient_redeem'){
  if(typeof body.code!=='string'||!/^[0-9a-f-]{72}$/i.test(body.code))deny(400,'Código inválido.');
  const match=rows(await db.HealthivoWorkspaceAccess.filter({token_hash:await hashToken(body.code),status:'invited'},'-created_date',2));
  if(match.length!==1)deny(403,'Convite indisponível.');
  access=match[0];
  if(norm(user.email)!==norm(access.email)||!Number.isFinite(Date.parse(access.expires_at))||Date.parse(access.expires_at)<=Date.now())deny(403,'Convite indisponível.');
  const claim=await db.HealthivoWorkspaceAccess.updateMany({id:access.id,status:'invited'},{$set:{status:'active',bound_user_id:user.id,token_hash:'redeemed-'+crypto.randomUUID()}});
  if(claim.updated!==1)deny(409,'Convite já utilizado.');
 }else{
  if(!['patient_home','patient_revoke'].includes(body.action))deny(400,'Ação inválida.');
  const found=rows(await db.HealthivoWorkspaceAccess.filter({bound_user_id:user.id,status:'active'},'-created_date',100));
  access=body.access_id?found.find(x=>x.id===body.access_id):(found.length===1?found[0]:null);
  if(!access) return {accesses:found.filter(x=>norm(x.email)===norm(user.email)).map(x=>({id:x.id}))};
 }
 if(norm(user.email)!==norm(access.email))deny();
 const ctx={tenant:{id:access.tenant_id},user};
 const p=await owned(db,ctx,'patient',access.patient_id);
 if(norm(p.email)!==norm(user.email)||p.status!=='active')deny();
 if(body.action==='patient_revoke'){await db.HealthivoWorkspaceAccess.update(access.id,{status:'revoked'});await audit(db,ctx,'revoke_portal','patient',p.id);return {ok:true}}
 if(!['patient_redeem','patient_home'].includes(body.action))deny(400,'Ação inválida.');
 const appointments=rows(await db.HealthivoWorkspaceRecord.filter({tenant_id:access.tenant_id,kind:'appointment',patient_id:p.id},'-start_time',100));
 const tenant=await db.HealthivoTenant.get(access.tenant_id);
 if(!tenant||!['pilot','ready'].includes(tenant.workspace_mode))deny(403,'Ambiente indisponível.');
 await audit(db,ctx,'patient_access','patient',p.id);
 // Patient access is free and not contingent on the clinic's subscription status.
 return {access_id:access.id,clinic:{name:tenant.name,pilot:tenant.workspace_mode==='pilot'},patient:{full_name:p.full_name},appointments:appointments.map(a=>({id:a.id,start_time:a.start_time,end_time:a.end_time,status:a.status}))};
}
