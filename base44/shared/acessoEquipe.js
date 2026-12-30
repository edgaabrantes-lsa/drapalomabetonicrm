// Verificação de acesso das funções de backend.
// Exige login e, quando a ação é da equipe, vínculo ativo na clínica.

export async function usuarioAutenticado(base44) {
  return await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
}

// Admin ou profissional/equipe com vínculo ativo (ClinicUser.status === 'ativo').
export async function exigirEquipe(base44, headers) {
  const user = await usuarioAutenticado(base44);
  if (!user) return { erro: Response.json({ error: 'Unauthorized' }, { status: 401, headers }) };
  if (user.role === 'admin') return { user };
  const vinculos = await base44.asServiceRole.entities.ClinicUser.filter({
    email: user.email,
    status: 'ativo',
  });
  if (!vinculos || vinculos.length === 0) {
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