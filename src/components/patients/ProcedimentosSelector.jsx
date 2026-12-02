import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Check, X } from "lucide-react";

const fmtBRL = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function ProcedimentosSelector({ procedimentos, itens, setItens, isLoading }) {
  const [busca, setBusca] = useState("");

  const filtrados = procedimentos.filter((p) =>
    (p.name || "").toLowerCase().includes(busca.toLowerCase())
  );

  const toggle = (proc) => {
    const existe = itens.find((i) => i.id === proc.id);
    if (existe) {
      setItens(itens.filter((i) => i.id !== proc.id));
    } else {
      setItens([
        ...itens,
        {
          id: proc.id,
          nome: proc.name,
          categoria: proc.category,
          valor: proc.price || 0,
          qtd: 1,
          regioes: "",
          obs: "",
        },
      ]);
    }
  };

  const patch = (id, dados) =>
    setItens(itens.map((i) => (i.id === id ? { ...i, ...dados } : i)));

  const total = itens.reduce((s, i) => s + (Number(i.valor) || 0), 0);

  return (
    <div className="space-y-3">
      <Input
        placeholder="Buscar procedimento..."
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        style={{ backgroundColor: "#1A2030", borderColor: "#252D3E", color: "#E8EDF5" }}
      />

      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
        {isLoading ? (
          <p className="text-sm p-4 text-center" style={{ color: "#8A95AA" }}>Carregando procedimentos...</p>
        ) : filtrados.length === 0 ? (
          <p className="text-sm p-4 text-center" style={{ color: "#8A95AA" }}>Nenhum procedimento encontrado.</p>
        ) : (
          filtrados.map((proc) => {
            const selecionado = itens.find((i) => i.id === proc.id);
            return (
              <button
                type="button"
                key={proc.id}
                onClick={() => toggle(proc)}
                className="w-full text-left p-3 rounded-lg border transition-all flex items-center gap-3"
                style={{
                  borderColor: selecionado ? "#C5A059" : "#252D3E",
                  backgroundColor: selecionado ? "rgba(197,160,89,0.10)" : "#171D29",
                }}
              >
                <span
                  className="flex items-center justify-center flex-shrink-0 rounded"
                  style={{
                    width: 18,
                    height: 18,
                    backgroundColor: selecionado ? "#C5A059" : "transparent",
                    border: selecionado ? "none" : "1px solid #252D3E",
                    color: "#111620",
                  }}
                >
                  {selecionado && <Check style={{ width: 12, height: 12 }} />}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium truncate" style={{ color: "#F0F4FA" }}>
                    {proc.name}
                  </span>
                  {(proc.linha || proc.description) && (
                    <span className="block text-xs truncate" style={{ color: "#8A95AA" }}>
                      {proc.linha ? `${proc.linha} · ` : ""}{proc.description || ""}
                    </span>
                  )}
                </span>
                <span className="text-right flex-shrink-0">
                  <span className="block text-sm font-semibold" style={{ color: "#C5A059" }}>
                    {fmtBRL(proc.price)}{proc.valor_por_ml ? "/ml" : ""}
                  </span>
                  {proc.category && (
                    <Badge className="text-xs border-0 mt-0.5" style={{ backgroundColor: "#252D3E", color: "#8A95AA" }}>
                      {proc.category}
                    </Badge>
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>

      {itens.length > 0 && (
        <div className="p-3 rounded-lg border space-y-3" style={{ backgroundColor: "#171D29", borderColor: "rgba(197,160,89,0.25)" }}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium" style={{ color: "#C5A059" }}>
              Procedimentos selecionados ({itens.length})
            </p>
            <p className="text-sm font-semibold" style={{ color: "#F0F4FA" }}>Total: {fmtBRL(total)}</p>
          </div>

          {itens.map((it) => (
            <div key={it.id} className="p-3 rounded-lg border space-y-2" style={{ backgroundColor: "#1A2030", borderColor: "#252D3E" }}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium" style={{ color: "#F0F4FA" }}>{it.nome}</p>
                <button
                  type="button"
                  onClick={() => toggle(it)}
                  style={{ background: "transparent", border: "none", cursor: "pointer", color: "#8A95AA" }}
                  aria-label={`Remover ${it.nome}`}
                >
                  <X style={{ width: 14, height: 14 }} />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label className="text-xs" style={{ color: "#B0BBCF" }}>Valor (R$)</Label>
                  <Input
                    type="number"
                    value={it.valor}
                    onChange={(e) => patch(it.id, { valor: e.target.value })}
                    style={{ backgroundColor: "#171D29", borderColor: "#252D3E", color: "#E8EDF5" }}
                  />
                </div>
                <div>
                  <Label className="text-xs" style={{ color: "#B0BBCF" }}>Qtd / ml</Label>
                  <Input
                    type="number"
                    value={it.qtd}
                    onChange={(e) => patch(it.id, { qtd: e.target.value })}
                    style={{ backgroundColor: "#171D29", borderColor: "#252D3E", color: "#E8EDF5" }}
                  />
                </div>
                <div>
                  <Label className="text-xs" style={{ color: "#B0BBCF" }}>Regiões</Label>
                  <Input
                    placeholder="Ex: lábios"
                    value={it.regioes}
                    onChange={(e) => patch(it.id, { regioes: e.target.value })}
                    style={{ backgroundColor: "#171D29", borderColor: "#252D3E", color: "#E8EDF5" }}
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs" style={{ color: "#B0BBCF" }}>Observações clínicas</Label>
                <Input
                  placeholder="Notas do procedimento..."
                  value={it.obs}
                  onChange={(e) => patch(it.id, { obs: e.target.value })}
                  style={{ backgroundColor: "#171D29", borderColor: "#252D3E", color: "#E8EDF5" }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}