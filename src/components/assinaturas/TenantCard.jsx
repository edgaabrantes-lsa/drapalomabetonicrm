import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import WorkspaceMembers from "./WorkspaceMembers";
import { Button } from "@/components/ui/button";
import { Copy, ExternalLink, Loader2, Ban, Pencil, Link2 } from "lucide-react";

const STATUS = {
  pending_payment: { label: "Aguardando pagamento", cor: "#B45309", fundo: "rgba(245,158,11,0.12)" },
  active: { label: "Ativa", cor: "#15803D", fundo: "rgba(21,128,61,0.12)" },
  past_due: { label: "Em atraso", cor: "#B91C1C", fundo: "rgba(220,38,38,0.12)" },
  suspended: { label: "Suspensa", cor: "#4B5563", fundo: "rgba(107,114,128,0.12)" },
  cancelled: { label: "Cancelada", cor: "#4B5563", fundo: "rgba(107,114,128,0.12)" },
};

const brl = (v) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(v) || 0);
const dataBR = (iso) => {
  if (!iso) return "—";
  const d = new Date(String(iso).length === 10 ? `${iso}T12:00:00` : iso);
  return isNaN(d) ? "—" : d.toLocaleDateString("pt-BR");
};

export default function TenantCard({ tenant, onEditar, onAtualizar }) {
  const [ocupado, setOcupado] = useState(false);
  const [showMembers,setShowMembers]=useState(false);
  const [link, setLink] = useState("");
  const [aviso, setAviso] = useState("");
  const status = STATUS[tenant.status] || STATUS.pending_payment;

  async function enablePilot(){
    if(!confirm("Habilitar ambiente exclusivo de homologação? Use somente dados fictícios, sem cobrança."))return;
    setOcupado(true);try{await base44.functions.invoke("healthivoProvision",{action:"enable_pilot",tenant_id:tenant.id,confirm_fictitious:true});setShowMembers(true);onAtualizar?.()}catch(e){setAviso(e.response?.data?.error||"Não foi possível habilitar.")}finally{setOcupado(false)}
  }
  async function gerarCobranca() {
    if (!tenant.asaas_subscription_id && !window.confirm("Emitir uma assinatura real de "+brl(tenant.plan_value)+" / mês para "+tenant.name+"?")) return;
    setOcupado(true);
    setAviso("");
    try {
      const resp = await base44.functions.invoke("healthivoBilling", { action: "criar_assinatura", tenant_id: tenant.id, confirmacao_cobranca: true });
      setLink(resp.data?.invoice_url || "");
      if (!resp.data?.invoice_url) setAviso("Assinatura criada, mas o Asaas ainda não gerou o link da cobrança.");
      onAtualizar?.();
    } catch (e) {
      setAviso(e?.response?.data?.error || "Não foi possível gerar a cobrança.");
    } finally {
      setOcupado(false);
    }
  }

  async function cancelar() {
    if (!window.confirm(`Cancelar a assinatura de ${tenant.name}? As cobranças futuras serão interrompidas.`)) return;
    setOcupado(true);
    setAviso("");
    try {
      await base44.functions.invoke("healthivoBilling", { action: "cancelar_assinatura", tenant_id: tenant.id });
      setLink("");
      onAtualizar?.();
    } catch (e) {
      setAviso(e?.response?.data?.error || "Não foi possível cancelar a assinatura.");
    } finally {
      setOcupado(false);
    }
  }

  function copiar() {
    navigator.clipboard?.writeText(link);
    setAviso("Link copiado.");
  }

  return (
    <div className="corp-card space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3>{tenant.name}</h3>
          <p className="text-xs mt-1">
            {tenant.plan_code || "Plano não definido"} · {brl(tenant.plan_value)}/mês
          </p>
        </div>
        <span
          className="corp-badge"
          style={{ color: status.cor, background: status.fundo, whiteSpace: "nowrap" }}
        >
          {status.label}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div><span className="corp-label block">Responsável</span>{tenant.owner_email || "—"}</div>
        <div><span className="corp-label block">Próximo vencimento</span>{dataBR(tenant.next_due_date)}</div>
        <div><span className="corp-label block">Último pagamento</span>{tenant.last_payment_at ? dataBR(tenant.last_payment_at) : "—"}</div>
        <div><span className="corp-label block">Assinatura Asaas</span>{tenant.asaas_subscription_id || "não criada"}</div>
      </div>

      {link && (
        <div className="flex items-center gap-2 rounded-md p-2" style={{ background: "rgba(255,255,255,0.04)" }}>
          <Link2 className="h-4 w-4 shrink-0" />
          <a href={link} target="_blank" rel="noreferrer" className="text-xs truncate flex-1" style={{ color: "var(--color-accent)" }}>{link}</a>
          <Button size="sm" variant="ghost" onClick={copiar}><Copy className="h-3.5 w-3.5" /></Button>
          <a href={link} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost"><ExternalLink className="h-3.5 w-3.5" /></Button></a>
        </div>
      )}

      {aviso && <p className="text-xs">{aviso}</p>}

      <div className="space-y-2"><p className="text-xs">Ambiente: {tenant.workspace_mode==="pilot"?"Homologação — sem dados reais":tenant.workspace_mode==="ready"?"Liberado":"Não homologado"}</p>{!tenant.asaas_subscription_id&&!["pilot","ready"].includes(tenant.workspace_mode)&&<Button size="sm" variant="outline" disabled={ocupado} onClick={enablePilot}>Habilitar piloto isolado</Button>}{["pilot","ready"].includes(tenant.workspace_mode)&&<Button size="sm" variant="outline" onClick={()=>setShowMembers(v=>!v)}>{showMembers?"Ocultar equipe":"Gerenciar equipe"}</Button>}{showMembers&&<WorkspaceMembers admin tenantId={tenant.id} ownerEmail={tenant.owner_email}/>}</div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={gerarCobranca} disabled={ocupado||(!tenant.asaas_subscription_id&&tenant.workspace_mode!=="ready")}>
          {ocupado && <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />}
          {tenant.asaas_subscription_id ? "Ver link da cobrança" : "Gerar assinatura"}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onEditar?.(tenant)} disabled={ocupado}>
          <Pencil className="h-3.5 w-3.5 mr-2" /> Editar
        </Button>
        {tenant.asaas_subscription_id && tenant.status !== "cancelled" && (
          <Button size="sm" variant="ghost" onClick={cancelar} disabled={ocupado}>
            <Ban className="h-3.5 w-3.5 mr-2" /> Cancelar
          </Button>
        )}
      </div>
    </div>
  );
}