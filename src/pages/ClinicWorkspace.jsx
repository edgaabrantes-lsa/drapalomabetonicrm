import React,{useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {base44} from '@/api/base44Client';
import {clearPrivateSession} from '@/lib/sessionPrivacy';
import WorkspaceMembers from '@/components/assinaturas/WorkspaceMembers';
const labels={patient:'Pacientes',service:'Serviços',appointment:'Agenda',note:'Prontuário',consent:'Autorizações',asset:'Fotos privadas'};
const call=async(action,rest={})=>(await base44.functions.invoke('healthivoWorkspace',{action,...rest})).data;
const empty={patient:{full_name:'',email:'',phone:'',birth_date:'',status:'active'},service:{name:'',duration_minutes:60,price_cents:0,status:'active'},appointment:{patient_id:'',professional_id:'',service_id:'',start_time:'',status:'scheduled'},note:{patient_id:'',notes:''},consent:{patient_id:'',photos:false,audio:false,ai:false,consent_version:'2027.01.01'}};
const ctrl='w-full rounded-xl border border-slate-400/40 bg-transparent px-3 py-2';
const btn='rounded-xl px-4 py-2 border border-slate-400/40 bg-white/5';
const primary='rounded-xl px-4 py-2 bg-[#B8FF36]/90 text-[#111522] font-semibold';
export default function ClinicWorkspace(){
 const [ctx,setCtx]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[tab,setTab]=useState('patient'),[items,setItems]=useState([]),[patients,setPatients]=useState([]),[services,setServices]=useState([]),[staff,setStaff]=useState([]),[patient,setPatient]=useState(''),[form,setForm]=useState({}),[edit,setEdit]=useState(''),[busy,setBusy]=useState(false),[invite,setInvite]=useState(''),[file,setFile]=useState(null),[more,setMore]=useState(false);
 const [page,setPage]=useState(0);
 const err=e=>{const status=e.response?.status;setError(e.response?.data?.error||'Não foi possível concluir.');if([401,402,403].includes(status)){setItems([]);setPatients([]);setServices([]);setStaff([]);setInvite('');if(status===401||status===403)setCtx(null);if(status===402)setCtx(c=>c?{...c,clinic:{...c.clinic,active:false}}:null)}};
 async function bootstrap(){setLoading(true);try{const c=await call('bootstrap');setCtx(c);setTab(c.rights.read[0]||'patient')}catch(e){setCtx(null);setError(e.response?.data?.error||'Sem vínculo ativo com uma clínica.')}finally{setLoading(false)}}
 useEffect(()=>{bootstrap()},[]);
 const canRead=k=>ctx?.rights?.read?.includes(k),canWrite=k=>ctx?.rights?.write?.includes(k);
 async function reload(){
  if(!ctx?.clinic.active||tab==='team')return;
  setError('');try{
   if(canRead('patient'))setPatients((await call('list',{kind:'patient',limit:100})).items||[]);
   if(canRead('service'))setServices((await call('list',{kind:'service',limit:100})).items||[]);
   if(tab==='appointment')setStaff((await call('professionals')).items||[]);
   if(['note','consent','asset'].includes(tab)&&!patient){setItems([]);setMore(false);return}
   const res=await call('list',{kind:tab,patient_id:patient,limit:30,skip:page*30});setItems(res.items||[]);setMore(res.has_more===true);
  }catch(e){err(e)}
 }
 useEffect(()=>{setItems([]);reload()},[ctx?.clinic?.id,ctx?.clinic?.active,tab,patient,page]);
 useEffect(()=>{setForm({...empty[tab],patient_id:patient});setEdit('');setInvite('');setFile(null)},[tab,patient]);
 function selectTab(k){setPage(0);setTab(k)}
 const set=(k,v)=>setForm(f=>({...f,[k]:v}));
 const input=(k,label,type='text',required=false)=><label className="block text-sm">{label}<input className={ctrl} type={type} value={form[k]??''} required={required} onChange={e=>set(k,type==='number'?Number(e.target.value):e.target.value)}/></label>;
 const select=(k,label,options)=><label className="block text-sm">{label}<select required className={ctrl+' bg-[#1E263B] text-[#DCE3EF]'} value={form[k]||''} onChange={e=>set(k,e.target.value)}><option value="">Selecione</option>{options.map(o=><option key={o.id} value={o.id}>{o.full_name||o.name}</option>)}</select></label>;
 async function save(e){e.preventDefault();setBusy(true);setError('');try{let data={...form};if(tab==='appointment')data.start_time=new Date(data.start_time).toISOString();await call(edit?'update':'create',{kind:tab,record_id:edit||undefined,data});setEdit('');setForm({...empty[tab],patient_id:patient});await reload()}catch(e){err(e)}finally{setBusy(false)}}
 async function invitePatient(id){setBusy(true);try{const r=await call('invite_patient',{record_id:id});setInvite(r.code)}catch(e){err(e)}finally{setBusy(false)}}
 async function upload(){if(!file||!patient)return;setBusy(true);try{if(file.size>5*1024*1024)throw Error('Arquivo maior que 5 MB.');const data=await new Promise((res,rej)=>{const rd=new FileReader();rd.onload=()=>res(String(rd.result).split(',')[1]);rd.onerror=rej;rd.readAsDataURL(file)});await call('upload_asset',{patient_id:patient,mime:file.type,base64:data});setFile(null);await reload()}catch(e){err(e)}finally{setBusy(false)}}
 async function openAsset(r){setBusy(true);try{const x=await call('asset_url',{record_id:r.id});if(!/^https:\/\//.test(x.signed_url||''))throw Error();const a=document.createElement('a');a.href=x.signed_url;a.target='_blank';a.rel='noopener noreferrer';a.click()}catch(e){err(e)}finally{setBusy(false)}}
 function signout(){setCtx(null);setItems([]);clearPrivateSession();base44.auth.logout('/login')}
 if(loading)return <p className="p-6" role="status">Verificando acesso à clínica…</p>;
 if(!ctx)return <main className="svTools max-w-md mx-auto p-5"><section className="corp-card space-y-3"><h1>Acesso da equipe</h1><p role="status">{error||'Peça à administração para conferir seu vínculo.'}</p><Link className={btn} to="/paciente-seguro">Sou paciente</Link><Link className={btn} to="/privacidade">Privacidade e conta</Link><button className={btn} onClick={signout}>Sair</button></section></main>;
 return <main className="svTools max-w-5xl mx-auto p-4 md:p-6 space-y-4 min-h-screen"><header className="corp-card flex flex-wrap justify-between gap-3"><div><p className="text-sm">HEALTHIVO</p><h1 className="text-2xl font-semibold">{ctx.clinic.name}</h1><p className="text-xs">{ctx.clinic.pilot?'Homologação · somente dados fictícios':'Ambiente individual da clínica'}</p></div><button className={btn} onClick={signout}>Sair</button></header>
 <nav className="flex flex-wrap gap-2"><Link className={btn} to="/privacidade">Privacidade</Link><Link className={btn} to="/mfa">Verificação em duas etapas</Link></nav>
 {!ctx.clinic.active?<section className="corp-card"><h2>Acesso profissional suspenso</h2><p>A assinatura está indisponível. Seus registros permanecem protegidos. Solicite assistência à administração.</p><button className={btn} onClick={bootstrap}>Atualizar situação</button></section>:<>
 <nav className="flex gap-2 flex-wrap">{ctx.rights.read.map(k=><button key={k} className={tab===k?primary:btn} onClick={()=>selectTab(k)}>{labels[k]}</button>)}{['owner','manager'].includes(ctx.role)&&<button className={tab==='team'?primary:btn} onClick={()=>selectTab('team')}>Equipe</button>}</nav>
 {tab==='team'?<section className="corp-card"><WorkspaceMembers tenantId={ctx.clinic.id}/></section>:<>
 <section className="corp-card space-y-3"><h2 className="text-xl font-semibold">{labels[tab]}</h2>
 {['note','consent','asset'].includes(tab)&&<label className="block">Paciente<select className={ctrl+' bg-[#1E263B] text-[#DCE3EF]'} value={patient} onChange={e=>{setPage(0);setPatient(e.target.value)}}><option value="">Selecione</option>{patients.map(p=><option key={p.id} value={p.id}>{p.full_name}</option>)}</select></label>}
 {canWrite(tab)&&tab!=='asset'&&(!['note','consent'].includes(tab)||patient)&&<form className="grid gap-3" onSubmit={save}>
 {tab==='patient'&&<>{input('full_name','Nome','text',true)}{input('email','E-mail','email')}{input('phone','Telefone')}{input('birth_date','Nascimento','date')}</>}
 {tab==='service'&&<>{input('name','Serviço','text',true)}{input('duration_minutes','Duração (minutos)','number',true)}{input('price_cents','Preço em centavos','number',true)}</>}
 {tab==='appointment'&&<>{select('patient_id','Paciente',patients)}{select('professional_id','Profissional',staff)}{select('service_id','Serviço',services)}{input('start_time','Data e horário','datetime-local',true)}<label>Situação<select className={ctrl+' bg-[#1E263B] text-[#DCE3EF]'} value={form.status||'scheduled'} onChange={e=>set('status',e.target.value)}>{[['scheduled','Agendada'],['confirmed','Confirmada'],['completed','Realizada'],['cancelled','Cancelada'],['no_show','Não compareceu']].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label></>}
 {tab==='note'&&<label>Registro clínico (manual)<textarea className={ctrl} required maxLength={20000} rows={5} value={form.notes||''} onChange={e=>set('notes',e.target.value)}/></label>}
 {tab==='consent'&&<><p className="text-sm">Registre a decisão expressa do paciente. Áudio e IA não são ativados neste piloto.</p>{[['photos','Fotografias para prontuário'],['audio','Gravação opcional'],['ai','Processamento externo de IA']].map(([k,l])=><label className="flex items-center gap-2" key={k}><input type="checkbox" checked={form[k]===true} onChange={e=>set(k,e.target.checked)}/>{l}</label>)}<label className="flex items-center gap-2"><input type="checkbox" required checked={form.confirm_patient_choice===true} onChange={e=>set('confirm_patient_choice',e.target.checked)}/>Confirmei a decisão livre do paciente.</label></>}
 <div className="flex flex-wrap gap-2"><button className={primary} disabled={busy}>{edit?'Salvar alteração':'Registrar'}</button>{edit&&<button type="button" className={btn} onClick={()=>{setEdit('');setForm({...empty[tab],patient_id:patient})}}>Cancelar</button>}</div></form>}
 {tab==='asset'&&patient&&<div className="space-y-2"><p className="text-sm">JPEG ou PNG de até 5 MB, mediante autorização. Arquivo privado; link temporário.</p><input type="file" accept="image/jpeg,image/png" onChange={e=>setFile(e.target.files?.[0]||null)}/><button className={primary} disabled={!file||busy} onClick={upload}>Anexar foto privada</button></div>}
 {error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}</section>
 {invite&&<section className="corp-card space-y-2"><p>Convite do paciente (72 horas, uso único)</p><p className="break-all text-xs">{invite}</p><button className={btn} onClick={()=>navigator.clipboard.writeText(location.origin+'/paciente-seguro · Código: '+invite)}>Copiar código e endereço</button><a className={btn} href={'https://wa.me/?text='+encodeURIComponent('Seu acesso gratuito à HEALTHIVO: '+location.origin+'/paciente-seguro\nCódigo: '+invite)} target="_blank" rel="noopener noreferrer">Enviar manualmente pelo WhatsApp</a><button className={btn} onClick={()=>setInvite('')}>Ocultar</button></section>}
 <section className="space-y-2">{items.length===0?<p className="corp-card">Nenhum registro nesta seleção.</p>:items.map(r=><article className="corp-card space-y-2" key={r.id}><strong>{r.full_name||r.name||(tab==='appointment'?(patients.find(p=>p.id===r.patient_id)?.full_name||'Consulta'):'Registro')}</strong>{tab==='appointment'&&<p>{new Date(r.start_time).toLocaleString('pt-BR')} · {r.status}</p>}{tab==='patient'&&<p className="text-sm break-all">{r.email||'Sem e-mail'} · {r.phone||'Sem telefone'}</p>}{tab==='service'&&<p>{r.duration_minutes} min · {(r.price_cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</p>}{tab==='note'&&<p className="whitespace-pre-wrap break-words">{r.notes}</p>}{tab==='consent'&&<p className="text-sm">Fotos: {r.photos?'sim':'não'} · Áudio: {r.audio?'sim':'não'} · IA: {r.ai?'sim':'não'}</p>}{tab==='asset'&&<button className={btn} onClick={()=>openAsset(r)}>Abrir arquivo temporário</button>}
 <div className="flex flex-wrap gap-2">{canWrite(tab)&&['patient','service','appointment'].includes(tab)&&<button className={btn} onClick={()=>{setEdit(r.id);setForm({...r,start_time:r.start_time?new Date(Date.parse(r.start_time)-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16):''});window.scrollTo({top:0,behavior:'smooth'})}}>Editar</button>}{tab==='patient'&&['owner','manager','reception','professional'].includes(ctx.role)&&<button className={btn} disabled={busy} onClick={()=>invitePatient(r.id)}>Gerar código do portal</button>}</div></article>)}
 <div className="flex gap-2"><button className={btn} disabled={page===0} onClick={()=>setPage(x=>x-1)}>Anterior</button><button className={btn} disabled={!more} onClick={()=>setPage(x=>x+1)}>Próxima</button></div></section></>}</>}
 </main>;
}
