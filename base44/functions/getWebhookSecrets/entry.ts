import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    if (user.role !== 'admin') {
      return Response.json({ error: 'Forbidden: admin only' }, { status: 403 });
    }

    // Nunca enviar segredos de ambiente ao navegador, mesmo para administradores.
    // Retornar apenas estado de configuração; configurar/rotacionar no painel seguro.
    return Response.json({
      configured: {
        CRM_WEBHOOK_SECRET: Boolean(Deno.env.get('CRM_WEBHOOK_SECRET')),
        SENSORFLOW_API_KEY: Boolean(Deno.env.get('SENSORFLOW_API_KEY')),
      },
      message: 'Credenciais protegidas no servidor. Configure e atualize os valores nas variáveis secretas do Base44.',
    });
  } catch (error) {
    return Response.json({ error: 'Não foi possível consultar a configuração.' }, { status: 500 });
  }
});