// A identidade do app e a origem de API são configuração de build, nunca de links do usuário.
const isNode = typeof window === 'undefined';
function getAppParams() {
 const appId = import.meta.env.VITE_BASE44_APP_ID || '699dbefdfbf6a591f90b6e3b';
 const appBaseUrl = import.meta.env.VITE_BASE44_APP_BASE_URL || (isNode ? '' : window.location.origin);
 const functionsVersion = import.meta.env.VITE_BASE44_FUNCTIONS_VERSION || undefined;
 if(isNode)return {appId,appBaseUrl,functionsVersion,token:null,fromUrl:''};
 const params=new URLSearchParams(window.location.search);
 let token=null;
 try{
  const storage=window.localStorage;
  if(params.get('clear_access_token')==='true'){
   storage.removeItem('base44_access_token');storage.removeItem('token');
  }
  const incoming=params.get('access_token');
  if(incoming&&incoming.length<=16384){storage.setItem('base44_access_token',incoming);token=incoming}
  else token=storage.getItem('base44_access_token');
  for(const name of ['app_id','app_base_url','functions_version','from_url','clear_access_token'])storage.removeItem('base44_'+name);
 }catch{token=params.get('access_token')||null}
 const changed=['access_token','clear_access_token','app_id','app_base_url','functions_version'].some(k=>params.has(k));
 for(const k of ['access_token','clear_access_token','app_id','app_base_url','functions_version'])params.delete(k);
 if(changed)window.history.replaceState({},document.title,window.location.pathname+(params.size?'?'+params.toString():'')+window.location.hash);
 return {appId,appBaseUrl,functionsVersion,token,fromUrl:window.location.href};
}
export const appParams=getAppParams();
