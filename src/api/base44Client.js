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
// Não espalhar o SDK: `...client` avalia getters como `asServiceRole`,
// que exigem credencial de servidor e quebram a inicialização pública.
// O Proxy delega apenas a propriedade realmente solicitada, sem tocar no getter privilegiado.
const entidadesClinicas = ['Patient','Anamnese','MedicalRecord','AutorizacaoAtendimento'];
const entidades = new Proxy(client.entities, {
  get(target, key) {
    if (typeof key === 'string' && entidadesClinicas.includes(key)) return clinica(key);
    return Reflect.get(target, key, target);
  }
});
export const base44 = demo ? client : new Proxy(client, {
  get(target, key) {
    if (key === 'entities') return entidades;
    if (key === 'asServiceRole') throw new Error('Operações administrativas devem ser executadas no servidor.');
    return Reflect.get(target, key, target);
  }
});
