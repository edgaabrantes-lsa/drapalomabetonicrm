// Acesso à API do Asaas e aplicação do resultado na clínica assinante.
// O status da clínica só muda depois de confirmar o pagamento na fonte oficial.
import { secrets } from 'base44:runtime';

const ASAAS_URL = 'https://api.asaas.com/v3';

export const STATUS_PAGO = ['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH'];
export const STATUS_ATRASO = ['OVERDUE', 'REFUNDED', 'CHARGEBACK_REQUESTED', 'CHARGEBACK_DISPUTE', 'AWAITING_CHARGEBACK_REVERSAL'];

export async function asaasFetch(caminho, opcoes = {}) {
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

// Atualiza a clínica assinante a partir de um pagamento já confirmado no Asaas.
export async function aplicarPagamentoNaClinica(base44, pagamento) {
  const svc = base44.asServiceRole;
  if (!pagamento?.subscription) return null;

  const tenants = await svc.entities.HealthivoTenant.filter({ asaas_subscription_id: pagamento.subscription });
  const tenant = tenants.length === 1 ? tenants[0] : null;
  if (!tenant || tenant.asaas_customer_id !== pagamento.customer || tenant.status === 'cancelled') return null;

  const mudanca = {};
  if (STATUS_PAGO.includes(pagamento.status)) {
    const pendencias = await asaasFetch('/payments?subscription=' + encodeURIComponent(pagamento.subscription) + '&status=OVERDUE&limit=1');
    mudanca.status = pendencias?.data?.length ? 'past_due' : 'active';
    mudanca.activated_at = tenant.activated_at || new Date().toISOString();
    mudanca.last_payment_at = new Date().toISOString();
    const assinatura = await asaasFetch('/subscriptions/' + encodeURIComponent(pagamento.subscription));
    if (assinatura.nextDueDate) mudanca.next_due_date = assinatura.nextDueDate;
  } else if (STATUS_ATRASO.includes(pagamento.status)) {
    mudanca.status = 'past_due';
  }

  if (Object.keys(mudanca).length > 0) {
    await svc.entities.HealthivoTenant.update(tenant.id, mudanca);
  }

  return { tenant, status: mudanca.status || tenant.status };
}