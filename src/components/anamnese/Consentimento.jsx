import React,{useState} from 'react'
import {base44} from '@/api/base44Client'
import {useQuery} from '@tanstack/react-query'
import {demo} from '@/lib/svDemo'
const version='2026.12.29'
export default function Consentimento({patient}){
const {data=[],refetch,isLoading,isError}=useQuery({queryKey:['autorizacoes',patient.id],queryFn:()=>base44.entities.AutorizacaoAtendimento.filter({patient_id:patient.id},'-created_date',50)})
const [busy,set]=useState(false),[msg,status]=useState('')
const last=data[0]
async function save(e){
e.preventDefault();set(true);const form=e.currentTarget,fd=new FormData(form)
try{
const nome=String(fd.get('nome')).trim()
if(nome.length<3)throw Error()
await base44.entities.AutorizacaoAtendimento.create({patient_id:patient.id,versao:version,declarante:nome,vinculo:fd.get('vinculo'),fotos:fd.has('fotos'),lembretes:fd.has('lembretes'),ciencia:true})
form.reset();await refetch();status(demo?'Escolhas simuladas.':'Escolhas registradas.')
}catch{status('Confira o nome e tente novamente. Não considere a autorização concedida.')}finally{set(false)}
}
return <details className="svTools svConsent"><summary>Autorizações do atendimento</summary><div>
<p>{patient.full_name} · Versão {version}</p>
{isLoading?'Carregando…':isError?'Consulta indisponível.':last?<p>Última escolha · Fotos {last.fotos?'autorizadas':'recusadas'} · Lembretes {last.lembretes?'autorizados':'recusados'}</p>:'Nenhuma decisão registrada.'}
<p>Entregue o aparelho ao paciente ou responsável para ler e escolher. Para retirar permissão, registre uma nova decisão deixando desmarcada a opção correspondente. A equipe deve conferir a decisão mais recente antes de cada uso.</p>
<form onSubmit={save} style={{display:'block'}}>
<label><input name="fotos" type="checkbox"/>Autorizo fotografias para acompanhamento no prontuário desta clínica. Não autorizo divulgação ou envio para IA.</label>
<label><input name="lembretes" type="checkbox"/>Autorizo lembretes de consulta por e-mail sem informação clínica.</label>
<select name="vinculo" aria-label="Quem está respondendo"><option>Paciente</option><option>Responsável legal</option></select>
<input name="nome" aria-label="Nome de quem autoriza" required minLength={3} placeholder="Nome de quem responde"/>
<label><input required type="checkbox"/>Confirmo minhas escolhas livres. Posso recusar ou retirar estas permissões sem perder o atendimento básico.</label>
<button type="submit" disabled={busy||isLoading||isError}>Registrar escolhas</button></form><p role="status">{msg}</p>
{data.map(r=><p key={r.id}>{new Date(r.created_date).toLocaleString('pt-BR')} · {r.declarante} · Foto {r.fotos?'sim':'não'} · E-mail {r.lembretes?'sim':'não'}</p>)}
</div></details>}