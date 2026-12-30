// Tokens visuais compartilhados da Agenda (paleta LSA Dark)
export const T = {
  pearl: "var(--color-bg-primary)",
  white: "var(--color-bg-secondary)",
  onyx: "var(--color-text-primary)",
  charcoal: "var(--color-text-secondary)",
  subtle: "var(--color-border)",
  gold: "var(--color-accent)",
};

export const statusDot = {
  scheduled:   { dot: T.gold,    label: "Agendado" },
  confirmed:   { dot: "#B8FF36",    label: "Confirmado" },
  in_progress: { dot: T.gold,    label: "Em Andamento" },
  completed:   { dot: "#CCCCCC", label: "Concluído" },
  cancelled:   { dot: "#E53935", label: "Cancelado" },
  no_show:     { dot: "#E53935", label: "Não Compareceu" },
};