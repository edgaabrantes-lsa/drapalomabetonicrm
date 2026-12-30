import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePermissions } from "@/lib/PermissionsContext";
import CatalogActions from "@/components/catalogo/CatalogActions";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Syringe, Sparkles, Search, Plus, Check, Download } from "lucide-react";

const fmtBRL = (v) => (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const CATEGORIAS_PROC = [
  { value: "facial", label: "Facial" },
  { value: "corporal", label: "Corporal" },
  { value: "capilar", label: "Capilar" },
  { value: "injetaveis", label: "Injetáveis" },
  { value: "laser", label: "Laser" },
  { value: "outros", label: "Outros" },
  { value: "preenchimento", label: "Preenchimento" },
  { value: "toxina", label: "Toxina (UltraTox)" },
  { value: "fios", label: "Fios" },
  { value: "bioestimulador", label: "Bioestimulador" },
  { value: "microagulhamento", label: "Microagulhamento" },
  { value: "enzimas", label: "Enzimas" },
];

// ─── Aba Procedimentos ──────────────────────────────────────────────────────
function ProcedimentosTab() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user, hasMenu, hasAction } = usePermissions();
  const canManage = user?.role === "admin";
  const canStart = hasMenu("AnamnesePacientes") && hasAction("ver_anamnese") && hasAction("criar");
  const [actionError, setActionError] = useState("");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: procedimentos, isLoading, isError, refetch } = useQuery({
    queryKey: ["procedures-oficial"],
    queryFn: () => base44.entities.Procedure.list("name", 1000),
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, data }) =>
      id
        ? base44.entities.Procedure.update(id, data)
        : base44.entities.Procedure.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey:["procedures-oficial"]});
      queryClient.invalidateQueries({queryKey:["procedures"]});
      setDialogOpen(false);
      setEditing(null);
    },
    onError:()=>setActionError("Não foi possível salvar. Confira os dados e tente novamente."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Procedure.update(id, {status:"inactive"}),
    onSuccess: () => { queryClient.invalidateQueries({queryKey:["procedures-oficial"]}); queryClient.invalidateQueries({queryKey:["procedures"]}); },
    onError: () => setActionError("Não foi possível excluir o procedimento. Tente novamente."),
  });

  const procedureRows = Array.isArray(procedimentos) ? procedimentos : (procedimentos?.items || []);
  const filtered = procedureRows
    .filter((p) => p.status !== "inactive")
    .filter((p) => {
      const matchSearch = p.name?.toLowerCase().includes(search.toLowerCase()) ||
        (p.linha || "").toLowerCase().includes(search.toLowerCase());
      const matchCat = catFilter === "all" || p.category === catFilter;
      return matchSearch && matchCat;
    })
    .sort((a, b) => (a.linha || "").localeCompare(b.linha || "") || a.name.localeCompare(b.name));

  

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1 min-w-0">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: "#555" }} />
            <Input
              placeholder="Buscar procedimento..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={catFilter} onValueChange={setCatFilter}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {CATEGORIAS_PROC.map((c) => (
                <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          disabled={!canManage}
          className="gap-2"
          style={{ backgroundColor: "#B8FF36", color: "#111522" }}
          onClick={() => { setEditing(null); setDialogOpen(true); }}
        >
          <Plus className="w-4 h-4" /> Novo Procedimento
        </Button>
      </div>

      {actionError && <p role="alert" className="text-sm text-red-400">{actionError}</p>}
      {isLoading ? (
        <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>Carregando procedimentos...</p>
      ) : isError ? (
        <p role="alert" className="text-sm">Não foi possível carregar o catálogo. <button onClick={()=>refetch()} className="underline">Tentar novamente</button></p>
      ) : filtered.length === 0 ? (
        <p className="text-sm" style={{color:"var(--color-text-muted)"}}>Nenhum procedimento encontrado.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((proc) => {
            const cat = CATEGORIAS_PROC.find((c) => c.value === proc.category);
            return (
              <div
                key={proc.id}
                className="healthivo-catalog-card rounded-lg border p-5 transition-all hover:border-[#3A3A3A]"
                style={{ backgroundColor: "#1A1A1A", borderColor: "#2B2B2B" }}
              >
                <div className="healthivo-catalog-head flex items-start justify-between gap-2 mb-3">
                  <div className="flex flex-wrap gap-1.5">
                    {proc.linha && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "#C8A96A" }}>
                        {proc.linha}
                      </span>
                    )}
                  </div>
                  <CatalogActions
                    onStart={canStart ? () => navigate("/AnamnesePacientes?catalog_type=procedure&catalog_id="+encodeURIComponent(proc.id)) : undefined}
                    onEdit={canManage ? () => { setEditing(proc); setDialogOpen(true); } : undefined}
                    onDelete={canManage ? () => { if(window.confirm("Excluir "+proc.name+" do catálogo? O histórico dos pacientes será preservado.")){setActionError("");deleteMutation.mutate(proc.id);} } : undefined}
                    disabled={deleteMutation.isPending}
                  />
                </div>
                <h3 className="text-base font-semibold mb-1" style={{ color: "#FFFFFF" }}>{proc.name}</h3>
                {proc.description && (
                  <p className="text-sm mb-3" style={{ color: "#B0B0B0" }}>{proc.description}</p>
                )}
                <div className="flex items-center justify-between mt-3">
                  <Badge variant="outline" className="text-xs" style={{ borderColor: "#2B2B2B", color: "#888" }}>
                    {cat?.label || proc.category}
                  </Badge>
                  <div className="text-right">
                    <span className="text-lg font-semibold" style={{ color: "#C8A96A" }}>
                      {fmtBRL(proc.price)}
                    </span>
                    {proc.valor_por_ml && (
                      <span className="text-xs ml-1" style={{ color: "#666" }}>/ml</span>
                    )}
                  </div>
                </div>
                {proc.inclui?.length > 0 && (
                  <div className="mt-3 pt-3 border-t flex flex-wrap gap-1" style={{ borderColor: "#2B2B2B" }}>
                    {proc.inclui.map((r, i) => (
                      <Badge key={i} variant="outline" className="text-[10px]" style={{ borderColor: "#2B2B2B", color: "#B0B0B0" }}>
                        {r}
                      </Badge>
                    ))}
                  </div>
                )}
                {proc.pdf_url && (
                  <a
                    href={proc.pdf_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="mt-3 flex items-center justify-center gap-2 w-full py-2 rounded-md text-xs font-semibold transition-colors"
                    style={{ backgroundColor: "rgba(200,169,106,0.1)", border: "1px solid rgba(200,169,106,0.3)", color: "#C8A96A" }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar PDF
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto w-[calc(100vw-24px)]">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Procedimento" : "Novo Procedimento"}</DialogTitle>
          </DialogHeader>
          <ProcedimentoForm
            key={editing?.id || "novo-procedimento"}
            procedimento={editing}
            onSubmit={(data) =>
              saveMutation.mutate({ id: editing?.id, data })
            }
            onCancel={() => { setDialogOpen(false); setEditing(null); }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProcedimentoForm({ procedimento, onSubmit, onCancel }) {
  const [form, setForm] = useState(
    procedimento || {
      name: "",
      linha: "",
      category: "preenchimento",
      description: "",
      price: 0,
      valor_por_ml: false,
      inclui: [],
      duration_minutes: 60,
      status: "active",
    }
  );
  const [incluiText, setIncluiText] = useState((procedimento?.inclui || []).join(", "));

  const submit = (e) => {
    e.preventDefault();
    onSubmit({
      ...form,
      price: Number(form.price) || 0,
      duration_minutes: Number(form.duration_minutes) || 60,
      inclui: incluiText.split(",").map((s) => s.trim()).filter(Boolean),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <Label>Nome</Label>
        <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1" required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Linha</Label>
          <Input value={form.linha || ""} onChange={(e) => setForm({ ...form, linha: e.target.value })} className="mt-1" placeholder="Ex: UltraTox" />
        </div>
        <div>
          <Label>Categoria</Label>
          <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              {CATEGORIAS_PROC.map((c) => (
                <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div>
        <Label>Descrição</Label>
        <Textarea value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1" rows={2} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Valor (R$)</Label>
          <Input type="number" value={form.price || ""} onChange={(e) => setForm({ ...form, price: e.target.value })} className="mt-1" required />
        </div>
        <div>
          <Label>Duração (min)</Label>
          <Input type="number" value={form.duration_minutes || ""} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })} className="mt-1" />
        </div>
      </div>
      <div>
        <Label>Inclui (separe por vírgula)</Label>
        <Input value={incluiText} onChange={(e) => setIncluiText(e.target.value)} className="mt-1" placeholder="Ex: Glabela, Frontal" />
      </div>
      <label className="flex items-center gap-2 text-sm" style={{ color: "#B0B0B0" }}>
        <input type="checkbox" checked={!!form.valor_por_ml} onChange={(e) => setForm({ ...form, valor_por_ml: e.target.checked })} />
        Cobrado por ml
      </label>
      <div>
        <Label>URL do PDF de proposta</Label>
        <Input value={form.pdf_url || ""} onChange={(e) => setForm({ ...form, pdf_url: e.target.value })} className="mt-1" placeholder="https://...pdf" />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" style={{ backgroundColor: "#C8A96A", color: "#0A0A0A" }}>Salvar</Button>
      </div>
    </form>
  );
}

// ─── Aba Protocolos ──────────────────────────────────────────────────────────
function ProtocolosTab() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user, hasMenu, hasAction } = usePermissions();
  const canManage = user?.role === "admin";
  const canStart = hasMenu("AnamnesePacientes") && hasAction("ver_anamnese") && hasAction("criar");
  const [actionError, setActionError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: protocolos, isLoading, isError, refetch } = useQuery({
    queryKey: ["protocolos-premium-oficial"],
    queryFn: () => base44.entities.ProtocoloPremium.list("nome", 1000),
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, data }) =>
      id
        ? base44.entities.ProtocoloPremium.update(id, data)
        : base44.entities.ProtocoloPremium.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey:["protocolos-premium-oficial"]});
      queryClient.invalidateQueries({queryKey:["protocolos-premium"]});
      setDialogOpen(false);
      setEditing(null);
    },
    onError:()=>setActionError("Não foi possível salvar. Confira os dados e tente novamente."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.ProtocoloPremium.update(id, {status:"inativo"}),
    onSuccess: () => { queryClient.invalidateQueries({queryKey:["protocolos-premium-oficial"]}); queryClient.invalidateQueries({queryKey:["protocolos-premium"]}); },
    onError: () => setActionError("Não foi possível excluir o protocolo. Tente novamente."),
  });

  const protocolRows = Array.isArray(protocolos) ? protocolos : (protocolos?.items || []);
  const list = protocolRows
    .filter((p) => p.status !== "inativo")
    .sort((a, b) => (a.nome || "").localeCompare(b.nome || ""));

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button
          disabled={!canManage}
          className="gap-2"
          style={{ backgroundColor: "#B8FF36", color: "#111522" }}
          onClick={() => { setEditing(null); setDialogOpen(true); }}
        >
          <Plus className="w-4 h-4" /> Novo Protocolo
        </Button>
      </div>

      {actionError && <p role="alert" className="text-sm text-red-400">{actionError}</p>}
      {isLoading ? (
        <p className="text-sm" style={{ color:"var(--color-text-muted)" }}>Carregando protocolos...</p>
      ) : isError ? (
        <p role="alert" className="text-sm">Não foi possível carregar o catálogo. <button onClick={()=>refetch()} className="underline">Tentar novamente</button></p>
      ) : list.length === 0 ? (
        <p className="text-sm" style={{color:"var(--color-text-muted)"}}>Nenhum protocolo encontrado.</p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {list.map((proto) => {
            const economia =
              proto.valor_procedimentos && proto.valor_min && !proto.valor_a_partir
                ? proto.valor_procedimentos - proto.valor_min
                : 0;
            return (
              <div
                key={proto.id}
                className="healthivo-catalog-card rounded-xl border p-6 transition-all hover:border-[#3A3A3A] relative"
                style={{
                  backgroundColor: proto.destaque ? "#1C1813" : "#1A1A1A",
                  borderColor: proto.destaque ? "rgba(200,169,106,0.35)" : "#2B2B2B",
                }}
              >
                <div className="healthivo-catalog-head flex items-start justify-between flex-wrap gap-3 mb-3">
                  <div>
                    {proto.destaque && <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider mb-1" style={{color:"#B8FF36"}}><Sparkles className="w-3 h-3"/> Premium</div>}
                    <h3 className="text-lg font-semibold" style={{color:"var(--color-text-primary)"}}>{proto.nome}</h3>
                  </div>
                  <CatalogActions
                    onStart={canStart ? () => navigate("/AnamnesePacientes?catalog_type=premium&catalog_id="+encodeURIComponent(proto.id)) : undefined}
                    onEdit={canManage ? () => {setEditing(proto);setDialogOpen(true);} : undefined}
                    onDelete={canManage ? () => {if(window.confirm("Excluir "+proto.nome+" do catálogo? O histórico dos pacientes será preservado.")){setActionError("");deleteMutation.mutate(proto.id);}} : undefined}
                    disabled={deleteMutation.isPending}
                  />
                </div>
                <p className="text-sm mt-1 mb-4" style={{ color: "#B0B0B0" }}>{proto.objetivo}</p>

                {proto.inclui?.length > 0 && (
                  <div className="mb-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: "#666" }}>Inclui</p>
                    <div className="flex flex-wrap gap-1.5">
                      {proto.inclui.map((it, i) => (
                        <Badge key={i} className="text-xs" style={{ backgroundColor: "rgba(200,169,106,0.08)", color: "#C8A96A", border: "1px solid rgba(200,169,106,0.2)" }}>
                          {it}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {proto.beneficios?.length > 0 && (
                  <div className="mb-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: "#666" }}>Benefícios</p>
                    <ul className="space-y-1">
                      {proto.beneficios.map((b, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm" style={{ color: "#B0B0B0" }}>
                          <Check className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" style={{ color: "#C8A96A" }} />
                          {b}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="pt-4 border-t flex items-end justify-between" style={{ borderColor: "#2B2B2B" }}>
                  <div>
                    {proto.sob_avaliacao && proto.valor_procedimentos ? (
                      <p className="text-xs" style={{ color: "#888" }}>
                        Valor aproximado: {fmtBRL(proto.valor_procedimentos)}
                      </p>
                    ) : (
                      <>
                        {proto.valor_procedimentos && !proto.valor_a_partir && (
                          <p className="text-xs line-through" style={{ color: "#555" }}>
                            Valor dos procedimentos: {fmtBRL(proto.valor_procedimentos)}
                          </p>
                        )}
                        {economia > 0 && (
                          <p className="text-xs mt-0.5" style={{ color: "#10B981" }}>
                            Economia de {fmtBRL(economia)}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                  <div className="text-right">
                    {proto.sob_avaliacao ? (
                      <span className="text-lg font-semibold" style={{ color: "#C8A96A" }}>Sob avaliação</span>
                    ) : (
                      <>
                        {proto.valor_a_partir && (
                          <span className="text-xs mr-1" style={{ color: "#666" }}>a partir de</span>
                        )}
                        <span className="text-2xl font-semibold" style={{ color: "#C8A96A" }}>
                          {fmtBRL(proto.valor_min)}
                        </span>
                        {proto.valor_por_ml && (
                          <span className="text-xs ml-1" style={{ color: "#666" }}>/ml</span>
                        )}
                      </>
                    )}
                  </div>
                </div>
                {proto.pdf_url && (
                  <a
                    href={proto.pdf_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="mt-4 flex items-center justify-center gap-2 w-full py-2 rounded-md text-xs font-semibold transition-colors"
                    style={{ backgroundColor: "rgba(200,169,106,0.1)", border: "1px solid rgba(200,169,106,0.3)", color: "#C8A96A" }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar PDF
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto w-[calc(100vw-24px)]">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Protocolo" : "Novo Protocolo"}</DialogTitle>
          </DialogHeader>
          <ProtocoloForm
            key={editing?.id || "novo-protocolo"}
            protocolo={editing}
            onSubmit={(data) => saveMutation.mutate({ id: editing?.id, data })}
            onCancel={() => { setDialogOpen(false); setEditing(null); }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProtocoloForm({ protocolo, onSubmit, onCancel }) {
  const [form, setForm] = useState(
    protocolo || {
      nome: "",
      categoria: "protocolo",
      objetivo: "",
      inclui: [],
      beneficios: [],
      valor_procedimentos: 0,
      valor_min: 0,
      valor_a_partir: false,
      valor_por_ml: false,
      sob_avaliacao: false,
      personalizado: false,
      destaque: false,
      nivel_complexidade: "medio",
      status: "ativo",
    }
  );
  const [incluiText, setIncluiText] = useState((protocolo?.inclui || []).join(", "));
  const [benefText, setBenefText] = useState((protocolo?.beneficios || []).join(", "));

  const submit = (e) => {
    e.preventDefault();
    onSubmit({
      ...form,
      valor_min: Number(form.valor_min) || 0,
      valor_procedimentos: Number(form.valor_procedimentos) || 0,
      inclui: incluiText.split(",").map((s) => s.trim()).filter(Boolean),
      beneficios: benefText.split(",").map((s) => s.trim()).filter(Boolean),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <Label>Nome do Protocolo</Label>
        <Input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} className="mt-1" required />
      </div>
      <div>
        <Label>Objetivo</Label>
        <Textarea value={form.objetivo || ""} onChange={(e) => setForm({ ...form, objetivo: e.target.value })} className="mt-1" rows={2} />
      </div>
      <div>
        <Label>Inclui (separe por vírgula)</Label>
        <Input value={incluiText} onChange={(e) => setIncluiText(e.target.value)} className="mt-1" placeholder="Ex: UltraTox Essential, Bioestimulador Facial" />
      </div>
      <div>
        <Label>Benefícios (separe por vírgula)</Label>
        <Input value={benefText} onChange={(e) => setBenefText(e.target.value)} className="mt-1" placeholder="Ex: Suavização das rugas, Estímulo de colágeno" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Valor dos procedimentos (R$)</Label>
          <Input type="number" value={form.valor_procedimentos || ""} onChange={(e) => setForm({ ...form, valor_procedimentos: e.target.value })} className="mt-1" />
        </div>
        <div>
          <Label>Valor do protocolo (R$)</Label>
          <Input type="number" value={form.valor_min || ""} onChange={(e) => setForm({ ...form, valor_min: e.target.value })} className="mt-1" required />
        </div>
      </div>
      <div className="flex flex-wrap gap-4 pt-1">
        <label className="flex items-center gap-2 text-sm" style={{ color: "#B0B0B0" }}>
          <input type="checkbox" checked={!!form.valor_a_partir} onChange={(e) => setForm({ ...form, valor_a_partir: e.target.checked })} />
          Valor "a partir de"
        </label>
        <label className="flex items-center gap-2 text-sm" style={{ color: "#B0B0B0" }}>
          <input type="checkbox" checked={!!form.valor_por_ml} onChange={(e) => setForm({ ...form, valor_por_ml: e.target.checked })} />
          Cobrado por ml
        </label>
        <label className="flex items-center gap-2 text-sm" style={{ color: "#B0B0B0" }}>
          <input type="checkbox" checked={!!form.sob_avaliacao} onChange={(e) => setForm({ ...form, sob_avaliacao: e.target.checked })} />
          Sob avaliação
        </label>
        <label className="flex items-center gap-2 text-sm" style={{ color: "#B0B0B0" }}>
          <input type="checkbox" checked={!!form.personalizado} onChange={(e) => setForm({ ...form, personalizado: e.target.checked })} />
          Personalizado
        </label>
        <label className="flex items-center gap-2 text-sm" style={{ color: "#B0B0B0" }}>
          <input type="checkbox" checked={!!form.destaque} onChange={(e) => setForm({ ...form, destaque: e.target.checked })} />
          Destaque
        </label>
      </div>
      <div>
        <Label>URL do PDF de proposta</Label>
        <Input value={form.pdf_url || ""} onChange={(e) => setForm({ ...form, pdf_url: e.target.value })} className="mt-1" placeholder="https://...pdf" />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" style={{ backgroundColor: "#C8A96A", color: "#0A0A0A" }}>Salvar</Button>
      </div>
    </form>
  );
}

// ─── Página principal ────────────────────────────────────────────────────────
export default function ProtocolosPremium() {
  const [tab, setTab] = useState("procedimentos");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold" style={{ color: "var(--color-text-primary)" }}>Protocolos e Procedimentos</h1>
        <p className="text-sm mt-1" style={{ color: "#666" }}>
          Catálogo da clínica — procedimentos avulsos e protocolos completos para orçamentos e planejamento.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b" style={{ borderColor: "#2B2B2B" }}>
        <button
          onClick={() => setTab("procedimentos")}
          className="flex items-center gap-2 px-5 py-3 text-sm font-medium transition-colors relative"
          style={{
            color: tab === "procedimentos" ? "#FFFFFF" : "#666",
          }}
        >
          <Syringe className="w-4 h-4" style={{ color: tab === "procedimentos" ? "#C8A96A" : "#666" }} />
          Procedimentos
          {tab === "procedimentos" && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5" style={{ backgroundColor: "#C8A96A" }} />
          )}
        </button>
        <button
          onClick={() => setTab("protocolos")}
          className="flex items-center gap-2 px-5 py-3 text-sm font-medium transition-colors relative"
          style={{
            color: tab === "protocolos" ? "#FFFFFF" : "#666",
          }}
        >
          <Syringe className="w-4 h-4" style={{ color: tab === "protocolos" ? "#C8A96A" : "#666" }} />
          Protocolos
          {tab === "protocolos" && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5" style={{ backgroundColor: "#C8A96A" }} />
          )}
        </button>
      </div>

      {tab === "procedimentos" ? <ProcedimentosTab /> : <ProtocolosTab />}
    </div>
  );
}