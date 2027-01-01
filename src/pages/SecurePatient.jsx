import React,{useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {base44} from '@/api/base44Client';
import {clearPrivateSession} from '@/lib/sessionPrivacy';
export default function SecurePatient(){
 const [code,setCode]=useState(''),[data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function request(action,extra={}){
  setBusy(true);setError('');try{const res=(await base44.functions.invoke('healthivoWorkspace',{action,...extra})).data;setData(res);setCode('')}catch(e){setData(null);setError(e.response?.data?.error||'Não foi possível acessar o portal.')}finally{setBusy(false)}
 }
 useEffect(()=>{request('patient_home')},[]);
 const btn='rounded-xl border border-slate-400/40 px-4 py-2';
 return <main className="svTools p-4 max-w-xl mx-auto space-y-3"><header className="corp-card"><h1 className="text-2xl font-semibold">HEALTHIVO Patient</h1><p>Acesso gratuito e individual.</p></header>{data?.patient?<section className="corp-card space-y-3"><h2>{data.patient.full_name}</h2><p>{data.clinic.name}</p>{data.clinic.pilot&&<p className="text-amber-300">Homologação — somente dados fictícios.</p>}<h3>Minhas consultas</h3>{data.appointments?.length?data.appointments.map(a=><article className="corp-card" key={a.id}><p>{new Date(a.start_time).toLocaleString('pt-BR')}</p><small>{{scheduled:'Agendada',confirmed:'Confirmada',completed:'Realizada',cancelled:'Cancelada',no_show:'Não compareceu'}[a.status]||a.status}</small></article>):<p>Nenhuma consulta registrada.</p>}<button className={btn} onClick={()=>{if(confirm('Revogar seu acesso ao portal desta clínica?'))request('patient_revoke',{access_id:data.access_id})}}>Revogar acesso a esta clínica</button></section>:<section className="corp-card space-y-3"><h2>Já sou paciente</h2><form className="grid gap-2" onSubmit={e=>{e.preventDefault();request('patient_redeem',{code:code.trim()})}}><label>Código enviado pela clínica<input className="w-full rounded-xl border bg-transparent p-3" autoComplete="off" required value={code} onChange={e=>setCode(e.target.value)}/></label><button className="rounded-xl bg-[#B8FF36] text-[#111522] p-2" disabled={busy}>Vincular minha conta</button></form>{data?.accesses?.map((a,i)=><button key={a.id} className={btn} onClick={()=>request('patient_home',{access_id:a.id})}>Acesso {i+1}</button>)}</section>}
 {error&&<p role="alert" className="text-rose-300">{error}</p>}<div className="corp-card flex flex-wrap gap-2"><Link className={btn} to="/privacidade">Privacidade</Link><Link className={btn} to="/excluir-conta">Solicitar exclusão de conta</Link><button className={btn} onClick={()=>{setData(null);clearPrivateSession();base44.auth.logout('/login')}}>Sair</button></div></main>
}
