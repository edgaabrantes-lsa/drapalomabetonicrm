import React,{useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {base44} from "@/api/base44Client";
export default function PrimeiraConsulta(){
 const [user,setUser]=useState(undefined),[name,setName]=useState(""),[phone,setPhone]=useState(""),[modality,setModality]=useState("presencial"),[date,setDate]=useState(""),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState("");
 useEffect(()=>{base44.auth.me().then(u=>{setUser(u);setName(u.full_name||"")}).catch(()=>setUser(null))},[]);
 async function submit(e){e.preventDefault();setBusy(true);setError("");try{await base44.functions.invoke("primeiraConsulta",{action:"request",name,phone,modality,preferred_date:date});setDone(true)}catch(e){setError(e.response?.data?.error||"Não foi possível solicitar a consulta.")}finally{setBusy(false)}}
 return <main className="min-h-screen bg-[#111522] text-[#DCE3EF] p-5 grid place-items-center"><section className="bg-[#1E263B] border border-[#536684] rounded-3xl p-6 w-full max-w-lg grid gap-4">
 <Link to="/portal-paciente" className="text-sm text-[#98A9C4]">Voltar à área do paciente</Link><h1 className="text-2xl font-semibold">Primeira consulta</h1><p className="text-sm text-[#98A9C4]">Solicite atendimento on-line ou presencial. A clínica confirmará o horário com você; não é uma reserva automática.</p>
 {user===undefined?<p>Verificando sua conta…</p>:!user?<><Link className="bg-[#B8FF36] text-[#111522] rounded-xl p-3 text-center font-semibold" to="/register?returnTo=%2Fprimeira-consulta">Criar conta gratuita</Link><Link className="border border-[#536684] rounded-xl p-3 text-center" to="/login?returnTo=%2Fprimeira-consulta">Já tenho conta</Link></>:done?<p role="status" className="text-[#B8FF36]">Solicitação enviada. Aguarde o contato da clínica.</p>:<form onSubmit={submit} className="grid gap-3">
 <label className="grid gap-1 text-sm">Nome completo<input required value={name} maxLength={120} onChange={e=>setName(e.target.value)} className="bg-[#111522] rounded-xl border border-[#536684] p-3"/></label><label className="grid gap-1 text-sm">Telefone de contato<input type="tel" required value={phone} maxLength={20} onChange={e=>setPhone(e.target.value)} className="bg-[#111522] rounded-xl border border-[#536684] p-3"/></label>
 <label className="grid gap-1 text-sm">Modalidade<select value={modality} onChange={e=>setModality(e.target.value)} className="bg-[#111522] rounded-xl border border-[#536684] p-3"><option value="presencial">Presencial</option><option value="online">On-line</option></select></label>
 <label className="grid gap-1 text-sm">Data de preferência<input type="date" required min={new Date().toISOString().slice(0,10)} value={date} onChange={e=>setDate(e.target.value)} className="bg-[#111522] rounded-xl border border-[#536684] p-3"/></label>
 {error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}
 <label className="flex gap-2 text-sm"><input required type="checkbox"/> Autorizo a clínica a entrar em contato sobre esta solicitação.</label>
 <button className="bg-[#B8FF36] text-[#111522] rounded-xl p-3 font-semibold disabled:opacity-50" disabled={busy}>{busy?"Enviando…":"Solicitar consulta"}</button></form>}
 </section></main>
}
