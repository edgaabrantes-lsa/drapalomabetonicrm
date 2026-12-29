# Sanvirel HOF Premium • homologação de 29/12/2026

## Ficha preliminar para as lojas

Nome sugerido — Sanvirel HOF
Subtítulo — Agenda e gestão clínica
Idioma — pt-BR
Descrição curta — Organize consultas, retornos e registros de harmonização orofacial.
Descrição — A equipe organiza horários, bloqueios e encaixes. No dossiê, o profissional registra pontos, produtos e quantidades e compara sessões com fotos autorizadas. Pelo portal, o paciente consulta seus horários e pode salvar uma cópia no calendário. O acesso depende da clínica. A ferramenta organiza registros e não substitui avaliação profissional.
Ícones em public/sanvirel-{180,192,512,1024}.png. Validar marca e recortes. Capturar telas finais de agenda, portal e dossiê com dados fictícios. Gerar arte de destaque Android. Não anunciar integrações ainda inativas.

## Verificações que impedem a publicação

- [ ] Validar pessoa jurídica, titular das contas das lojas, marca, suporte e domínio. Remover referências e permissões da antiga clínica. Manter a conexão do Google Agenda suspensa. Auditar isolamento das clínicas e acesso a arquivos privados, inclusive links antigos, logs e caches. Não transferir prontuários antigos para demonstrações.
- [ ] Revisar /privacidade e /excluir-conta com o controlador. Incluir contato, finalidades, bases legais, operadores, transferências, retenção por categoria e procedimento para titulares sem login. Publicar URLs acessíveis sem login. Testar pedido, autenticação, exclusão efetiva, revogação do acesso e resposta ao titular. Alterar o estado do pedido não apaga dados.
- [ ] Inventariar dados identificáveis, saúde e fotos, agenda, financeiro, diagnósticos de falha, identificadores, SDKs e IA. Verificar consentimento antes de transferências a terceiros, opção de retirada e retenção mínima. Validar autorização para uso de imagem, assinatura, teleconsulta e eventual enquadramento sanitário. Restringir simulações a uso ilustrativo.
- [ ] Câmera — “Fotografar a região selecionada para registrar a evolução da sessão com sua autorização.” Fotos — “Selecionar as imagens que você quer anexar ao registro da sessão.” Solicitar só no uso. Testar recusa. Usar seletor do sistema. Não exigir acesso amplo ao calendário para importar .ics.
- [ ] Testar iPhone 15 Pro Max e menor, Android compacto e tablet, desktop, contraste, zoom, VoiceOver/TalkBack, redução de movimento, teclado, tela girada, recortes, voltar, perda de conexão, câmera e anexos. Verificar saída de conta e expiração da sessão. Garantir que o modo offline não persiste prontuários no cache.
- [ ] Teste de agenda — node tests/agenda.mjs. Em homologação com dados fictícios, verificar bloqueios, troca de paciente e profissional, reservas concorrentes, mudança de fuso e cancelamentos pelo portal. Solicitações do paciente exigem análise da recepção. O arquivo .ics é uma cópia e precisa ser atualizado após mudanças.
- [ ] Confirmar canal de e-mail autorizado. Ativar automação somente com plano compatível, validar identidade da execução agendada e permissão de administrador. Testar aceitação e entrega com destinatário autorizado, sem dados médicos. Conferir duplicidade, desativação, falha, limites e fila travada. Só então atualizar o aviso da agenda. Para SMS e WhatsApp, configurar provedor, remetente, autorização por canal e modelos aplicáveis.
- [ ] Apple Developer e App Store Connect — configurar identificador, assinatura, versão, privacidade do app, classificação, criptografia, política de pagamentos e login aplicável. Validar recursos além de uma página web. Gerar pacote e testar no TestFlight. Fornecer credenciais de revisão com dados fictícios e instruções de acesso.
- [ ] Google Play Console — definir package name e assinatura, versão e nível de API exigido na data da submissão. Declarar acesso restrito, público, anúncios, classificação, apps de saúde, segurança dos dados e exclusão externa. Verificar regras de cobrança e testes exigidos pela conta. Gerar AAB e validar em testes internos e fechados.
- [ ] Executar verificações do Base44 para cada loja, rever permissões do pacote final, incluir capturas nas dimensões solicitadas e registrar resultado antes de submeter.

## Referências
https://docs.base44.com/pt-BR/documentation/building-your-app/preparing-your-app-for-app-stores
https://developer.apple.com/app-store/review/guidelines/
https://support.google.com/googleplay/android-developer/answer/14738291
