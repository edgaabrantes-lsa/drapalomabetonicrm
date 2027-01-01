import React, { useMemo, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import AnamnesePainel from "@/components/anamnese/AnamnesePainel";
import AnamnesePacientesLista from "@/components/anamnese/AnamnesePacientesLista";
import { usePermissions } from "@/lib/PermissionsContext";

export default function AnamnesePacientes() {
  const { hasAction } = usePermissions();
  const [busca, setBusca] = useState("");
  const [paciente, setPaciente] = useState(null);
  const [params] = useSearchParams();
  const catalogType = params.get("catalog_type");
  const catalogId = params.get("catalog_id");
  const starting = !!catalogType && !!catalogId;
  const catalogQuery = useQuery({
    queryKey:["catalog-start",catalogType,catalogId],
    enabled: starting && hasAction("ver_anamnese") && ["procedure","premium"].includes(catalogType),
    queryFn: async () => {
      const item = await (catalogType === "procedure" ? base44.entities.Procedure : base44.entities.ProtocoloPremium).get(catalogId);
      if (!item || ["inactive","inativo"].includes(item.status)) throw new Error("Item indisponível");
      const name = catalogType === "procedure" ? item.name : item.nome;
      if (!name) throw new Error("Item indisponível");
      return {type:catalogType,name};
    }
  });
  const initialCatalog = starting ? catalogQuery.data : null;


  const { data: pacientesResp, isLoading } = useQuery({
    queryKey: ["patients", "anamnese"],
    queryFn: () => base44.entities.Patient.list("full_name", 500),
  });
  const pacientes = pacientesResp?.items || pacientesResp || [];

  useEffect(()=>{const id=params.get("patient_id"); if(id&&hasAction("ver_anamnese")&&(!starting||initialCatalog)){const found=pacientes.find(p=>p.id===id);if(found)setPaciente(found)}},[pacientesResp, initialCatalog, params]);
  const { data: anamnesesResp } = useQuery({
    queryKey: ["anamneses", "todas"],
    queryFn: () => base44.entities.Anamnese.list("-data_avaliacao", 500),
  });
  const anamneses = anamnesesResp?.items || anamnesesResp || [];

  const { data: user } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });

  const ultimaPorPaciente = useMemo(() => {
    const mapa = {};
    anamneses.forEach((a) => {
      if (!a.patient_id) return;
      if (!mapa[a.patient_id] || (a.data_avaliacao || "") > (mapa[a.patient_id].data_avaliacao || "")) {
        mapa[a.patient_id] = a;
      }
    });
    return mapa;
  }, [anamneses]);

  if (!hasAction("ver_anamnese")) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <h2 style={{ fontSize: 18, color: "#FFFFFF", fontWeight: 500 }}>Acesso Restrito</h2>
          <p style={{ fontSize: 13, color: "#666666", marginTop: 8, maxWidth: 340 }}>
            A anamnese contém dados clínicos sensíveis e está disponível apenas para profissionais autorizados.
          </p>
        </div>
      </div>
    );
  }

  const filtrados = pacientes.filter((p) =>
    !busca.trim() || (p.full_name || "").toLowerCase().includes(busca.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em", color: "#FFFFFF", margin: 0 }}>
          Anamnese de Pacientes
        </h1>
        <p style={{ fontSize: 13, color: "#666666", marginTop: 4 }}>
          Avaliação clínica e planejamento estético com mapa facial editável
        </p>
      </div>

      {starting && <section className="svPlate space-y-2">
        {initialCatalog ? <><p className="font-semibold" style={{color:"var(--color-text-primary)"}}>Iniciar: {initialCatalog.name}</p><p className="text-sm" style={{color:"var(--color-text-secondary)"}}>Selecione o paciente para abrir uma nova anamnese com o item já selecionado. Nenhum consumo será lançado sem confirmação.</p></> :
          <p role="status" className="text-sm">{catalogQuery.isFetching ? "Carregando item selecionado…" : "O item selecionado não está disponível."}</p>}
        <Link className="text-sm underline" to="/ProtocolosPremium">Voltar ao catálogo</Link>
      </section>}
      <Input
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Buscar paciente por nome..."
        className="bg-[#121212] border-[#2B2B2B] text-white"
        style={{ height: 38, fontSize: 13, maxWidth: 380 }}
      />

      <section className="healthivo-surface healthivo-anamnese-patient-list" aria-label="Pacientes cadastrados">
        {isLoading ? (
          <div style={{ padding: 40, textAlign: "center" }}>
            <div className="inline-block w-6 h-6 border-2 border-[#2B2B2B] border-t-[#C8A96A] rounded-full animate-spin" />
          </div>
        ) : filtrados.length === 0 ? (
          <div style={{ padding: 40, textAlign: "center" }}>
            <p style={{ fontSize: 14, color: "#666666" }}>Nenhuma paciente encontrada</p>
          </div>
        ) : (
          <AnamnesePacientesLista
            pacientes={filtrados}
            ultimaPorPaciente={ultimaPorPaciente}
            onAbrir={p=>{if(!starting||initialCatalog)setPaciente(p)}}
            iniciando={starting}
            disabled={starting&&!initialCatalog}
          />
        )}
      </section>

      <Dialog open={!!paciente} onOpenChange={(o) => { if (!o) setPaciente(null); }}>
        <DialogContent className="svClinical healthivo-anamnese-dialog">
          <DialogHeader className="healthivo-anamnese-dialog-header">
            <DialogTitle className="healthivo-anamnese-dialog-title">
              Anamnese — {paciente?.full_name}
            </DialogTitle>
            <DialogDescription className="sr-only">Histórico de avaliações clínicas e autorizações do atendimento.</DialogDescription>
          </DialogHeader>
          {paciente && <AnamnesePainel patient={paciente} currentUser={user} initialCatalog={initialCatalog} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}