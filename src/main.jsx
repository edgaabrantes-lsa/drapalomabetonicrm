// O carregador deve iniciar antes de qualquer dependência React ou SDK.
// Se uma dependência falhar no Safari, a tela de diagnóstico HTML permanece disponível.
import('./bootstrap.jsx').catch((error) => {
  console.error('HEALTHIVO: falha ao importar aplicação', error);
  const panel = document.getElementById('healthivo-startup');
  const message = document.getElementById('healthivo-startup-message');
  const code = document.getElementById('healthivo-startup-code');
  if (message) message.textContent = 'Falha no carregamento: ' + String(error?.message || error).slice(0,240) + '. Seus dados continuam preservados.';
  if (code) code.textContent = 'Diagnóstico: módulo indisponível / ' + (error?.name || 'erro');
  if (panel) panel.style.display = 'flex';
});
