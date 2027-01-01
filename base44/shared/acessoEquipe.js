// Verificação de acesso das funções de backend.
// Exige login e, quando a ação é da equipe, vínculo ativo na clínica.

export async function usuarioAutenticado(base44) {
  return await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
}

// Contas comerciais novas não podem usar a base clínica antiga, inclusive após revogação.
export async function contaWorkspace(db,user) {
  if (!user?.id || user.role === 'admin') return false;
  const links = await db.HealthivoMembership.filter({user_id:user.id},'-created_date',1);
  return Array.isArray(links) ? links.length > 0 : (links?.items?.length || 0) > 0;
}

// Admin ou profissional/equipe com vínculo ativo (ClinicUser.status === 'ativo').
export async function exigirEquipe(base44, headers) {
  const user = await usuarioAutenticado(base44);
  if (!user) return { erro: Response.json({ error: 'Unauthorized' }, { status: 401, headers }) };
  if (user.role === 'admin') return { user };
  const db = base44.asServiceRole.entities;
  if (await contaWorkspace(db,user)) return { erro: Response.json({error:'Forbidden'},{status:403,headers}) };
  const vinculos = await db.ClinicUser.filter({ email: user.email },'-created_date',2);
  if (!vinculos || vinculos.length !== 1 || vinculos[0].status !== 'ativo') {
    return { erro: Response.json({ error: 'Forbidden' }, { status: 403, headers }) };
  }
  return { user };
}

// Somente administradores (workflows chamam a função como o criador, que é admin).
export async function exigirAdmin(base44, headers) {
  const user = await usuarioAutenticado(base44);
  if (!user) return { erro: Response.json({ error: 'Unauthorized' }, { status: 401, headers }) };
  if (user.role !== 'admin') {
    return { erro: Response.json({ error: 'Forbidden' }, { status: 403, headers }) };
  }
  return { user };
}