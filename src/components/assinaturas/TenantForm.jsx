import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import CurrencyInput from "@/components/ui/CurrencyInput";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";

const VAZIO = { name: "", legal_name: "", cnpj: "", owner_email: "", plan_code: "", plan_value: 0, observacoes: "" };

export default function TenantForm({ open, onOpenChange, tenant, onSalvo }) {
  const [form, setForm] = useState(VAZIO);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!open) return;
    setErro("");
    setForm(tenant ? { ...VAZIO, ...tenant, plan_value: Number(tenant.plan_value) || 0 } : VAZIO);
  }, [open, tenant]);

  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e?.target ? e.target.value : e }));

  async function salvar() {
    setSalvando(true);
    setErro("");
    try {
      const resp = await base44.functions.invoke("healthivoBilling", {
        action: "salvar_tenant",
        tenant_id: tenant?.id || undefined,
        ...form,
      });
      onSalvo?.(resp.data);
      onOpenChange(false);
    } catch (e) {
      setErro(e?.response?.data?.error || "Não foi possível salvar a clínica.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{tenant ? "Editar clínica assinante" : "Nova clínica assinante"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label>Nome da clínica *</Label>
            <Input value={form.name} onChange={set("name")} placeholder="Clínica Exemplo" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Razão social</Label>
              <Input value={form.legal_name} onChange={set("legal_name")} />
            </div>
            <div>
              <Label>CNPJ / CPF</Label>
              <Input value={form.cnpj} onChange={set("cnpj")} placeholder="Somente números" />
            </div>
          </div>
          <div>
            <Label>E-mail do responsável *</Label>
            <Input value={form.owner_email} onChange={set("owner_email")} placeholder="responsavel@clinica.com" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Plano</Label>
              <Input value={form.plan_code} onChange={set("plan_code")} placeholder="Healthivo Pro" />
            </div>
            <div>
              <Label>Valor mensal</Label>
              <CurrencyInput value={form.plan_value} onChange={(v) => setForm((f) => ({ ...f, plan_value: v }))} />
            </div>
          </div>
          <div>
            <Label>Observações</Label>
            <Input value={form.observacoes} onChange={set("observacoes")} />
          </div>
          {erro && <p className="text-sm" style={{ color: "#DC2626" }}>{erro}</p>}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando}>
            {salvando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}