import React,{useState} from "react";
import {base44} from "@/api/base44Client";
import {MessageCircle,Copy} from "lucide-react";
import {whatsappLink} from "@/components/portalPaciente/portalConfig";
export default function PortalInviteButton({patient}){
 const [busy,setBusy]=useState(false),[code,setCode]=useState(""),[error,setError]=useState("");
 async function generate(e){e?.stopPropagation();setError("");setBusy(true);try{const r=await base44.functions.invoke("portalPaciente",{action:"gerar_link",patient_id:patient.id});if(!r.data?.access_token)throw Error("Convite não gerado.");setCode(r.data.access_token)}catch(e){setError(e.response?.data?.error||e.message)}finally{setBusy(false)}}
 const msg="Olá! Seu acesso gratuito ao HEALTHIVO Patient foi convidado pela clínica. Abra "+window.location.origin+"/portal-paciente, entre com o e-mail cadastrado e cole o código: "+code+". Válido por 72 horas. Não compartilhe.";
 const link=whatsappLink(patient.whatsapp||patient.phone,msg);
 return <div className="w-full mt-2" onClick={e=>e.stopPropagation()}><button type="button" onClick={generate} disabled={busy} className="w-full px-3 py-2 text-sm border rounded-xl border-[#536684] text-[#DCE3EF]"><MessageCircle size={15} className="inline mr-2"/>{busy?"Gerando…":"Gerar convite do paciente"}</button>
 {error&&<p role="alert" className="mt-2 text-xs text-rose-300">{error}</p>}{code&&<div className="grid gap-2 mt-2"><input readOnly value={code} className="w-full p-2 text-sm bg-[#111522] border rounded-xl border-[#536684]"/><p className="text-xs text-[#98A9C4]">Uso único · 72h · confirmação do e-mail cadastrado.</p>
 <button type="button" onClick={()=>navigator.clipboard.writeText(msg).catch(()=>setError("Não foi possível copiar. Selecione o código."))} className="p-2 border rounded-xl"><Copy size={15} className="inline mr-1"/>Copiar mensagem</button>{link&&<a className="bg-[#B8FF36] text-[#111522] p-2 rounded-xl text-center font-semibold" href={link} target="_blank" rel="noopener noreferrer">Abrir WhatsApp e enviar manualmente</a>}</div>}</div>
}
