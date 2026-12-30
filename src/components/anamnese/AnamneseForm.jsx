import React, { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { SecaoHistoricoClinico, SecaoAvaliacaoEstetica } from "./AnamneseSecoes";
import MapaFacialPanel from "./MapaFacialPanel";
import ProtocoloAnamnese from "./ProtocoloAnamnese";
import ClinicalScribe from "./ClinicalScribe";
import ConsumoMateriaisModal from "@/components/estoque/ConsumoMateriaisModal";

const labelStyle = { fontSize: 11, color: "#8A8A8A", textTransform: "uppercase", letterSpacing: "0.07em" };
const STATUS_LABEL = {
  rascunho: "Rascunho", em_avaliacao: "Em avaliação", finalizada: "Finalizada", retificada: "Retificada",
};

const estadoSalvamento = {
  idle: { texto: "", cor: "#555555" },
  unsaved: { texto: "Alterações não salvas", cor: "#F59E0B" },
  saving: { texto: "Salvando...", cor: "#38BDF8" },
  saved: { texto: "Salvo", cor: "#4ADE80" },
  error: { texto: "Erro ao salvar", cor: "#EF4444" },
};

export default function AnamneseForm({ patient, anamnese, currentUser, onClose, onSaved, initialCatalog = null }) {
  const queryClient = useQueryClient();
  const {data: profissionais=[]} = useQuery({queryKey:["professionals"],queryFn:()=>base44.entities.Professional.list()});
  const [form, setForm] = useState(() => anamnese || {
    patient_id: patient?.id,
    patient_name: patient?.full_name || "",
    data_avaliacao: format(new Date(), "yyyy-MM-dd"),
    profissional_nome: currentUser?.full_name || "",
    profissional_id: currentUser?.id || "",
    status: "rascunho",
    versao: 1,
    historico_clinico: {},
    avaliacao_estetica: initialCatalog ? {[initialCatalog.type === "procedure" ? "procedimento_catalogo" : "protocolo_catalogo"]:initialCatalog.name} : {},
    mapa_facial: { objetos: [], rosto_referencia: "feminino_frontal_navy" },
    procedimento_realizado: {},
    historico_versoes: [],
  });
  const [saveState, setSaveState] = useState("idle");
  const [queroFinalizar, setQueroFinalizar] = useState(false);
  const [consumoAberto, setConsumoAberto] = useState(false);
  const [consumoConfirmado, setConsumoConfirmado] = useState(Boolean(anamnese?.procedimento_realizado?.consumo_confirmado));
  const dirty = useRef(false);
  const idRef = useRef(anamnese?.id || null);

  const somenteLeitura = form.status === "finalizada";

  // A URL assinada expira — é regenerada a cada abertura, nunca gravada no registro
  useEffect(() => {
    const uri = form.mapa_facial?.imagem_file_uri;
    if (!uri) return;
    base44.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 3600 })
      .then(({ signed_url }) => setForm((f) => ({ ...f, mapa_facial: { ...f.mapa_facial, imagem_url: signed_url } })))
      .catch(() => {});
  }, []);

  // Evita gravações simultâneas: uma resposta antiga nunca sobrescreve alterações recentes
  const salvando = useRef(false);
  const aguardando = useRef(false);
  const pendentes = useRef([]);

  const persist = async (extra = {}) => {
    if (salvando.current) {
      aguardando.current = true;
      if (extra && Object.keys(extra).length) pendentes.current.push(extra);
      return null;
    }
    salvando.current = true;
    const { imagem_url, ...mapaParaSalvar } = form.mapa_facial || {};
    const payload = { ...form, ...extra, mapa_facial: mapaParaSalvar };
    setSaveState("saving");
    try {
      let salvo;
      if (!idRef.current) {
        salvo = await base44.entities.Anamnese.create(payload);
        idRef.current = salvo.id;
        setForm((f) => ({ ...f, id: salvo.id }));
      } else {
        salvo = await base44.entities.Anamnese.update(idRef.current, payload);
      }
      dirty.current = false;
      setSaveState("saved");
      queryClient.invalidateQueries({ queryKey: ["anamneses"] });
      onSaved?.(salvo);
      return salvo;
    } catch (e) {
      setSaveState("error");
      return null;
    } finally {
      salvando.current = false;
      if (aguardando.current) {
        aguardando.current = false;
        const proximo = pendentes.current.shift() || {};
        setTimeout(() => {
          if (dirty.current || Object.keys(proximo).length) persist(proximo);
        }, 400);
      }
    }
  };

  const update = (patch) => {
    setForm((p) => ({ ...p, ...patch }));
    dirty.current = true;
    setSaveState("unsaved");
  };

  useEffect(() => {
    if (somenteLeitura || !dirty.current || !idRef.current) return;
    const t = setTimeout(() => { persist(); }, 1200);
    return () => clearTimeout(t);
  }, [form]);

  const finalizar = async (consumoAcabouDeConfirmar = false) => {
    if (!form.profissional_id || !profissionais.some(p=>p.id===form.profissional_id)) { window.alert("Selecione um profissional cadastrado antes de finalizar."); return; }
    if (!consumoAcabouDeConfirmar && !consumoConfirmado && (form.mapa_facial?.objetos || []).some(o => o.etapa==="realizado" && o.insumo_id && Number(o.quantidade)>0)) {
      if (!idRef.current || saveState==="saving" || saveState==="unsaved") { window.alert("Salve as alterações antes de confirmar o consumo."); return; }
      setQueroFinalizar(true); setConsumoAberto(true); return;
    }
    const versao = (form.versao || 1) + 1;
    const historico = [...(form.historico_versoes || []), {
      versao, data: new Date().toISOString(), usuario: currentUser?.full_name || "", acao: "finalizacao",
    }];
    const salvo = await persist({ status: "finalizada", data_finalizacao: new Date().toISOString(), versao, historico_versoes: historico });
    if (salvo) setForm((f) => ({ ...f, status: "finalizada", versao, historico_versoes: historico }));
  };

  const retificar = async () => {
    const versao = (form.versao || 1) + 1;
    const historico = [...(form.historico_versoes || []), {
      versao, data: new Date().toISOString(), usuario: currentUser?.full_name || "", acao: "retificacao",
    }];
    const salvo = await persist({ status: "retificada", versao, historico_versoes: historico });
    if (salvo) {
      setForm((f) => ({ ...f, status: "retificada", versao, historico_versoes: historico }));
      dirty.current = true;
    }
  };

  const est = estadoSalvamento[saveState];

  return (
    <div className="space-y-4 w-full min-w-0 healthivo-anamnese">
      {/* Cabeçalho / identificação */}
      <div style={{ backgroundColor: "#121212", border: "1px solid #2B2B2B", borderRadius: 8, padding: 14 }} className="min-w-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 min-w-0">
          <div>
            <Label style={labelStyle}>Paciente</Label>
            <p style={{ fontSize: 13, color: "#FFFFFF", marginTop: 4 }}>{form.patient_name}</p>
          </div>
          <div>
            <Label style={labelStyle}>Nascimento</Label>
            <p style={{ fontSize: 13, color: "#B0B0B0", marginTop: 4 }}>
              {patient?.birth_date ? format(new Date(`${patient.birth_date}T12:00:00`), "dd/MM/yyyy") : "—"}
            </p>
          </div>
          <div>
            <Label style={labelStyle}>Data da avaliação</Label>
            <Input
              type="date"
              value={form.data_avaliacao || ""}
              disabled={somenteLeitura}
              onChange={(e) => update({ data_avaliacao: e.target.value })}
              className="bg-[#0A0A0A] border-[#2B2B2B] text-white mt-1"
              style={{ height: 32, fontSize: 12 }}
            />
          </div>
          <div>
            <Label style={labelStyle}>Profissional</Label>
            <select aria-label="Profissional responsável" value={form.profissional_id || ""} disabled={somenteLeitura} onChange={e=>{const prof=profissionais.find(p=>p.id===e.target.value);update({profissional_id:e.target.value,profissional_nome:prof?.name||""})}} className="w-full mt-1 rounded-xl border border-[#98A9C4]/40 bg-[#1E263B] text-[#DCE3EF] px-3" style={{minHeight:44,fontSize:13}}>
              <option value="">Selecione um profissional cadastrado</option>
              {profissionais.map(p=><option key={p.id} value={p.id}>{p.name}{p.specialty?` — ${p.specialty}`:""}</option>)}
            </select>
          </div>
        </div>
        <div className="flex items-center justify-between mt-3 flex-wrap gap-2">
          <span style={{ fontSize: 11, color: "#666666" }}>
            Situação: <strong style={{ color: "#C8A96A" }}>{STATUS_LABEL[form.status] || form.status}</strong> · versão {form.versao || 1}
          </span>
          <span style={{ fontSize: 11, color: est.cor }}>{est.texto}</span>
        </div>
      </div>

      <ClinicalScribe value={form.resumo_atendimento || ""} readOnly={somenteLeitura} onChange={resumo=>update({resumo_atendimento:resumo})}/>

      <SecaoHistoricoClinico
        historico={form.historico_clinico || {}}
        setHistorico={(h) => update({ historico_clinico: h })}
        readOnly={somenteLeitura}
      />

      <SecaoAvaliacaoEstetica
        estetica={form.avaliacao_estetica || {}}
        setEstetica={(e) => update({ avaliacao_estetica: e })}
        readOnly={somenteLeitura}
      />

      <ProtocoloAnamnese value={form.avaliacao_estetica || {}} onChange={avaliacao_estetica=>update({avaliacao_estetica})} readOnly={somenteLeitura}/>
      <MapaFacialPanel
        valor={form.mapa_facial || { objetos: [] }}
        onChange={(mapa) => update({ mapa_facial: mapa })}
        readOnly={somenteLeitura}
      />

      {/* Procedimento realizado */}
      <div style={{ backgroundColor: "#121212", border: "1px solid #2B2B2B", borderRadius: 8, padding: 14 }} className="space-y-3">
        <p style={{ fontSize: 12, fontWeight: 600, color: "#C8A96A", letterSpacing: "0.06em", textTransform: "uppercase" }}>
          Procedimento realizado
        </p>
        <p style={{ fontSize: 10, color: "#555555" }}>
          Preencha somente o que foi efetivamente executado — o planejamento não é copiado automaticamente.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 min-w-0">
          {[
            ["data", "Data", "date"],
            ["profissional", "Profissional", "text"],
            ["produto", "Produto utilizado", "text"],
            ["fabricante", "Fabricante", "text"],
            ["lote", "Lote", "text"],
            ["validade", "Validade", "text"],
            ["quantidade", "Quantidade utilizada", "text"],
          ].map(([campo, label, tipo]) => (
            <div key={campo}>
              <Label style={labelStyle}>{label}</Label>
              <Input
                type={tipo}
                value={form.procedimento_realizado?.[campo] || ""}
                disabled={somenteLeitura}
                onChange={(e) => update({ procedimento_realizado: { ...(form.procedimento_realizado || {}), [campo]: e.target.value } })}
                className="bg-[#0A0A0A] border-[#2B2B2B] text-white mt-1"
                style={{ height: 32, fontSize: 12 }}
              />
            </div>
          ))}
        </div>
        <div>
          <Label style={labelStyle}>Procedimentos executados / intercorrências</Label>
          <Textarea
            rows={2}
            value={form.procedimento_realizado?.procedimentos || ""}
            readOnly={somenteLeitura}
            onChange={(e) => update({ procedimento_realizado: { ...(form.procedimento_realizado || {}), procedimentos: e.target.value } })}
            className="bg-[#0A0A0A] border-[#2B2B2B] text-white mt-1"
            style={{ fontSize: 13 }}
          />
        </div>
        <div>
          <Label style={labelStyle}>Observações</Label>
          <Textarea
            rows={2}
            value={form.procedimento_realizado?.observacoes || ""}
            readOnly={somenteLeitura}
            onChange={(e) => update({ procedimento_realizado: { ...(form.procedimento_realizado || {}), observacoes: e.target.value } })}
            className="bg-[#0A0A0A] border-[#2B2B2B] text-white mt-1"
            style={{ fontSize: 13 }}
          />
        </div>
      </div>

      <div className="svPlate rounded-2xl border border-[#98A9C4]/40 p-4 space-y-2">
        <p className="text-sm font-semibold text-[#DCE3EF]">Consumo real de materiais e estoque</p>
        <p className="text-xs text-[#98A9C4]">As quantidades desenhadas no mapa são apenas planejamento. Ao confirmar os produtos e lotes efetivamente utilizados, o sistema desconta automaticamente o estoque em mL, U ou na unidade configurada, e registra a movimentação.</p>
        {consumoConfirmado ? <p role="status" className="text-sm text-[#B8FF36]">Consumo confirmado e registrado. Para correções, utilize o fluxo de estorno de materiais.</p> : <Button type="button" variant="outline" disabled={!idRef.current || !form.profissional_id || !profissionais.some(p=>p.id===form.profissional_id) || saveState === "saving" || saveState === "unsaved" || saveState === "error"} onClick={()=>setConsumoAberto(true)} className="rounded-full border-[#98A9C4] text-[#DCE3EF]">Confirmar produtos utilizados e dar baixa no estoque</Button>}
        {!idRef.current && <p className="text-xs text-[#98A9C4]">Salve a anamnese antes de registrar o consumo.</p>}
      </div>
      {consumoAberto && <ConsumoMateriaisModal patient={patient} treatment={{id:`anamnese-${idRef.current}`,protocolo_nome:form.procedimento_realizado?.procedimentos || "Anamnese HOF"}} initialRows={(form.mapa_facial?.objetos || []).filter(o=>o.insumo_id && Number(o.quantidade)>0 && o.etapa==="realizado").map(o=>({supply_id:o.insumo_id,quantity:String(o.quantidade)}))} onClose={()=>{setConsumoAberto(false);setQueroFinalizar(false)}} onSaved={async()=>{const patch={...form.procedimento_realizado,consumo_confirmado:true,data_confirmacao_consumo:new Date().toISOString()};setConsumoConfirmado(true);setConsumoAberto(false);setForm(f=>({...f,procedimento_realizado:patch}));try{await base44.entities.Anamnese.update(idRef.current,{patient_id:form.patient_id,procedimento_realizado:patch});queryClient.invalidateQueries({queryKey:["anamneses"]});queryClient.invalidateQueries({queryKey:["supplies"]});if(queroFinalizar){const versao=(form.versao||1)+1;const historico=[...(form.historico_versoes||[]),{versao,data:new Date().toISOString(),usuario:currentUser?.full_name||"",acao:"finalizacao"}];const salvo=await persist({procedimento_realizado:patch,status:"finalizada",data_finalizacao:new Date().toISOString(),versao,historico_versoes:historico});if(salvo)setForm(f=>({...f,status:"finalizada",versao,historico_versoes:historico}));}}catch(e){window.alert("Estoque atualizado, mas a indicação na anamnese não foi salva. Reabra o registro para conferir.")}finally{setQueroFinalizar(false)}}} />}
      <div className="flex items-center justify-end gap-2 flex-wrap">
        <Button variant="ghost" onClick={onClose} className="text-gray-400">Fechar</Button>
        {!somenteLeitura && (
          <>
            <Button variant="outline" onClick={() => persist()} className="border-[#2B2B2B] text-[#B0B0B0]">
              Salvar rascunho
            </Button>
            <Button onClick={()=>finalizar()} className="bg-[#C8A96A] hover:bg-[#D4BC88] text-black">
              Finalizar avaliação
            </Button>
          </>
        )}
        {somenteLeitura && (
          <Button onClick={retificar} className="bg-[#C8A96A] hover:bg-[#D4BC88] text-black">
            Retificar (nova versão)
          </Button>
        )}
      </div>
    </div>
  );
}