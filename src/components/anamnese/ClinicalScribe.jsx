import React, {useEffect,useRef,useState} from "react";
import {Mic,Pause,Play,Square,Download} from "lucide-react";
import {base44} from "@/api/base44Client";
import {usePermissions} from "@/lib/PermissionsContext";

export default function ClinicalScribe({value,onChange,readOnly}) {
 const {user}=usePermissions(); const pilot=user?.role==="admin"&&user.email?.toLowerCase()==="edga.abrantes@gmail.com";
 const [test,setTest]=useState(false),[processing,setProcessing]=useState(false),[transcript,setTranscript]=useState("");
 const recorded=useRef(null);
 const [consent,setConsent]=useState(false),[status,setStatus]=useState("idle"),[url,setUrl]=useState(""),[error,setError]=useState(""),[seconds,setSeconds]=useState(0),[draft,setDraft]=useState(value);
 const stream=useRef(null), recorder=useRef(null), chunks=useRef([]), audio=useRef(""), alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;stream.current?.getTracks().forEach(t=>t.stop()); if(audio.current)URL.revokeObjectURL(audio.current);}},[]);
 useEffect(()=>{if(status!=="recording")return;const timer=setInterval(()=>setSeconds(s=>s+1),1000);return()=>clearInterval(timer)},[status]);
 async function start(){
  if(!consent||readOnly)return;setError("");setStatus("requesting");
  try{
   if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined")throw Error("Gravação não suportada neste navegador.");
   const media=await navigator.mediaDevices.getUserMedia({audio:true});
   if(!alive.current){media.getTracks().forEach(t=>t.stop());return;}
   stream.current=media;chunks.current=[];setSeconds(0);
   if(audio.current){URL.revokeObjectURL(audio.current);audio.current="";setUrl("");}
   const r=new MediaRecorder(media);recorder.current=r;
   r.ondataavailable=e=>{if(e.data.size)chunks.current.push(e.data)};
   r.onstop=()=>{media.getTracks().forEach(t=>t.stop());if(!alive.current)return;const blob=new Blob(chunks.current,{type:r.mimeType||"audio/webm"});if(!blob.size){setError("Nenhum áudio capturado.");setStatus("idle");return;}recorded.current=blob;audio.current=URL.createObjectURL(blob);setUrl(audio.current);setStatus("recorded")};
   r.onerror=()=>{media.getTracks().forEach(t=>t.stop());if(alive.current){setError("Falha na gravação.");setStatus("idle")}};
   r.start(1000);setStatus("recording");
  }catch(e){stream.current?.getTracks().forEach(t=>t.stop());setError(e.message||"Não foi possível acessar o microfone.");setStatus("idle")}
 }
 async function summarize(){if(!pilot||!test||!consent||!recorded.current)return;setProcessing(true);setError("");try{if(recorded.current.size>8*1024*1024)throw Error("O piloto aceita até 8 MB. Preserve o áudio e use o registro manual.");const audio_base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.readAsDataURL(recorded.current)});const res=await base44.functions.invoke("healthivoAI",{action:"scribe",confirm_test:true,audio_base64,mime:recorded.current.type.split(";")[0]});if(!res.data?.answer)throw Error("Sem resumo");setTranscript(res.data.transcript||"");setDraft(res.data.answer)}catch(e){setError(e.response?.data?.error||e.message)}finally{setProcessing(false)}}
 const recording=status==="recording"||status==="paused";
 const stop=()=>{if(recorder.current?.state!=="inactive")recorder.current?.stop()};
 return <section className="svPlate grid gap-3"><h3 className="text-base font-semibold text-[#DCE3EF] flex items-center gap-2"><Mic size={18} className="text-[#B8FF36]"/> Registro do atendimento</h3>
 {readOnly?<p className="whitespace-pre-wrap">{value||"Sem resumo registrado."}</p>:<>
 <p className="text-sm text-[#98A9C4]">Opcional. O microfone começa desligado; registre apenas com autorização. O áudio permanece no dispositivo, exceto quando a conta-mãe aciona expressamente a transcrição de teste. Não envie gravações reais neste piloto.</p>
 <label className="flex items-start gap-2 text-sm text-[#DCE3EF]"><input type="checkbox" checked={consent} disabled={recording||status==="requesting"} onChange={e=>setConsent(e.target.checked)}/> Confirmo que o paciente autorizou a gravação.</label>
 <div className="flex flex-wrap items-center gap-2">
 {!recording&&<button type="button" disabled={!consent||status==="requesting"} className="px-3 py-2 border border-[#536684] rounded-xl disabled:opacity-40" onClick={start}><Mic size={15} className="inline mr-1"/> {status==="requesting"?"Solicitando acesso…":"Iniciar gravação"}</button>}
 {recording&&<><span role="status" className="text-rose-300 font-mono">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")} · {status==="paused"?"Pausada":"Gravando"}</span><button type="button" className="px-3 py-2 border rounded-xl" onClick={()=>{if(status==="recording"){recorder.current.pause();setStatus("paused")}else{recorder.current.resume();setStatus("recording")}}}>{status==="recording"?<Pause size={16}/>:<Play size={16}/>}</button><button type="button" className="px-3 py-2 border rounded-xl" onClick={stop}><Square size={15} className="inline mr-1"/> Finalizar</button></>}
 </div>
 {error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}
 {url&&<div className="grid gap-2"><audio controls src={url} className="w-full"/><a href={url} download={"atendimento."+(recorder.current?.mimeType?.includes("mp4")?"m4a":"webm")} className="text-sm underline"><Download size={16} className="inline"/> Salvar áudio localmente</a><button type="button" onClick={()=>{URL.revokeObjectURL(audio.current);audio.current="";setUrl("");setStatus("idle")}} className="text-sm underline">Descartar áudio</button></div>}
 {pilot&&url&&<div className="grid gap-2 border border-[#536684] p-3 rounded-xl"><label className="flex gap-2 text-sm"><input type="checkbox" checked={test} onChange={e=>setTest(e.target.checked)}/> Este áudio é um teste fictício, sem dados reais, e autorizo o processamento pela IA.</label><button type="button" disabled={!test||processing||!consent} onClick={summarize} className="border border-[#536684] rounded-xl p-2 disabled:opacity-40">{processing?"Transcrevendo e estruturando…":"Transcrever e gerar rascunho (piloto)"}</button>{transcript&&<details><summary>Revisar transcrição original (temporária)</summary><p className="whitespace-pre-wrap text-sm">{transcript}</p></details>}</div>}
 <label className="grid gap-2 text-[#DCE3EF] text-sm">Resumo clínico revisado<textarea rows={4} value={draft} onChange={e=>setDraft(e.target.value)} className="rounded-xl bg-[#111522] border border-[#536684] p-3" placeholder="Registre queixa, histórico relevante, conduta e observações. Omita conversas não clínicas."/></label>
 <button type="button" disabled={draft===value||recording||processing} onClick={()=>onChange(draft.trim())} className="rounded-xl px-3 py-2 bg-[#B8FF36] text-[#111522] font-semibold disabled:opacity-50">Confirmar resumo no dossiê</button>
 </>}
 </section>;
}
