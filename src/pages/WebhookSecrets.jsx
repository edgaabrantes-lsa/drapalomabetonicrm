import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

export default function WebhookSecrets() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    base44.functions.invoke("getWebhookSecrets", {})
      .then(res => setStatus(res.data?.configured || {}))
      .catch(() => setError("Não foi possível verificar a configuração. Confirme seu acesso administrativo."));
  }, []);
  return <main className="p-6 max-w-2xl mx-auto text-white">
    <h1 className="text-2xl font-semibold mb-3">Segurança das integrações Sensor Flow</h1>
    <p className="mb-6">As chaves privadas não podem ser exibidas ou copiadas pelo navegador, mesmo para administradores. Configure-as no painel seguro de variáveis do Base44.</p>
    {error && <p role="alert">{error}</p>}
    {!status && !error && <p>Verificando configurações…</p>}
    {status && Object.entries(status).map(([name, configured]) =>
      <section key={name} className="p-4 mb-3 rounded-xl border border-slate-600">
        <strong>{name}</strong><p>{configured ? "Configurada no servidor" : "Pendente de configuração"}</p>
      </section>
    )}
    <p className="text-sm opacity-75 mt-4">Para configurar ou substituir credenciais, utilize o gerenciamento de Secrets do Base44. Não envie valores por chat ou e-mail.</p>
  </main>;
}
