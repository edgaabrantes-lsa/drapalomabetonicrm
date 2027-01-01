import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Plus, RefreshCw, CheckCircle2, AlertTriangle, Loader2, Users } from "lucide-react";
import TenantCard from "@/components/assinaturas/TenantCard";
import TenantForm from "@/components/assinaturas/TenantForm";

export default function AssinaturasCRM() {
  const [formAberto, setFormAberto] = useState(false);
  const [emEdicao, setEmEdicao] = useState(null);
  const [conexao, setConexao] = useState("verificando");
  const [webhook, setWebhook] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["healthivo-billing"],
    queryFn: async () => (await base44.functions.invoke("healthivoBilling", { action: "listar" })).data,
  });

  const { data: eventosAsaas = [] } = useQuery({
    queryKey: ["asaas-eventos"],
    queryFn: () => base44.entities.AsaasEvento.list("-recebido_em", 30),
  });

  async function testarConexao() {
    setConexao("verificando");
    try {
      const res=await base44.functions.invoke("healthivoBilling", { action: "testar_conexao" });
      setWebhook(res.data?.webhook_configurado===true);
      setConexao("ok");
    } catch {
      setConexao("erro");
    }
  }

  useEffect(() => { testarConexao(); }, []);

  const tenants = data?.tenants || [];
  const eventos = eventosAsaas;

  return (
    <div className="mobile-safe p-4 md:p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="corp-page-title">Assinaturas das Clínicas</h1>
          <p className="corp-page-subtitle">Cobrança mensal das clínicas que usam o CRM, via Asaas.</p>
          <p className="text-xs text-amber-300 mt-2">Cadastro administrativo. A liberação automática do ambiente independente depende da validação de isolamento de dados; não convide novas clínicas para a base legada.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={testarConexao} disabled={conexao === "verificando"}>
            <RefreshCw className={`h-4 w-4 mr-2 ${conexao === "verificando" ? "animate-spin" : ""}`} /> Testar conexão
          </Button>
          <Button onClick={() => { setEmEdicao(null); setFormAberto(true); }}>
            <Plus className="h-4 w-4 mr-2" /> Nova clínica
          </Button>
        </div>
      </div>

      <div className="corp-card flex items-center gap-2 text-sm">
        {conexao === "verificando" && <><Loader2 className="h-4 w-4 animate-spin" /> Verificando conexão com o Asaas…</>}
        {conexao === "ok" && <><CheckCircle2 className="h-4 w-4" style={{ color: "#15803D" }} /> API Asaas conectada. {webhook?"Token do webhook configurado; entrega ainda precisa ser validada.":"Token do webhook pendente — novas cobranças bloqueadas."}</>}
        {conexao === "erro" && <><AlertTriangle className="h-4 w-4" style={{ color: "#B91C1C" }} /> Não foi possível falar com o Asaas. Confira a chave de API em Secrets.</>}
      </div>

      {isError ? <p role="alert" className="text-sm text-rose-300">Apenas a conta-mãe autorizada pode consultar as assinaturas.</p> : isLoading ? (
        <div className="corp-card flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Carregando clínicas…</div>
      ) : tenants.length === 0 ? (
        <div className="corp-card text-sm">
          <Users className="h-5 w-5 mb-2" />
          Nenhuma clínica cadastrada ainda. Use “Nova clínica” para registrar a primeira e gerar a assinatura mensal.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {tenants.map((t) => (
            <TenantCard
              key={t.id}
              tenant={t}
              onEditar={(tenant) => { setEmEdicao(tenant); setFormAberto(true); }}
              onAtualizar={refetch}
            />
          ))}
        </div>
      )}

      {eventos.length > 0 && (
        <div className="corp-card">
          <h2 className="mb-3">Últimos eventos recebidos do Asaas</h2>
          <div className="space-y-1 text-xs">
            {eventos.map((ev) => (
              <div key={ev.id} className="flex justify-between gap-3 border-b border-border py-1 last:border-0">
                <span>{ev.tipo || "evento"}{ev.clinica_status ? ` · clínica ${ev.clinica_status}` : ""}</span>
                <span className="text-muted-foreground">
                  {ev.recebido_em ? new Date(ev.recebido_em).toLocaleString("pt-BR") : "—"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <TenantForm
        open={formAberto}
        onOpenChange={setFormAberto}
        tenant={emEdicao}
        onSalvo={refetch}
      />
    </div>
  );
}