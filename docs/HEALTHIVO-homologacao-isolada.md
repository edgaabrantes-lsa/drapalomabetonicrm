# HEALTHIVO — correções de 01/01/2027
Escopo: código e configuração do projeto Base44 principal. Não houve consulta a prontuários, criação de pacientes reais, exclusão de dados nem cobrança. Não constitui certificação LGPD, pentest, garantia de aceitação nas lojas ou homologação de ambiente produtivo.

## Implementado no código e nos esquemas
- 70 esquemas e 37 funções no repositório. Quatro novos esquemas exclusivos do piloto: WorkspaceRecord, WorkspaceAudit, WorkspaceLock e WorkspaceAccess (prefixo Healthivo). CRUD direto negado; servidor com contexto de usuário, vínculo ativo inequívoco, clínica, papel, situação da assinatura, listas de campos e referências validadas. Administração da base-mãe não acessa prontuários por esse gateway.
- Novo ambiente /clinica-segura: cadastro de pacientes, serviços, agenda, evolução clínica manual, autorizações explícitas, JPEG/PNG privado, equipe e convites. Financeiro e demais módulos legados não migrados. Operação comercial bloqueada por workspace_mode; modo pilot exige confirmação de dados fictícios; ready não é habilitável pelo endpoint de provisionamento.
- /paciente-seguro: conta gratuita, convite de uso único e 72 horas, hash, identidade vinculada, revogação, consulta a agendamentos próprios. Não exige assinatura do paciente; ainda não implementa novo agendamento comercial de primeira consulta.
- Pacotes mensais configurados em 57/97/147/297/497 reais; novas cobranças reais bloqueadas enquanto não houver workspace ready e token Asaas. Não efetuamos cobrança de teste nem alteramos assinaturas existentes. Cobranças antigas dependem da configuração correta do webhook.
- Reforço do acesso nas funções clínicas antigas que utilizam acessoEquipe/registroClinico/agendaClinica/primeiraConsulta/portalPaciente. Não se presume que todo o legado esteja isolado; ainda há dados sem tenant e arquivos históricos.
- Privacidade: endpoint autenticado de solicitação e revogação dos vínculos mediante verificação administrativa de identidade. Mantém prontuários, estado explícito de exclusão pendente; não conclui exclusão de identidade do provedor, revogação de todas as sessões e descarte de dados.
- Bootstrap não aceita origem de API, app ID ou versão de funções impostas por query/localStorage; configuração do build prevalece. O fallback de app ID é específico deste projeto e deve ser revisado ao replicar.
- Sessões gravadas pelo Base44 desativadas; anti-iframe ativo. MFA global estava desligado; não alterado sem política/configuração e teste administrativo. Criar ambiente dev separado retornou necessidade de upgrade (402).

## Evidências
- npm run build: código de saída 0.
- npm audit --omit=dev: 0 achados no banco consultado.
- testes de healthivo-security, healthivo-tenants, agenda, catalog, sanvirel passaram. Simulações locais não garantem atomicidade/semântica real de RLS/API/armazenamento no Base44.
- POST não autenticado para healthivoWorkspace, healthivoProvision e healthivoPrivacy recebeu HTTP 401.
- Scanner Base44: consultar resultado atual; token ASAAS_WEBHOOK_TOKEN não registrado na última checagem. Não usar chave API como token.
- Sem alteração de dados existentes, sem teste de cobrança real e sem publicação de frontend nesta etapa.

## Portões obrigatórios antes de vender/lojas
1. Registrar no Base44 o segredo ASAAS_WEBHOOK_TOKEN igual ao token do webhook Asaas; validar autenticidade e sincronização de pagamento, atraso, reativação, duplicatas e estornos em sandbox do Asaas.
2. Homologar com duas clínicas independentes e contas reais de teste (sem dados pessoais de pacientes), API, RLS direto, permissões, anexos, concorrência, recuperação, bloqueio/revogação de sessões e conta. Revisar configuração MFA com administrador. Confirmar proteção contra abuso, CSP/cache, criptografia e restauração com o provedor.
3. Migrar cada módulo legado (estoque, financeiro, anamnese avançada, integrações, etc.) exclusivamente por tenant; verificar links de arquivo antigos, backups, relatórios, exportação, notificações e trabalho em lote. Não copiar registros da clínica antiga para clientes assinantes. Validar retenção, exclusão efetiva da conta e dados, acesso do titular e fornecedores. IA/áudio real seguem desativados no piloto.
4. Validar login iOS, regras de pagamento empresarial e compras digitais aplicáveis (não presumir que Asaas pode cobrar licença dentro dos apps), política de privacidade, formulários Apple App Privacy/Google Data Safety e Health apps declaration. Conferir builds iOS/Android, permissões, acessibilidade, redes instáveis, publicação, dados de revisão e credenciais de desenvolvedor.
5. Só marcar ready após evidências anteriores; não habilitar pronto no banco para contornar verificações.
