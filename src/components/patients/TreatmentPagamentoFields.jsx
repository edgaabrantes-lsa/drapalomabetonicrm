import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CurrencyInput from "@/components/ui/CurrencyInput";

export const PAGAMENTOS = ["pix", "dinheiro", "cartao_credito", "cartao_debito", "transferencia", "boleto", "link_pagamento", "outro"];

export const PAG_LABELS = {
  pix: "PIX",
  dinheiro: "Dinheiro",
  cartao_credito: "Cartão de Crédito",
  cartao_debito: "Cartão de Débito",
  transferencia: "Transferência",
  boleto: "Boleto",
  link_pagamento: "Link de Pagamento",
  outro: "Outro",
};

export const STATUS_FIN_LABELS = {
  pendente: "Pendente",
  entrada_paga: "Entrada paga",
  pago_parcial: "Parcialmente pago",
  parcelado_nao_quitado: "Parcelado não quitado",
  pago_integral: "Pago integral",
  aguardando_conferencia: "Aguardando conferência",
  conferido: "Conferido",
  em_atraso: "Em atraso",
  cancelado: "Cancelado",
  reembolsado: "Reembolsado",
};

const fmtBRL = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const field = { backgroundColor: "#1A2030", borderColor: "#252D3E", color: "#E8EDF5" };

/** Calcula valores e status financeiro a partir do preenchimento do pagamento. */
export function calcularResumoPagamento(pag = {}) {
  const total = Number(pag.valor_total) || 0;
  const entrada = Number(pag.entrada) || 0;
  const parcelas = Math.max(1, Number(pag.num_parcelas) || 1);
  const cartao = ["cartao_credito", "cartao_debito"].includes(pag.forma_pagamento);
  const taxa = Number(pag.taxa_juros_pct) || 0;
  const juros = cartao ? (total * taxa) / 100 : 0;
  const liquido = cartao ? (pag.absorver_juros ? total - juros : total) : total;
  const saldo = Math.max(total - entrada, 0);
  const valorParcela = saldo / parcelas;

  const statusAuto = total <= 0
    ? "pendente"
    : entrada >= total
      ? "pago_integral"
      : parcelas > 1
        ? "parcelado_nao_quitado"
        : entrada > 0
          ? "pago_parcial"
          : "pendente";

  return { total, entrada, parcelas, cartao, taxa, juros, liquido, saldo, valorParcela, statusAuto };
}

export default function TreatmentPagamentoFields({ pag, setPag }) {
  const patch = (dados) => setPag((p) => ({ ...p, ...dados }));
  const resumo = calcularResumoPagamento(pag);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs" style={{ color: "#B0BBCF" }}>Forma de pagamento</Label>
          <Select value={pag.forma_pagamento} onValueChange={(v) => patch({ forma_pagamento: v })}>
            <SelectTrigger className="mt-1" style={field}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent style={{ backgroundColor: "#1A2030", borderColor: "#252D3E" }}>
              {PAGAMENTOS.map((p) => (
                <SelectItem key={p} value={p}>{PAG_LABELS[p]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs" style={{ color: "#B0BBCF" }}>Valor total (R$)</Label>
          <CurrencyInput value={pag.valor_total} onChange={(v) => patch({ valor_total: v })} className="mt-1" style={field} />
        </div>
        <div>
          <Label className="text-xs" style={{ color: "#B0BBCF" }}>Entrada (R$)</Label>
          <CurrencyInput value={pag.entrada} onChange={(v) => patch({ entrada: v })} className="mt-1" style={field} />
        </div>
        <div>
          <Label className="text-xs" style={{ color: "#B0BBCF" }}>Nº de parcelas</Label>
          <Input
            type="number"
            min="1"
            max="36"
            value={pag.num_parcelas}
            onChange={(e) => patch({ num_parcelas: e.target.value })}
            className="mt-1"
            style={field}
          />
        </div>
        <div>
          <Label className="text-xs" style={{ color: "#B0BBCF" }}>Status financeiro</Label>
          <Select value={pag.status_financeiro} onValueChange={(v) => patch({ status_financeiro: v })}>
            <SelectTrigger className="mt-1" style={field}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent style={{ backgroundColor: "#1A2030", borderColor: "#252D3E" }}>
              <SelectItem value="auto">Automático — {STATUS_FIN_LABELS[resumo.statusAuto]}</SelectItem>
              {Object.entries(STATUS_FIN_LABELS).map(([k, label]) => (
                <SelectItem key={k} value={k}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs" style={{ color: "#B0BBCF" }}>1º vencimento</Label>
          <Input
            type="date"
            value={pag.data_vencimento}
            onChange={(e) => patch({ data_vencimento: e.target.value })}
            className="mt-1"
            style={field}
          />
        </div>
      </div>

      {resumo.cartao && (
        <div className="grid grid-cols-2 gap-3 items-end rounded-lg border p-3" style={{ backgroundColor: "#1A2030", borderColor: "#252D3E" }}>
          <div>
            <Label className="text-xs" style={{ color: "#B0BBCF" }}>Juros da maquininha (%)</Label>
            <Input
              type="number"
              step="0.01"
              value={pag.taxa_juros_pct}
              onChange={(e) => patch({ taxa_juros_pct: e.target.value })}
              className="mt-1"
              style={{ backgroundColor: "#171D29", borderColor: "#252D3E", color: "#E8EDF5" }}
            />
          </div>
          <div className="flex items-center gap-2 pb-2">
            <Switch checked={pag.absorver_juros} onCheckedChange={(v) => patch({ absorver_juros: v })} />
            <span className="text-xs" style={{ color: "#B0BBCF" }}>
              {pag.absorver_juros ? "Clínica absorve os juros" : "Juros repassados à paciente"}
            </span>
          </div>
          <p className="text-xs col-span-2" style={{ color: "#8A95AA" }}>
            Juros: <span style={{ color: "#EF4444" }}>{fmtBRL(resumo.juros)}</span> · Líquido:{" "}
            <span style={{ color: "#C5A059" }}>{fmtBRL(resumo.liquido)}</span>
          </p>
        </div>
      )}

      <p className="text-xs" style={{ color: "#8A95AA" }}>
        {resumo.saldo > 0
          ? `Saldo a receber: ${fmtBRL(resumo.saldo)}${resumo.parcelas > 1 ? ` em ${resumo.parcelas}x de ${fmtBRL(resumo.valorParcela)}` : ""}`
          : "Sem saldo a receber — pagamento integral."}
      </p>

      <div>
        <Label className="text-xs" style={{ color: "#B0BBCF" }}>Observações do pagamento</Label>
        <Textarea
          rows={2}
          value={pag.observacoes}
          onChange={(e) => patch({ observacoes: e.target.value })}
          placeholder="Ex: paciente conhecida, pagamento combinado direto — restante em dinheiro."
          className="mt-1"
          style={field}
        />
      </div>
    </div>
  );
}