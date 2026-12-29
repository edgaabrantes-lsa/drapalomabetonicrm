import {demo,createDemo} from '@/lib/svDemo'
import { createClient } from '@base44/sdk';
import { appParams } from '@/lib/app-params';

const { appId, token, functionsVersion, appBaseUrl } = appParams;

//Create a client with authentication required
const client = demo ? createDemo() : createClient({
  appId,
  token,
  functionsVersion,
  serverUrl: '',
  requiresAuth: false,
  appBaseUrl
});
function clinica(table){
 async function call(action,opts){
 const {data}=await client.functions.invoke('registroClinico',{table,action,...opts})
 if(!data||data.error)throw Error('Verifique o acesso da clínica.')
 return data.result
 }
 return {list:(sort,limit,skip)=>call('list',{sort,limit,skip}),filter:(filter,sort,limit,skip)=>call('filter',{filter,sort,limit,skip}),create:data=>call('create',{data}),update:(id,data)=>call('update',{id,data})}
}
export const base44=demo?client:{...client,entities:new Proxy(client.entities,{get(target,key){return ['Patient','Anamnese','MedicalRecord','AutorizacaoAtendimento'].includes(key)?clinica(key):target[key]}})}
