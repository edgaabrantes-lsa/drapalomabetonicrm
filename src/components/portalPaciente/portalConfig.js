import { base44 } from "@/api/base44Client";

// ── Identidade visual exclusiva · área do paciente ──
// Paleta premium: bege/off-white + vinho/bordô + marsala
export const T = {
  bg: "#DCE3EF",          // fundo principal — off-white sofisticado
  surface: "#DCE3EF",     // seções / inputs — bege suave
  card: "#DCE3EF",        // cards limpos
  cardAlt: "#DCE3EF",     // bege card alternativo
  border: "#98A9C4",      // borda sutil bege
  borderStrong: "#98A9C4",
  text: "#1E263B",        // texto principal — grafite
  muted: "#303D59",       // texto secundário — cinza elegante
  dim: "#303D59",         // cinza beje discreto
  wine: "#1E263B",        // vinho/bordô — cor principal
  marsala: "#1E263B",    // marsala escuro — secundária
  wineSoft: "rgba(48,61,89,0.10)",
  offWhite: "#DCE3EF",
  whiteSoft: "#DCE3EF",
  // aliases de compatibilidade (mantêm referências antigas funcionando)
  gold: "#1E263B",
  goldSoft: "rgba(48,61,89,0.10)",
};

export const DEFAULT_WHATSAPP = "";
export const WHATSAPP_URL = "";
// ── Helper de chamadas ao backend do portal ──
export async function portalApi(action, payload = {}) {
  try {
    const res = await base44.functions.invoke("portalPaciente", { action, ...payload });
    return res.data;
  } catch (err) {
    const msg = err?.response?.data?.error || err?.message || "Erro de comunicação com o portal.";
    throw new Error(msg);
  }
}

export function whatsappLink(number,message) {
 const raw=String(number||"").replace(/\D/g,"");
 const n=raw.length===10||raw.length===11?"55"+raw:raw;
 return n.length>=12&&n.length<=15?"https://wa.me/"+n+"?text="+encodeURIComponent(message||"Olá, gostaria de falar com a clínica."):"";
}
export async function openWhatsapp(token,origem) {
 try {
   const res=await portalApi("validate",{token});
   const link=whatsappLink(res.clinic?.whatsapp,"Olá, gostaria de falar com a equipe da clínica.");
   if(!link){window.alert("A clínica ainda não cadastrou um WhatsApp de atendimento.");return;}
   window.open(link,"_blank","noopener,noreferrer");
   await portalApi("whatsapp_click",{token,origem});
 } catch {window.alert("Não foi possível localizar o contato da clínica.");}
}
// ── Mensagens contextuais (mantidas por compatibilidade) ──
export const WHATSAPP_MESSAGES = {
  duvida: "Olá, equipe da clínica. Estou acessando minha área do paciente.",
  agendar: "Olá, equipe da clínica. Gostaria de agendar pela minha área do paciente.",
  reagendar: "Olá, equipe da clínica. Preciso reagendar um compromisso da minha área do paciente.",
  foto: "Olá, equipe da clínica. Vou enviar uma foto de evolução pela área do paciente.",
  plano: "Olá, equipe da clínica. Gostaria de falar sobre meu plano na área do paciente.",
  valores: "Olá, equipe da clínica. Gostaria de saber mais sobre valores pela área do paciente.",
  consultora: "Olá, equipe da clínica. Gostaria de falar com a consultora pela área do paciente.",
  manutencao: "Olá, equipe da clínica. Gostaria de agendar minha manutenção do Clube pela área do paciente.",
};