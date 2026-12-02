import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Star, Syringe } from "lucide-react";
import ProcedimentosSelector from "@/components/patients/ProcedimentosSelector";

const CATEGORIAS = ["preenchimento", "toxina", "fios", "bioestimulador", "enzimas", "microagulhamento", "avulso"];

const fmtBRL = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const categoriaValida = (cat) => (CATEGORIAS.includes(cat) ? cat : "avulso");

export default function TreatmentIndicarForm({ patientId, patientName, onSubmit, onCancel }) {
  const [modo, setModo] = useState("protocolo");
  const [protocoloId, setProtocoloId] = useState("");
  const [valorProtocolo, setValorProtocolo] = useState("");
  const [itens, setItens] = useState([]);
  const [data, setData] = useState(new Date().toISOString().split("T")[0]);
  const [obs, setObs] = useState("");

  const { data: protocolos = [] } = useQuery({
    queryKey: ["protocolos-premium-indicar"],
    queryFn: () => base44.entities.ProtocoloPremium.list(),
  });

  const { data: procedimentos = [], isLoading: carregandoProcedimentos } = useQuery({
    queryKey: ["procedures-oficial"],
    queryFn: () => base44.entities.Procedure.list(),
  });

  const protocolosAtivos = protocolos.filter((p) => p.status !== "inativo");
  const procedimentosAtivos = procedimentos.filter((p) => p.status !== "inactive");
  const protocolo = protocolosAtivos.find((p) => p.id === protocoloId);

  const selecionarProtocolo = (id) => {
    const p = protocolosAtivos.find((x) => x.id === id);
    setProtocoloId(id);
    setValorProtocolo(p?.valor_min || "");
  };

  const podeSalvar = modo === "protocolo" ? !!protocolo : itens.length > 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!podeSalvar) return;

    const base = {
      patient_id: patientId,
      patient_name: patientName,
      status: "indicado",
      data_indicacao: data,
    };

    if (modo === "protocolo") {
      onSubmit([{
        ...base,
        protocolo_id: protocolo.id,
        protocolo_nome: protocolo.nome,
        categoria: categoriaValida(protocolo.categoria),
        tipo: "protocolo",
        valor: Number(valorProtocolo) || protocolo.valor_min || 0,
        regioes_tratadas: protocolo.regioes?.length ? protocolo.regioes : (protocolo.inclui || []),
        observacoes: obs,
      }]);
      return;
    }

    onSubmit(itens.map((it) => ({
      ...base,
      protocolo_nome: it.nome,
      categoria: categoriaValida(it.categoria),
      tipo: "avulso",
      valor: Number(it.valor) || 0,
      quantidade_ml: Number(it.qtd) || 1,
      regioes_tratadas: it.regioes ? [it.regioes] : [],
      observacoes: it.obs || "",
    })));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Dois menus: Protocolos e Procedimentos */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setModo("protocolo")}
          className="flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-all"
          style={{
            borderColor: modo === "protocolo" ? "#C5A059" : "#252D3E",
            backgroundColor: modo === "protocolo" ? "rgba(197,160,89,0.12)" : "#171D29",
            color: modo === "protocolo" ? "#C5A059" : "#C8D0DF",
          }}
        >
          <Star style={{ width: 14, height: 14 }} /> Protocolos
        </button>
        <button
          type="button"
          onClick={() => setModo("procedimento")}
          className="flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-all"
          style={{
            borderColor: modo === "procedimento" ? "#C5A059" : "#252D3E",
            backgroundColor: modo === "procedimento" ? "rgba(197,160,89,0.12)" : "#171D29",
            color: modo === "procedimento" ? "#C5A059" : "#C8D0DF",
          }}
        >
          <Syringe style={{ width: 14, height: 14 }} /> Procedimentos
        </button>
      </div>

      {modo === "protocolo" ? (
        <div className="space-y-3">
          <div>
            <Label className="text-sm mb-2 block" style={{ color: "#B0BBCF" }}>Selecionar protocolo</Label>
            <Select value={protocoloId} onValueChange={selecionarProtocolo}>
              <SelectTrigger style={{ backgroundColor: "#1A2030", borderColor: "#252D3E", color: "#E8EDF5" }}>
                <SelectValue placeholder="Escolha um protocolo..." />
              </SelectTrigger>
              <SelectContent style={{ backgroundColor: "#1A2030", borderColor: "#252D3E" }}>
                {protocolosAtivos.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nome} — {fmtBRL(p.valor_min)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {protocolo && (
            <div className="p-3 rounded-lg border" style={{ backgroundColor: "#171D29", borderColor: "#252D3E" }}>
              <p className="text-sm font-medium mb-1" style={{ color: "#F0F4FA" }}>{protocolo.nome}</p>
              {protocolo.objetivo && (
                <p className="text-xs mb-2" style={{ color: "#C8D0DF" }}>{protocolo.objetivo}</p>
              )}
              <div>
                <Label className="text-xs" style={{ color: "#B0BBCF" }}>Valor do protocolo (R$)</Label>
                <Input
                  type="number"
                  value={valorProtocolo}
                  onChange={(e) => setValorProtocolo(e.target.value)}
                  style={{ backgroundColor: "#1A2030", borderColor: "#252D3E", color: "#E8EDF5" }}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <ProcedimentosSelector
          procedimentos={procedimentosAtivos}
          itens={itens}
          setItens={setItens}
          isLoading={carregandoProcedimentos}
        />
      )}

      {modo === "protocolo" && (
        <div>
          <Label className="text-sm mb-2 block" style={{ color: "#B0BBCF" }}>Observações</Label>
          <Input
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            placeholder="Notas do protocolo..."
            style={{ backgroundColor: "#1A2030", borderColor: "#252D3E", color: "#E8EDF5" }}
          />
        </div>
      )}

      <div>
        <Label className="text-sm mb-2 block" style={{ color: "#B0BBCF" }}>Data de indicação</Label>
        <Input
          type="date"
          value={data}
          onChange={(e) => setData(e.target.value)}
          style={{ backgroundColor: "#1A2030", borderColor: "#252D3E", color: "#E8EDF5" }}
        />
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="outline" onClick={onCancel} style={{ borderColor: "#252D3E", color: "#E8EDF5" }}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!podeSalvar} style={{ backgroundColor: "#C5A059", color: "#111620" }}>
          {modo === "procedimento" && itens.length > 1 ? `Indicar ${itens.length} procedimentos` : "Indicar Tratamento"}
        </Button>
      </div>
    </form>
  );
}