import React from "react";
import { useQuery } from "@tanstack/react-query";
import { usePermissions } from "@/lib/PermissionsContext";
import { base44 } from "@/api/base44Client";
export default function FirstConsultationInbox(){
 const {perfil}=usePermissions();
 const enabled=["super_admin","gestor","recepcao"].includes(perfil);
 const q=useQuery({queryKey:["first-consultations"],enabled,retry:false,queryFn:async()=>(await base44.functions.invoke("primeiraConsulta",{action:"list"})).data.items});
 if(!enabled||q.isError||!q.data?.length)return null;
 return <details className="svPlate mb-4"><summary className="cursor-pointer font-semibold">Solicitações de primeira consulta ({q.data.length})</summary>
 <div className="grid gap-3 mt-3">{q.data.map(x=><div key={x.id} className="border border-[#536684] p-3 rounded-xl grid gap-1"><strong>{x.name}</strong><span className="text-sm">{x.modality} · Preferência: {x.preferred_date}</span><span className="text-sm">{x.email} · {x.phone}</span><button type="button" className="text-sm underline text-left" onClick={async()=>{try{await base44.functions.invoke("primeiraConsulta",{action:"contacted",id:x.id});q.refetch()}catch{window.alert("Não foi possível atualizar.")}}}>Marcar como contatada</button></div>)}</div>
 </details>
}
