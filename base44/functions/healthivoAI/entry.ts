import {createClientFromRequest} from "npm:@base44/sdk@0.8.54";
import {secrets} from "base44:runtime";
// Pilot only: no commercial subscriptions or personal clinical data.
// No transcripts, patient IDs, or questions are saved in the usage ledger.
const monthId=()=>new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",timeZone:"America/Sao_Paulo"}).format(new Date());
const api="https://api.openai.com/v1/";
function fail(error,status=400){return Response.json({error},{status});}
function tokens(data){const n=Number(data?.usage?.total_tokens);return Number.isFinite(n)&&n>0?n:null;}
async function aiText(prompt,system){
 const res=await fetch(api+"responses",{method:"POST",headers:{Authorization:"Bearer "+secrets.get("OPENAI_API_KEY"),"Content-Type":"application/json"},body:JSON.stringify({model:"gpt-6-luna",store:false,reasoning:{effort:"none"},max_output_tokens:1000,instructions:system,input:prompt}),signal:AbortSignal.timeout(90000)});
 if(!res.ok)throw Error("text_provider");
 const data=await res.json();
 const answer=data.output?.flatMap(x=>x.content||[]).filter(x=>x.type==="output_text").map(x=>x.text).join("\n");
 if(!answer)throw Error("text_empty");
 return {answer,usage:tokens(data)};
}
async function aiAudio(base64,mime){
 const ext={"audio/webm":"webm","audio/ogg":"ogg","audio/mp4":"m4a","audio/mpeg":"mp3","audio/wav":"wav"}[mime];
 if(!ext||typeof base64!=="string"||base64.length>11200000||!(/^[A-Za-z0-9+/=]+$/).test(base64))throw Error("audio_invalid");
 const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
 const form=new FormData();
 form.append("file",new Blob([bytes],{type:mime}),"audio."+ext);form.append("model","gpt-transcribe");form.append("language","pt");form.append("response_format","json");
 const res=await fetch(api+"audio/transcriptions",{method:"POST",headers:{Authorization:"Bearer "+secrets.get("OPENAI_API_KEY")},body:form,signal:AbortSignal.timeout(150000)});
 if(!res.ok)throw Error("audio_provider");
 const data=await res.json();if(!data.text)throw Error("audio_empty");
 return {answer:data.text,usage:tokens(data)};
}
export default async function(req){
 let reservation=null,ledger=null,spent=0,measured=true;
 try{
  const sdk=createClientFromRequest(req),user=await sdk.auth.me().catch(e=>e.status===401?null:Promise.reject(e));
  if(!user||user.role!=="admin"||String(user.email).toLowerCase()!=="edga.abrantes@gmail.com")return fail("Piloto restrito à conta-mãe.",403);
  const body=await req.json().catch(()=>({})),month=monthId(),db=sdk.asServiceRole.entities;ledger=db.HealthivoAIUsage;
  const quotas=await db.HealthivoAIQuota.filter({month},"-created_date",2);
  if(quotas.length>1)return fail("Configuração duplicada. Corrija antes de ativar.",409);
  let quota=quotas[0];
  if(body.action==="configure"){
   const limit=Number(body.monthly_limit);
   if(!Number.isInteger(limit)||limit<0||limit>10000000||body.confirm_test!==true)return fail("Defina um limite e confirme o uso exclusivo de dados fictícios.");
   const payload={month,monthly_limit:limit,enabled:limit>0};
   quota=quota?await db.HealthivoAIQuota.update(quota.id,payload):await db.HealthivoAIQuota.create(payload);
  }
  const entries=await ledger.filter({month},"-created_date",1000);
  const known=entries.reduce((n,e)=>n+(Number(e.actual_tokens)||0),0);
  const pending=entries.filter(e=>e.state==="pending"||e.state==="unmeasured");
  const held=pending.reduce((n,e)=>n+Number(e.reserved_tokens||0),0);
  const status={month,limit:quota?.monthly_limit||0,enabled:quota?.enabled===true,used:known,reserved:held,unmeasured:pending.length,history:entries.slice(0,20).map(e=>({id:e.id,operation:e.operation,state:e.state,actual_tokens:e.actual_tokens,created_date:e.created_date}))};
  if(body.action==="status"||body.action==="configure")return Response.json(status);
  if(!["ask","scribe","transcribe_question"].includes(body.action))return fail("Ação inválida.");
  if(body.confirm_test!==true)return fail("Confirme que não há dados reais de pacientes.");
  if(!status.enabled||!status.limit||held||entries.length>=1000)return fail("IA indisponível: configure a cota de teste ou verifique consumos pendentes.",409);
  const reserve=body.action==="ask"?8000:body.action==="scribe"?120000:100000;
  if(known+reserve>status.limit)return fail("Cota de IA insuficiente para reservar este processamento. O registro manual continua disponível.",402);
  // The ledger reserves before contacting the provider. No top-ups or charges to clinic cards.
  reservation=await ledger.create({month,operation:body.action,state:"pending",reserved_tokens:reserve,actual_tokens:0,model:body.action==="ask"?"gpt-6-luna":"gpt-transcribe"});
  // Recheck after reservation; the pilot rejects simultaneous calls instead of letting both use the quota.
  const open=(await ledger.filter({month,state:"pending"},"-created_date",3));
  if(open.length!==1||open[0].id!==reservation.id){await ledger.update(reservation.id,{state:"failed",reserved_tokens:0});return fail("Há outro processamento em andamento.",409)}
  let result;
  if(body.action==="ask"){
   const question=String(body.question||"").trim();if(!question||question.length>2000){await ledger.update(reservation.id,{state:"failed",reserved_tokens:0});return fail("Pergunta inválida.");}
   // Aggregate indicators only, no names, contact information or medical records.
   const now=new Date(),todayStart=now.toISOString().slice(0,10)+"T00:00:00-03:00",todayEnd=new Date(Date.parse(todayStart)+86400000).toISOString();
   const range={start_time:{$gte:new Date(todayStart).toISOString(),$lt:todayEnd}};
   const [total,confirmed,missed,cancelled,leads]=await Promise.all([db.Appointment.count(range),db.Appointment.count({...range,status:"confirmed"}),db.Appointment.count({...range,status:"no_show"}),db.Appointment.count({...range,status:"cancelled"}),db.Lead.count()]);
   const ctx={periodo:"hoje, horário de Brasília",total,confirmed,missed,cancelled,leads_total:leads};
   result=await aiText(JSON.stringify({indicadores:ctx,pergunta:question}),"Você é a assistente de gestão HEALTHIVO. Responda em português, concisamente. Use apenas dados agregados informados, indique limites e não invente métricas. Sem acesso a prontuários, sem diagnóstico, prescrição ou ação automática. Não solicite dados pessoais. Sugira ações administrativas.");
   measured=result.usage!==null;spent=result.usage||0;
  }else{
   const audio=await aiAudio(body.audio_base64,body.mime);
   measured=audio.usage!==null;spent=audio.usage||0;
   if(body.action==="scribe"){
    if(audio.answer.length>35000)return (await ledger.update(reservation.id,{state:measured?"completed":"unmeasured",actual_tokens:spent,reserved_tokens:measured?0:reserve}),Response.json({answer:audio.answer,transcript:audio.answer,warning:"Transcrição extensa. Faça a revisão manual."}));
    result=await aiText(audio.answer,"Resuma somente fatos clínicos explicitamente relatados, em português do Brasil, estruturando motivo, histórico relevante, avaliação relatada, procedimentos propostos ou executados e retorno, quando mencionados. Ignore conversas sociais irrelevantes. Não faça diagnóstico, não invente doses, não recomende tratamento. Diferencie planejamento do realizado e marque fatos incertos. Produza um rascunho para revisão humana.");
    measured=measured&&result.usage!==null;spent+=result.usage||0;
    result.transcript=audio.answer;
   }else result=audio;
  }
  await ledger.update(reservation.id,{state:measured?"completed":"unmeasured",actual_tokens:spent,reserved_tokens:measured?0:reserve});
  return Response.json({answer:result.answer,transcript:result.transcript||null,actual_tokens:measured?spent:null});
 }catch{
  if(reservation&&ledger)await ledger.update(reservation.id,{state:"unmeasured",actual_tokens:spent}).catch(()=>{});
  return fail("Falha no processamento. O áudio permanece no dispositivo; confira a cota antes de tentar novamente.",502);
 }
}
