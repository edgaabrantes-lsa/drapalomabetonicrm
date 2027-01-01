import {createClientFromRequest} from 'npm:@base44/sdk@0.8.74';
import {workspaceAction,patientWorkspaceAction,WorkspaceError} from '../../shared/healthivoWorkspace.js';
export default async function(req){
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 try{
  if(req.method!=='POST')return Response.json({error:'Método inválido.'},{status:405,headers});
  const sdk=createClientFromRequest(req);
  const user=await sdk.auth.me().catch(e=>e.status===401||e.status===403?null:Promise.reject(e));
  if(!user)return Response.json({error:'Entre na sua conta.'},{status:401,headers});
  const body=await req.json().catch(()=>null);
  if(!body||typeof body!=='object'||Array.isArray(body))return Response.json({error:'Solicitação inválida.'},{status:400,headers});
  const service=sdk.asServiceRole;
  const result=String(body.action||'').startsWith('patient_')?await patientWorkspaceAction(service.entities,user,body):await workspaceAction(service.entities,user,body,service.integrations.Core);
  return Response.json(result,{headers});
 }catch(e){
  return Response.json({error:e instanceof WorkspaceError?e.message:'Não foi possível concluir a operação.'},{status:e instanceof WorkspaceError?e.status:500,headers});
 }
}
