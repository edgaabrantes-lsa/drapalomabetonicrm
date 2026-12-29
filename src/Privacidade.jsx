import React,{useState} from 'react'
import {base44} from '@/api/base44Client'
export default function Privacidade(){
 const [info,status]=useState(''),[busy,set]=useState(false)
 async function ask(e){
 e.preventDefault();set(true)
 try{
 const me=await base44.auth.me()
 if(!me?.id)throw Error()
 const data=await base44.entities.PedidoConta.create({titular:me.id,tipo:e.target.elements.tipo.value})
 status('Pedido recebido. Guarde o protocolo '+data.id+'. A equipe verificará a identidade e os dados sujeitos a retenção antes da conclusão.')
 }catch{status('Entre com a conta que deseja gerenciar e volte a esta página. Se o erro continuar, contate a clínica.')}
 finally{set(false)}
 }
 return <main className="svTools" style={{maxWidth:740,margin:'auto',padding:24,lineHeight:1.65}}><h1>Sanvirel • Privacidade e conta</h1>
 <h2>Seus dados</h2><p>A equipe da clínica utiliza dados de identificação e contato para organizar o atendimento e a agenda. Prontuário, fotos, prescrições e documentos registram a evolução clínica. A área financeira registra lançamentos e pagamentos. O acesso depende das permissões da conta.</p>
 <h2>Permissões e comunicações</h2><p>A câmera e a galeria permitem anexar registros quando você escolhe essa opção. Você pode revogar as permissões no dispositivo. Lembretes por e-mail são opcionais. Peça à recepção para desativá-los. Salvar um horário no calendário cria uma cópia gerenciada pelo seu dispositivo.</p>
 <h2>Serviços externos</h2><p>O aplicativo usa Base44 para hospedagem e processamento. Recursos de análise e simulação podem usar provedores de inteligência artificial. Imagens simuladas são ilustrativas e exigem avaliação profissional. Solicite à clínica detalhes sobre os serviços habilitados antes de compartilhar dados.</p>
 <h2>Exclusão de conta e outros pedidos</h2><p>Entre com sua conta para solicitar exclusão, acesso ou correção. A exclusão da conta é analisada separadamente dos documentos que a clínica deva conservar. Se você usa apenas o portal por convite, solicite a revogação e a revisão dos seus dados à clínica responsável.</p>
 <form onSubmit={ask}><select aria-label="Tipo de pedido" name="tipo"><option>Excluir minha conta e dados associados</option><option>Solicitar acesso</option><option>Solicitar correção</option></select>
 <label><input type="checkbox" required/> Confirmo que quero registrar este pedido.</label>
 <button disabled={busy}>Enviar solicitação</button></form><p role="status">{info}</p><a href="/login">Entrar</a> · <a href="/">Início</a></main>
}