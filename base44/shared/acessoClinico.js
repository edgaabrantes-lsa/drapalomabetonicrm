export function perfilAtivo(user,links){
 if(!user?.email||!user.id||!Array.isArray(links)||links.length>1||links.some(l=>l.status!=='ativo'))return null
 return user.role==='admin'?'super_admin':links[0]?.perfil||null
}
export function permitido(perfil,tabela,acao){
 if(!['Anamnese','Patient','MedicalRecord','AutorizacaoAtendimento'].includes(tabela)||!['list','filter','create','update'].includes(acao))return false
 if(tabela==='AutorizacaoAtendimento'&&!['filter','create'].includes(acao))return false
 if(perfil==='recepcao')return tabela==='Patient'
 if(perfil==='financeiro')return tabela==='Patient'&&['list','filter'].includes(acao)
 return ['super_admin','gestor','profissional','profissional_clinico_premium'].includes(perfil)
}