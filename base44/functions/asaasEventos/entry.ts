import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';
import { validWebhookToken, safeProviderId } from '../../shared/webhookSecurity.js';
import { asaasFetch, aplicarPagamentoNaClinica } from '../../shared/asaas.js';

// Recebe todos os eventos do webhook do Asaas, registra cada um e atualiza a
// clínica assinante quando o evento é de pagamento confirmado no próprio Asaas.

export default async function (req) {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });

    let esperado;
    try { esperado = secrets.get('ASAAS_WEBHOOK_TOKEN'); } catch { esperado = null; }
    if (!esperado) return Response.json({ error: 'Webhook not configured' }, { status: 503 });
    if (!(await validWebhookToken(esperado, req.headers.get('asaas-access-token')))) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const svc = base44.asServiceRole;

    const eventoId = String(body.id || '');
    if (!safeProviderId(eventoId)) return Response.json({ ok: true, ignorado: true });

    const jaVisto = await svc.entities.AsaasEvento.filter({ evento_id: eventoId });
    if (jaVisto.length > 0) return Response.json({ ok: true, duplicado: true });

    // Fonte oficial: só vale o que o Asaas responde para o nosso token
    const pagamentoId = body.payment?.id;
    let pagamento = null;
    if (safeProviderId(pagamentoId)) {
      try {
        pagamento = await asaasFetch('/payments/' + encodeURIComponent(pagamentoId));
      } catch (e) {
        if (e.status !== 404) throw e;
      }
    }

    const clinica = pagamento ? await aplicarPagamentoNaClinica(base44, pagamento) : null;

    await svc.entities.AsaasEvento.create({
      evento_id: eventoId,
      tipo: String(body.event || '').slice(0, 80),
      pagamento_id: String(pagamento?.id || (safeProviderId(pagamentoId) ? pagamentoId : '')),
      assinatura_id: String(pagamento?.subscription || (safeProviderId(body.subscription?.id) ? body.subscription.id : '')),
      cliente_id: String(pagamento?.customer || ''),
      valor: Number(pagamento?.value ?? body.payment?.value ?? 0) || 0,
      status_pagamento: String(pagamento?.status || ''),
      clinica_id: clinica?.tenant?.id || '',
      clinica_status: clinica?.status || '',
      recebido_em: new Date().toISOString(),
    });

    return Response.json({ ok: true, evento: String(body.event || ''), clinica: clinica?.status || null });
  } catch (error) {
    console.error('asaasEventos', error?.message);
    return Response.json({ error: error.message || 'Falha ao processar evento' }, { status: 500 });
  }
}