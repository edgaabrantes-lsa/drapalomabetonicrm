import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { exigirAdmin } from '../../shared/acessoEquipe.js';
import { secrets } from 'base44:runtime';
import {validWebhookToken,safeProviderId} from '../../shared/webhookSecurity.js';
import {plans} from '../../shared/healthivoWorkspace.js';

// Cobrança das clínicas assinantes do CRM via Asaas.
// O status da clínica só muda depois de confirmar o pagamento na API do Asaas —
// nunca a partir do corpo recebido no webhook.

const ASAAS_URL = 'https://api.asaas.com/v3';

const STATUS_PAGO = ['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH'];
const STATUS_ATRASO = ['OVERDUE', 'REFUNDED', 'CHARGEBACK_REQUESTED', 'CHARGEBACK_DISPUTE', 'AWAITING_CHARGEBACK_REVERSAL'];

function hoje(offsetDias = 0) {
  const d = new Date(Date.now() + offsetDias * 86400000);
  return d.toISOString().slice(0, 10);
}

async function asaas(caminho, opcoes = {}) {
  const res = await fetch(ASAAS_URL + caminho, {
    method: opcoes.method || 'GET',
    headers: {
      'access_token': secrets.get('ASSASAPI_KEY'),
      'Content-Type': 'application/json',
      'User-Agent': 'HealthivoCRM',
    },
    body: opcoes.body ? JSON.stringify(opcoes.body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const dados = await res.json().catch(() => ({}));
  if (!res.ok) {
    const erro = new Error(dados?.errors?.[0]?.description || `Asaas respondeu ${res.status}`);
    erro.status = res.status;
    throw erro;
  }
  return dados;
}

const soDigitos = (v) => String(v || '').replace(/\D/g, '');

async function processarWebhook(base44, body) {
  const svc = base44.asServiceRole;
  const idEvento = body.id;
  const idPagamento = body.payment?.id;
  if (!safeProviderId(idEvento) || !safeProviderId(idPagamento)) return { ignorado: true };

  const jaVisto = await svc.entities.HealthivoBillingEvent.filter({ provider_event_id: idEvento });
  if (jaVisto.length > 0) return { duplicado: true };

  // Fonte oficial: só vale o que o Asaas responde para o nosso token
  let pagamento;
  try {
    pagamento = await asaas(`/payments/${idPagamento}`);
  } catch (e) {
    if (e.status === 404) return { ignorado: true };
    throw e;
  }
  if (!pagamento.subscription) return { ignorado: true };
  const tenants = await svc.entities.HealthivoTenant.filter({ asaas_subscription_id: pagamento.subscription });
  const tenant = tenants.length === 1 ? tenants[0] : null;
  if (!tenant || tenant.asaas_customer_id !== pagamento.customer || tenant.status === 'cancelled') return { sem_clinica: true };

  const mudanca = {};
  if (STATUS_PAGO.includes(pagamento.status)) {
    const pendencias = await asaas('/payments?subscription='+encodeURIComponent(pagamento.subscription)+'&status=OVERDUE&limit=1');
    mudanca.status = pendencias?.data?.length ? 'past_due' : 'active';
    mudanca.activated_at = tenant.activated_at || new Date().toISOString();
    mudanca.last_payment_at = new Date().toISOString();
    const assinatura = await asaas('/subscriptions/'+encodeURIComponent(pagamento.subscription));
    if (assinatura.nextDueDate) mudanca.next_due_date = assinatura.nextDueDate;
  } else if (STATUS_ATRASO.includes(pagamento.status)) {
    mudanca.status = 'past_due';
  }

  if (Object.keys(mudanca).length > 0) {
    await svc.entities.HealthivoTenant.update(tenant.id, mudanca);
  }

  await svc.entities.HealthivoBillingEvent.create({
    tenant_id: tenant.id,
    provider: 'asaas',
    provider_event_id: idEvento,
    provider_payment_id: idPagamento,
    event_type: String(body.event || ''),
    processed_at: new Date().toISOString(),
  });

  return { processado: true, status: mudanca.status || tenant.status };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const svc = base44.asServiceRole;
    const action = String(body.action || new URL(req.url).searchParams.get('action') || (body.event ? 'webhook' : ''));

    // Webhook: autenticar remetente antes de consultar a API do Asaas.
    // Configurar ASAAS_WEBHOOK_TOKEN no Base44 com o mesmo token do webhook Asaas.
    if (action === 'webhook') {
      if (req.method !== 'POST') return Response.json({error:'Method not allowed'},{status:405});
      let expected;
      try { expected=secrets.get('ASAAS_WEBHOOK_TOKEN'); } catch { expected=null; }
      if (!expected) return Response.json({error:'Webhook not configured'},{status:503});
      if (!(await validWebhookToken(expected,req.headers.get('asaas-access-token')))) {
        return Response.json({error:'Unauthorized'},{status:401});
      }
      const resultado = await processarWebhook(base44, body);
      return Response.json({ ok: true, ...resultado });
    }

    const acesso = await exigirAdmin(base44);
    if (acesso.erro) return acesso.erro;

    if (action === 'testar_conexao') {
      const clientes = await asaas('/customers?limit=1');
      let webhook_configurado=false;
      try{webhook_configurado=Boolean(secrets.get('ASAAS_WEBHOOK_TOKEN'))}catch{}
      return Response.json({ ok: true, clientes: clientes?.totalCount ?? 0, webhook_configurado });
    }

    if (action === 'listar') {
      const tenants = await svc.entities.HealthivoTenant.list('-created_date', 200);
      const eventos = await svc.entities.HealthivoBillingEvent.list('-created_date', 30);
      return Response.json({ tenants, eventos });
    }

    if (action === 'salvar_tenant') {
      const nome = String(body.name || '').trim();
      const email = String(body.owner_email || '').trim().toLowerCase();
      if (!nome) return Response.json({ error: 'Informe o nome da clínica' }, { status: 400 });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: 'Informe um e-mail válido do responsável' }, { status: 400 });

      const code=String(body.plan_code||'').trim();
      if(!Object.hasOwn(plans,code))return Response.json({error:'Selecione um dos cinco planos HEALTHIVO.'},{status:400});
      const dados = {
        name: nome,
        legal_name: String(body.legal_name || '').trim(),
        cnpj: String(body.cnpj || '').trim(),
        owner_email: email,
        plan_code: code,
        plan_value: plans[code],
        observacoes: String(body.observacoes || '').trim(),
      };

      if (body.tenant_id) {
        await svc.entities.HealthivoTenant.update(body.tenant_id, dados);
        return Response.json({ ok: true, tenant_id: body.tenant_id });
      }

      const criado = await svc.entities.HealthivoTenant.create({ ...dados, status: 'pending_payment',workspace_mode:'unconfigured' });
      return Response.json({ ok: true, tenant_id: criado.id });
    }

    if (action === 'criar_assinatura') {
      const tenantId = String(body.tenant_id || '');
      if (!tenantId) return Response.json({ error: 'tenant_id obrigatório' }, { status: 400 });

      const tenants = await svc.entities.HealthivoTenant.filter({ id: tenantId });
      const tenant = tenants[0];
      if (!tenant) return Response.json({ error: 'Clínica não encontrada' }, { status: 404 });

      // Never create a real subscription for an unhomologated or pilot workspace. Existing subscriptions are preserved.
      if(!tenant.asaas_subscription_id&&tenant.workspace_mode!=='ready')return Response.json({error:'Ambiente ainda não homologado para cobrança real.'},{status:409});
      let webhookReady=false;try{webhookReady=Boolean(secrets.get('ASAAS_WEBHOOK_TOKEN'))}catch{}
      if(!tenant.asaas_subscription_id&&!webhookReady)return Response.json({error:'Configure o token do webhook antes de emitir cobranças.'},{status:409});
      const valor = Number(tenant.plan_value ?? 0);
      if (!valor || valor <= 0) return Response.json({ error: 'Informe o valor mensal da assinatura' }, { status: 400 });

      if (!tenant.asaas_subscription_id && body.confirmacao_cobranca !== true) return Response.json({error:'Confirme a emissão de cobrança real.'},{status:400});
      let clienteId = tenant.asaas_customer_id;
      if (!clienteId) {
        const cliente = await asaas('/customers', {
          method: 'POST',
          body: {
            name: tenant.legal_name || tenant.name,
            email: tenant.owner_email,
            cpfCnpj: soDigitos(tenant.cnpj) || undefined,
            externalReference: tenant.id,
          },
        });
        clienteId = cliente.id;
        await svc.entities.HealthivoTenant.update(tenant.id, {asaas_customer_id: clienteId});
      }

      let assinaturaId = tenant.asaas_subscription_id;
      if (!assinaturaId) {
        if (body.confirmacao_cobranca !== true) return Response.json({error:'Confirme a emissão de cobrança real.'},{status:400});
        const nova = await asaas('/subscriptions', {
          method: 'POST',
          body: {
            customer: clienteId,
            billingType: 'UNDEFINED',
            value: valor,
            nextDueDate: hoje(),
            cycle: 'MONTHLY',
            description: `Assinatura Healthivo CRM — ${tenant.name}`,
            externalReference: tenant.id,
          },
        });
        assinaturaId = nova.id;
        await svc.entities.HealthivoTenant.update(tenant.id, {asaas_subscription_id: assinaturaId});
      }

      const pagamentos = await asaas(`/subscriptions/${assinaturaId}/payments?limit=1`);
      const cobranca = pagamentos?.data?.[0] || null;

      await svc.entities.HealthivoTenant.update(tenant.id, {
        asaas_customer_id: clienteId,
        asaas_subscription_id: assinaturaId,
        plan_value: valor,
        next_due_date: cobranca?.dueDate || hoje(),
        status: tenant.status === 'active' ? 'active' : 'pending_payment',
      });

      return Response.json({
        ok: true,
        subscription_id: assinaturaId,
        invoice_url: cobranca?.invoiceUrl || '',
        valor,
        vencimento: cobranca?.dueDate || '',
      });
    }

    if (action === 'cancelar_assinatura') {
      const tenantId = String(body.tenant_id || '');
      if (!tenantId) return Response.json({ error: 'tenant_id obrigatório' }, { status: 400 });
      const tenants = await svc.entities.HealthivoTenant.filter({ id: tenantId });
      const tenant = tenants[0];
      if (!tenant) return Response.json({ error: 'Clínica não encontrada' }, { status: 404 });

      if (tenant.asaas_subscription_id) {
        try {
          await asaas(`/subscriptions/${tenant.asaas_subscription_id}`, { method: 'DELETE' });
        } catch (e) {
          if (e.status !== 404) throw e;
        }
      }

      await svc.entities.HealthivoTenant.update(tenant.id, { status: 'cancelled' });
      return Response.json({ ok: true });
    }

    if (action === 'billing_status') {
      const tenantId = String(body.tenant_id || '');
      if (!tenantId) return Response.json({ error: 'tenant_id obrigatório' }, { status: 400 });
      const tenants = await svc.entities.HealthivoTenant.filter({ id: tenantId });
      const tenant = tenants[0];
      if (!tenant) return Response.json({ error: 'Clínica não encontrada' }, { status: 404 });
      return Response.json({
        tenant_id: tenant.id,
        status: tenant.status,
        plan_code: tenant.plan_code || null,
        next_due_date: tenant.next_due_date || null,
        billing_enabled: Boolean(tenant.asaas_subscription_id),
      });
    }

    return Response.json({ error: 'Ação desconhecida' }, { status: 400 });
  } catch (error) {
    console.error('healthivoBilling: falha na operação.');
    if (error.status === 429) {
      return Response.json({ error: 'Limite de requisições do provedor atingido.' }, { status: 429, headers: { 'Retry-After': '60' } });
    }
    return Response.json({ error: 'Falha na operação de cobrança' }, { status: 500 });
  }
}