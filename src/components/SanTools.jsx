import React,{useState} from 'react'
import {base44} from '@/api/base44Client'
import {usePermissions} from '@/lib/PermissionsContext'
export function Gestor({agenda,leads,low}){
 const {perfil}=usePermissions(),[reply,R]=useState(''),[busy,B]=useState(false)
 if(!['super_admin','gestor'].includes(perfil))return null
 async function ask(e){e.preventDefault();B(true)
 const counts={horariosHoje:agenda.length,confirmados:agenda.filter(a=>a.status==='confirmed').length,faltas:agenda.filter(a=>a.status==='no_show').length,cancelados:agenda.filter(a=>a.status==='cancelled').length,estoqueBaixo:low,leadsNaAmostra:leads.length}
 try{const res=await base44.integrations.Core.InvokeLLM({prompt:'Responda brevemente como assistente de gestão de clínica. Somente dados agregados, sem recomendações clínicas. Não invente métricas. Informe limites da amostra. Indicadores '+JSON.stringify(counts)+' Pergunta: '+e.target.elements.q.value})
 R(String(res))}catch{R('Análise indisponível. Confira a conexão e os créditos de integração.')}finally{B(false)}}
 return <details className="svPlate svTools mb-4"><summary>Assistente de gestão</summary><form onSubmit={ask}><select name="q" aria-label="Análise"><option>Como está a agenda de hoje?</option><option>Como reduzir faltas e cancelamentos?</option><option>O que exige atenção no estoque?</option></select><button disabled={busy}>{busy?'Analisando…':'Analisar indicadores'}</button></form><p role="status">{reply}</p></details>
}
export function Espera({patients,agenda,day,blocks,pick}){
 const [items,L]=useState([]),[msg,M]=useState('')
 async function load(){try{L(await base44.entities.WaitingList.filter({status:'waiting'},'created_date',200))}catch{M('Sem acesso à fila.')}}
 async function add(e){e.preventDefault();const form=e.target,p=patients.find(x=>x.id===form.elements.p.value)
 if(!p?.phone)return M('Confira o telefone no cadastro.')
 try{await base44.entities.WaitingList.create({patient_id:p.id,patient_name:p.full_name,phone:p.phone,procedure_name:form.elements.proc.value,preferred_time:form.elements.turno.value,status:'waiting'});form.reset();M('Incluído na lista.');await load()}catch{M('Não foi possível salvar.')}}
 function suggest(w){
 const hours=Array.from({length:day.getDay()===6?4:9},(_,i)=>i+9)
 const slot=hours.map(h=>new Date(day.getFullYear(),day.getMonth(),day.getDate(),h)).find(d=>day.getDay()!==0&&d>Date.now()&&(w.preferred_time==='any'||!w.preferred_time||w.preferred_time===(d.getHours()<12?'morning':'afternoon'))&&!blocks(d)&&!agenda.some(a=>!['cancelled','no_show'].includes(a.status)&&Date.parse(a.start_time)<+d+3600000&&(Date.parse(a.end_time)||Date.parse(a.start_time)+3600000)>+d))
 if(!slot)return M('Nenhum encaixe de 60 min encontrado nesse dia.')
 pick({patient_id:w.patient_id,patient_name:w.patient_name,procedure_name:w.procedure_name,start_time:slot.toISOString(),duration_minutes:60,status:'scheduled',waiting_id:w.id})
 }
 return <details className="svPlate svTools mb-4" onToggle={e=>e.currentTarget.open&&load()}><summary>Lista de espera e encaixes</summary>
 <form onSubmit={add}><select aria-label="Paciente" required name="p"><option value="">Paciente</option>{patients.map(p=><option key={p.id} value={p.id}>{p.full_name}</option>)}</select><input name="proc" required placeholder="Procedimento"/><select name="turno" aria-label="Preferência"><option value="any">Qualquer turno</option><option value="morning">Manhã</option><option value="afternoon">Tarde</option></select><button>Incluir</button></form>
 <p role="status">{msg}</p>{items.map(w=><p key={w.id}>{w.patient_name} · {w.procedure_name}<button onClick={()=>suggest(w)}>Sugerir em {day.toLocaleDateString('pt-BR')}</button><button onClick={async()=>{try{await base44.entities.WaitingList.update(w.id,{status:'cancelled'});load()}catch{M('Não foi possível retirar da fila')}}}>Retirar</button></p>)}</details>
}
export function PedidosConta(){
 const [list,L]=useState(null),[msg,M]=useState('')
 async function load(){try{if((await base44.auth.me()).role==='admin')L(await base44.entities.PedidoConta.list('-created_date',200))}catch{M('Não foi possível consultar os pedidos.')}}
 React.useEffect(()=>{load()},[])
 if(!list)return <p>{msg}</p>
 return <details className="svPlate svTools"><summary>Solicitações de privacidade</summary><p>Confira a identidade e execute o pedido antes de marcar como concluído. Alterar o status não exclui a conta.</p>{list.map(x=><p key={x.id}>{x.tipo} · {x.created_by} · {x.id} <select aria-label="Situação" value={x.estado||'Recebido'} onChange={async e=>{try{await base44.entities.PedidoConta.update(x.id,{estado:e.target.value});load()}catch{M('Falha ao atualizar.')}}}><option>Recebido</option><option>Em análise</option><option>Concluído</option></select></p>)}{msg}</details>
}