# HEALTHIVO — referência permanente de produto e identidade
Atualizado em 31/12/2026. Diretrizes aprovadas por Tiago Soares.

## Identidade visual
- Marca HEALTHIVO, símbolo H em fitas geométricas interligadas, acabamento metálico azul-prata, sem marca anterior.
- Paleta: #111522, #1E263B, #303D59, #536684, #98A9C4, #DCE3EF. Destaque visual funcional #B8FF36 (verde-limão); preservar cores semânticas de alertas, estados, exclusão e confirmações.
- Inter 400/500/600/700. Textos legíveis, hierarquia, modo claro e escuro; responsividade iPhone/Android/desktop.
- Design System **Liquid Glass + Liquid Metal**: superfícies translúcidas reais sobre fundo azul-noturno com luz discreta, brilho especular nas bordas, profundidade, arredondamento suave e contraste suficiente. Não utilizar cores chapadas para os cartões e diálogos. Não colocar camada decorativa sobre o texto ou controles.
- Fundo oficial: degradê vertical contínuo da paleta, azul-prata #536684 → #303D59 → #1E263B → #111522, mais claro no alto e escuro na base, sem manchas radiais ou branco difuso. Modo claro: #DCE3EF → #98A9C4. Fixo na rolagem; adaptação original da referência visual, sem reproduzir marca externa.
- Liquid Glass refinado: menos tinta opaca, fundo visível, bordas polidas e reflexo curvo que acompanha a interação. Desfoque moderado e efeito óptico CSS, sem distorção WebGL, com desempenho e legibilidade preservados como objetivo.
- Botões de ação com vidro/reflexo metálico, cores preservadas (Iniciar em verde-limão, Editar azul-claro, Excluir vermelho-claro); texto centralizado verticalmente e horizontalmente, toque confortável.
- Navegação: fade-out/fade-in entre páginas, entradas dos cartões com leve deslocamento e stagger curto; menu lateral abre/fecha diagonalmente a partir do canto superior esquerdo. Respeitar a preferência de movimento reduzido.
- Gráficos animados com destaque verde-limão e demais cores de contraste, legenda consistente e leitura acessível.
- Mesma linguagem visual para todos os módulos e planos; não copiar interfaces de terceiros. Sem efeitos contínuos pesados, sem alterar a camada semântica dos mapas clínicos ou calendários.
- Anamnese: histórico em cards no mobile; lista de pacientes em vidro. Agenda: detalhes de consulta com acesso ao dossiê quando autorizado.

## Estrutura comercial aprovada — mensalidades preliminares
R$57, R$97, R$147, R$297, R$497. Entregáveis cumulativos, sujeitos à revisão de custos. Nomes de trabalho: Agenda, Agenda Plus, Clinic, Professional, Intelligence. A versão de R$57 é o primeiro produto a implementar. Um código-base, planos e permissões aplicados também no backend. A assinatura da clínica não é cobrança de paciente.
- Agenda de R$57: 1 profissional + 1 secretária, teste sete dias sem cartão; agenda diária/semanal/mensal, horários, bloqueios, serviços, encaixes/lista de espera manual, conflitos, retornos; cadastro e importação CSV/Excel, histórico, prontuário textual básico protegido; modelos de receitas/atestados com assinatura válida condicionada à integração; portal gratuito do paciente com convite autenticado, primeira consulta e página de agendamento própria/QR; WhatsApp manual por link, e-mail, push (validar infraestrutura); FAQ personalizável sem geração IA; recibos/pendências/forma de pagamento, comissão básica e indicadores. Não prometer IA, WhatsApp automático ou APIs contratadas sem validar custos e funcionamento.
- Não limitar segurança, isolamento de clínicas e exportação por plano. Recursos caros, automações avançadas e especialidades reservados aos demais planos; escopo a definir. Meta preliminar de custo variável R$12 por assinatura de R$57/mês, ainda não comprovada.
- O documento registra decisões de escopo, não confirma que cada função esteja pronta ou homologada. Testar segurança, cobrança, permissões e experiência nas lojas antes da comercialização.

## Piloto de refração óptica — Dashboard
- Biblioteca MIT `simple-liquid-glass` 6.0.0 fixada no lockfile; motor WebGL analítico, carregado sob demanda, sem serviço de terceiros nem assinatura adicional.
- Fonte explícita e exclusiva: canvas decorativo com degradê original e uma fita de luz azul-prata discreta para mostrar o desvio nas bordas. Nenhum prontuário, texto, gráfico de dados, imagem de paciente ou tela capturada pelo motor. Conteúdo permanece HTML independente.
- Cards do dashboard e ações Nova Consulta/Novo Paciente; demais módulos ainda usam o material CSS anterior. Ativa superfícies visíveis, limita resolução, libera ao sair da tela e preserva CSS funcional quando WebGL não está disponível.
- Validação em Chromium headless com dados fictícios: WebGL ativo em viewports desktop e mobile, clique, tema, rolagem/liberação, fallback com WebGL bloqueado e nenhuma requisição externa na fixture. iPhone/Safari real autenticado ainda precisa de homologação visual e de desempenho antes da expansão global.
