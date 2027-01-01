import React,{useState,useEffect} from 'react'
import {base44} from '@/api/base44Client'
import {demo} from '@/lib/svDemo'
import {Link} from 'react-router-dom'
const empresa='Tiago Soares Bezerra Treinamento em Informática Ltda. • Luxure Sales Academy • CNPJ 63.167.750/0001-72'
const contato='diretoria@lsagroup.com.br'
const tipos=['Excluir minha conta e dados associados','Acessar meus dados','Corrigir dados','Revogar autorização','Solicitar portabilidade','Contestar tratamento ou decisão automatizada','Consultar compartilhamento ou retenção']
const textos={
'/privacidade':[
['Quem usa seus dados','A clínica determina as finalidades do atendimento e a guarda do prontuário. A empresa responsável pelo HEALTHIVO opera o sistema para a clínica e responde pela gestão de suas próprias contas, suporte e segurança. Confirme a identidade da clínica no atendimento ou no convite recebido.'],
['Dados e finalidades','Nome, documento quando necessário, nascimento e contato permitem identificar a pessoa, gerenciar acesso e reservar consultas. A equipe clínica registra anamnese, evolução, exames, prescrições, documentos e fotos clínicas. A gestão financeira administra cobranças e pagamentos. Informações técnicas como identificadores de sessão e registros de acesso ajudam a prevenir uso indevido e diagnosticar falhas.'],
['Fundamentos do tratamento','Conforme a finalidade, aplicam-se execução de contrato, cumprimento de obrigações legais e exercício regular de direitos. Dados de saúde exigem hipótese do art. 11 da LGPD, como tutela da saúde por profissionais ou serviços habilitados ou consentimento específico e destacado, quando cabível. Para crianças e adolescentes, a clínica deve avaliar o melhor interesse e verificar o responsável e as autorizações exigidas.'],
['Suas escolhas','Recusar fotos opcionais ou lembretes não impede o atendimento básico. A câmera e o seletor de imagens devem ser usados apenas quando necessários. Revogue o acesso nas configurações do aparelho. Uma cópia salva no seu calendário fica sob seu controle. Autorizar foto clínica não autoriza divulgação em redes sociais.'],
['Processamento e inteligência artificial','A infraestrutura do sistema utiliza Base44. Serviços adicionais, como envio de mensagens, assinatura ou inteligência artificial, dependem de habilitação e análise dos fornecedores. Antes de qualquer uso opcional de IA externa com dados pessoais, devem ser informados o destinatário, a finalidade e os dados envolvidos, com autorização específica. Dados de saúde não devem ser usados para publicidade.'],
['Transferências e proteção','Se houver processamento fora do Brasil, a empresa e a clínica devem avaliar o destino, as salvaguardas e o mecanismo legal aplicável antes da transferência. Solicite ao canal abaixo a relação atual de operadores e destinos. Mantenha as credenciais em sigilo e comunique suspeitas de acesso indevido sem enviar imagens ou prontuários por e-mail.'],
['Guarda e descarte','A exclusão da conta é separada da guarda clínica. Para os prontuários sujeitos à Lei 13.787/2018, a eliminação só pode ser avaliada após pelo menos 20 anos do último registro. Dados contratuais e fiscais seguem obrigações próprias. Dados de conta e contato dispensáveis devem ser eliminados ou anonimizados ao fim da finalidade, ressalvadas hipóteses legais. Peça informação sobre registros técnicos e cópias de segurança.'],
['Direitos','Você pode pedir confirmação, acesso, correção, informações sobre compartilhamento, oposição, revisão, portabilidade, anonimização, bloqueio ou eliminação quando aplicáveis. Pode retirar consentimentos para usos futuros e peticionar à ANPD. A retirada não invalida tratamentos anteriores legítimos.']
],
'/termos':[
['Objeto e acesso','O HEALTHIVO organiza agenda, prontuários e rotinas clínicas. O uso é pessoal, conforme vínculo e permissões concedidas pela clínica. A equipe deve manter os registros corretos, proteger seu acesso e comunicar desligamentos. Não compartilhe contas ou documentos com pessoas sem autorização.'],
['Atendimento e decisões','O profissional habilitado responde pelo atendimento, avaliação, prescrição e conferência dos registros. Simulações são ilustrativas, sem garantia de resultado. O serviço não atende emergências. Em urgência procure atendimento presencial ou acione o serviço de emergência.'],
['Agenda e cobrança','Solicitações pelo portal dependem de confirmação da clínica. Valores, cancelamentos e reembolsos de consultas seguem as condições informadas no agendamento e a legislação aplicável. O licenciamento empresarial depende de contratação própria.'],
['Documentos e imagens','A ciência destes termos não autoriza procedimentos, divulgação de imagem ou envio de dados a IA externa. Cada finalidade exige avaliação e documentação próprias. A clínica deve validar poderes de representação e fornecer cópia dos documentos ao titular.'],
['Encerramento e alterações','Solicite encerramento pelo canal de privacidade. Registros sujeitos a guarda permanecem restritos. Alterações relevantes devem ser informadas antes de sua aplicação e novas autorizações serão solicitadas quando cabíveis. Aplicam-se as leis brasileiras e os direitos legais do consumidor.']
],
'/excluir-conta':[['Como pedir a exclusão','Com login, selecione a exclusão e envie o pedido abaixo. Sem acesso, use o canal por e-mail. Informe somente o nome da clínica e o e-mail da conta. Após confirmar a identidade, a equipe deve cancelar o acesso, revogar sessões e eliminar os dados dispensáveis, explicando os registros ainda sujeitos a guarda e os prazos pertinentes. O envio do pedido não apaga o prontuário.']],
'/suporte':[['Atendimento','Para ajuda com acesso, permissões ou falhas, descreva a tela e o aparelho utilizado. Não envie senhas, imagens clínicas, exames ou dados de terceiros. Para remarcar ou cancelar, contate a clínica.']]
}
export function CentralPrivacidade(){
const [rows,show]=useState([]),[msg,notify]=useState('Carregando…')
async function refresh(){try{const u=await base44.auth.me();if(u.role!=='admin')throw Error();const r=await base44.entities.PedidoConta.list('-created_date',500);show(r);notify(r.length?'':'Nenhum pedido recebido.')}catch{notify('Acesso administrativo necessário ou serviço indisponível.')}}
useEffect(()=>{refresh()},[])
return <div className="svTools"><h1>Pedidos de privacidade</h1><p>Valide a identidade por canal seguro. Alterar o estado não exclui dados. O botão de revogação bloqueia os vínculos encontrados; a exclusão definitiva de conta e sessões deve ser concluída separadamente pela administração.</p><p role="status">{msg}</p>{rows.map(r=><section key={r.id} className="svPlate"><b>{r.tipo}</b><p>Protocolo {r.id} · Titular {r.titular} · {r.estado||'Recebido'}</p>{['Em análise','Identidade pendente','Em execução','Resposta registrada'].map(estado=><button key={estado} onClick={async()=>{try{await base44.entities.PedidoConta.update(r.id,{estado});await refresh()}catch{notify('Não foi possível atualizar.')}}}>{estado}</button>)}{!demo&&r.tipo===tipos[0]&&r.estado!=='Acesso revogado; exclusão pendente'&&<button onClick={async()=>{if(!confirm('Identidade validada? Revogar os vínculos da conta sem apagar prontuários?'))return;try{await base44.functions.invoke('healthivoPrivacy',{action:'revoke',request_id:r.id,confirm_identity:true});await refresh()}catch{notify('Revogação não concluída. Confira o pedido.')}}}>Revogar vínculos da conta (exclusão pendente)</button>}</section>)}</div>
}
export default function Privacidade({path}){
const [msg,status]=useState(''),[busy,set]=useState(false),[tipo,choose]=useState(tipos[0])
const titles={'/privacidade':'Política de privacidade','/termos':'Termos de uso','/suporte':'Suporte','/excluir-conta':'Excluir conta e dados'}
async function ask(e){e.preventDefault();set(true);try{const me=await base44.auth.me();if(!me?.id)throw Error();const r=demo?await base44.entities.PedidoConta.create({titular:me.id,tipo,estado:'Recebido'}):(await base44.functions.invoke('healthivoPrivacy',{action:'request',tipo,confirm:true})).data;status((demo?'Simulação local, sem envio. ':'Pedido recebido. ')+'Protocolo '+r.id)}catch{status('Entre na conta ou use o canal por e-mail para fazer o pedido.')}finally{set(false)}}
return <main className="svTools svLegal"><Link to="/">HEALTHIVO</Link> · Versão de 29/12/2026
<h1>{titles[path]}</h1><p>{empresa}</p>
{demo&&<b>Homologação · Não informe dados reais</b>}
<nav>{Object.entries(titles).map(([url,label])=><Link key={url} style={{display:'inline-block',marginRight:15,paddingBlock:10}} to={url}>{label}</Link>)}</nav>
{(path==='/privacidade'||path==='/excluir-conta')&&<section><h2>Solicitar atendimento de privacidade</h2>
<form onSubmit={ask}><select aria-label="Solicitação" value={tipo} onChange={e=>{choose(e.target.value);status('')}}>{tipos.map(t=><option key={t}>{t}</option>)}</select>
<label><input type="checkbox" required key={tipo}/> Confirmo que quero registrar esta solicitação para a minha conta.</label>
<button disabled={busy}>Enviar solicitação</button></form><strong role="status">{msg}</strong></section>}
<section><h2>Contato com a LSA, inclusive sem login</h2><p>Para atendimento ou exclusão sem acesso ao aplicativo, escreva para <a href={'mailto:'+contato+'?subject='+encodeURIComponent('HEALTHIVO • '+(path==='/suporte'?'Suporte':tipo))}>{contato}</a>. Não inclua dados de saúde. A equipe poderá confirmar sua identidade antes de prosseguir.</p></section>
{textos[path].map(([title,body])=><section key={title}><h2>{title}</h2><p>{body}</p></section>)}</main>
}