import { base44 } from "@/api/base44Client";

// ── Identidade visual exclusiva · Jornada da Beleza Natural ──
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

// Link oficial do WhatsApp da clínica (fixo para toda a Jornada)
export const WHATSAPP_URL =
  "https://wa.me/5511980388999?text=" +
  encodeURIComponent("Clinica Dra Paloma Betoni, envie essa mensagem para ser atendida (o)");

// Número padrão mantido por compatibilidade (não é usado pelo link oficial)
export const DEFAULT_WHATSAPP = "5511980388999";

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

// ── Link de WhatsApp (sempre o oficial da Jornada) ──
export function whatsappLink(_number, _message) {
  return WHATSAPP_URL;
}

// ── Abrir WhatsApp com registro prévio em DossieObservacao ──
export async function openWhatsapp(token, origem) {
  try {
    if (token) await portalApi("whatsapp_click", { token, origem: origem || "portal" });
  } catch (_) {}
  window.open(WHATSAPP_URL, "_blank", "noopener,noreferrer");
}

// ── Mensagens contextuais (mantidas por compatibilidade) ──
export const WHATSAPP_MESSAGES = {
  duvida: "Olá, equipe da Dra. Paloma. Estou acessando minha Jornada da Beleza Natural.",
  agendar: "Olá, equipe da Dra. Paloma. Gostaria de agendar pela minha Jornada da Beleza Natural.",
  reagendar: "Olá, equipe da Dra. Paloma. Preciso reagendar um compromisso da minha Jornada da Beleza Natural.",
  foto: "Olá, equipe da Dra. Paloma. Vou enviar uma foto de evolução pela Jornada da Beleza Natural.",
  plano: "Olá, equipe da Dra. Paloma. Gostaria de falar sobre meu plano na Jornada da Beleza Natural.",
  valores: "Olá, equipe da Dra. Paloma. Gostaria de saber mais sobre valores pela Jornada da Beleza Natural.",
  consultora: "Olá, equipe da Dra. Paloma. Gostaria de falar com a consultora pela Jornada da Beleza Natural.",
  manutencao: "Olá, equipe da Dra. Paloma. Gostaria de agendar minha manutenção do Clube pela Jornada da Beleza Natural.",
};