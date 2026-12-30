import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// Etapa preparatória: não processa pagamentos sem conta Asaas validada e webhook autenticado.
// Jamais aceitar status "pago" ou "ativo" diretamente de um cliente web.
Deno.serve(async (req) => {
  if (req.method !== 'POST') return Response.json({error:'Method not allowed'}, {status:405});
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({error:'Unauthorized'}, {status:401});
    const body = await req.json().catch(() => ({}));
    if (body.action !== 'billing_status') return Response.json({error:'Operação de cobrança ainda não habilitada'}, {status:503});
    const tenantId = String(body.tenant_id || '');
    if (!tenantId) return Response.json({error:'tenant_id obrigatório'}, {status:400});
    const memberships = await base44.asServiceRole.entities.HealthivoMembership.filter({tenant_id:tenantId,user_id:user.id,status:'active'});
    if (!memberships.length) return Response.json({error:'Forbidden'}, {status:403});
    const tenants = await base44.asServiceRole.entities.HealthivoTenant.filter({id:tenantId});
    const tenant = tenants[0];
    if (!tenant) return Response.json({error:'Clínica não encontrada'}, {status:404});
    return Response.json({tenant_id:tenant.id,status:tenant.status,plan_code:tenant.plan_code||null,billing_enabled:false});
  } catch (error) { console.error('healthivoBilling',error?.message); return Response.json({error:'Falha ao consultar assinatura'}, {status:500}); }
});
