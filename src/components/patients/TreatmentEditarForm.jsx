import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const CATEGORIAS = ["preenchimento", "toxina", "fios", "bioestimulador", "enzimas", "microagulhamento", "avulso"];
const STATUS = ["indicado", "agendado", "realizado", "cancelado"];

const field = { backgroundColor: "#1A2030", borderColor: "#252D3E", color: "#E8EDF5" };

export default function TreatmentEditarForm({ tratamento, onSubmit, onCancel, saving }) {
  const [form, setForm] = useState({
    protocolo_nome: tratamento.protocolo_nome || "",
    categoria: tratamento.categoria || "avulso",
    status: tratamento.status || "indicado",
    valor: tratamento.valor ?? "",
    quantidade_ml: tratamento.quantidade_ml ?? "",
    data_indicacao: tratamento.data_indicacao || "",
    data_realizacao: tratamento.data_realizacao || "",
    regioes_tratadas: (tratamento.regioes_tratadas || []).join(", "),
    observacoes: tratamento.observacoes || "",
  });

  const patch = (dados) => setForm((f) => ({ ...f, ...dados }));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      protocolo_nome: form.protocolo_nome.trim(),
      categoria: form.categoria,
      status: form.status,
      valor: Number(form.valor) || 0,
      quantidade_ml: form.quantidade_ml === "" ? null : Number(form.quantidade_ml),
      data_indicacao: form.data_indicacao,
      data_realizacao: form.data_realizacao,
      regioes_tratadas: form.regioes_tratadas.split(",").map((r) => r.trim()).filter(Boolean),
      observacoes: form.observacoes,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 min-h-0 flex-1">
      <div className="space-y-3 overflow-y-auto min-h-0 flex-1 pr-1">
        <div>
          <Label className="text-xs" style={{ color: "#B0BBCF" }}>Nome do tratamento / protocolo</Label>
          <Input
            value={form.protocolo_nome}
            onChange={(e) => patch({ protocolo_nome: e.target.value })}
            className="mt-1"
            style={field}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs" style={{ color: "#B0BBCF" }}>Categoria</Label>
            <Select value={form.categoria} onValueChange={(v) => patch({ categoria: v })}>
              <SelectTrigger className="mt-1" style={field}><SelectValue /></SelectTrigger>
              <SelectContent style={{ backgroundColor: "#1A2030", borderColor: "#252D3E" }}>
                {CATEGORIAS.map((c) => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs" style={{ color: "#B0BBCF" }}>Status</Label>
            <Select value={form.status} onValueChange={(v) => patch({ status: v })}>
              <SelectTrigger className="mt-1" style={field}><SelectValue /></SelectTrigger>
              <SelectContent style={{ backgroundColor: "#1A2030", borderColor: "#252D3E" }}>
                {STATUS.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs" style={{ color: "#B0BBCF" }}>Valor (R$)</Label>
            <Input
              type="number"
              step="0.01"
              value={form.valor}
              onChange={(e) => patch({ valor: e.target.value })}
              className="mt-1"
              style={field}
            />
          </div>
          <div>
            <Label className="text-xs" style={{ color: "#B0BBCF" }}>Quantidade (ml)</Label>
            <Input
              type="number"
              step="0.1"
              value={form.quantidade_ml}
              onChange={(e) => patch({ quantidade_ml: e.target.value })}
              className="mt-1"
              style={field}
            />
          </div>
          <div>
            <Label className="text-xs" style={{ color: "#B0BBCF" }}>Data de indicação</Label>
            <Input
              type="date"
              value={form.data_indicacao}
              onChange={(e) => patch({ data_indicacao: e.target.value })}
              className="mt-1"
              style={field}
            />
          </div>
          <div>
            <Label className="text-xs" style={{ color: "#B0BBCF" }}>Data de realização</Label>
            <Input
              type="date"
              value={form.data_realizacao}
              onChange={(e) => patch({ data_realizacao: e.target.value })}
              className="mt-1"
              style={field}
            />
          </div>
        </div>

        <div>
          <Label className="text-xs" style={{ color: "#B0BBCF" }}>Regiões tratadas (separadas por vírgula)</Label>
          <Input
            value={form.regioes_tratadas}
            onChange={(e) => patch({ regioes_tratadas: e.target.value })}
            placeholder="Ex: malar, sulco nasogeniano"
            className="mt-1"
            style={field}
          />
        </div>

        <div>
          <Label className="text-xs" style={{ color: "#B0BBCF" }}>Observações</Label>
          <Textarea
            rows={3}
            value={form.observacoes}
            onChange={(e) => patch({ observacoes: e.target.value })}
            className="mt-1"
            style={field}
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-3 border-t shrink-0" style={{ borderColor: "#252D3E" }}>
        <Button type="button" variant="outline" onClick={onCancel} style={{ borderColor: "#252D3E", color: "#E8EDF5" }}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving} style={{ backgroundColor: "#C5A059", color: "#111620" }}>
          {saving ? "Salvando..." : "Salvar alterações"}
        </Button>
      </div>
    </form>
  );
}