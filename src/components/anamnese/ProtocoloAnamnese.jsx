import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
export default function ProtocoloAnamnese({value,onChange,readOnly}) {
 const p=useQuery({queryKey:["procedures"],queryFn:()=>base44.entities.Procedure.list()});
 const q=useQuery({queryKey:["protocolos-premium"],queryFn:()=>base44.entities.ProtocoloPremium.list()});
 const procedures=(Array.isArray(p.data)?p.data:p.data?.items||[]).filter(x=>x.status!=="inactive").map(x=>x.name).filter(Boolean);
 const protocols=(Array.isArray(q.data)?q.data:q.data?.items||[]).filter(x=>x.status!=="inativo").map(x=>x.nome).filter(Boolean);
 const render=(label,key,options)=><label className="grid gap-2 text-sm text-[#DCE3EF]">{label}<select disabled={readOnly} value={value[key]||""} onChange={e=>onChange({...value,[key]:e.target.value})} className="min-h-11 rounded-xl px-3 bg-[#111522] border border-[#536684] text-[#DCE3EF]"><option value="">Selecione (opcional)</option>{[...new Set([value[key],...options].filter(Boolean))].map(name=><option key={name}>{name}</option>)}</select></label>;
 return <section className="svPlate grid gap-3"><h3 className="font-semibold text-[#DCE3EF]">Planejamento do atendimento</h3>
 {(p.isError||q.isError)&&<p role="alert" className="text-sm text-amber-300">Não foi possível carregar todo o catálogo. Preencha o planejamento manualmente.</p>}
 <div className="grid gap-3 sm:grid-cols-2">{render("Procedimento","procedimento_catalogo",["Preenchimento labial",...procedures])}{render("Protocolo da clínica","protocolo_catalogo",protocols)}</div>
 <label className="grid gap-2 text-sm text-[#DCE3EF]">Plano manual<textarea readOnly={readOnly} value={value.planejamento_procedimentos||""} onChange={e=>onChange({...value,planejamento_procedimentos:e.target.value})} rows={3} className="rounded-xl p-3 bg-[#111522] border border-[#536684] text-[#DCE3EF]" placeholder="Descreva a decisão do profissional. Registre os pontos e quantidades no mapa." /></label>
 </section>
}
