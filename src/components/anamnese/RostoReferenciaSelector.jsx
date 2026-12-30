import React from "react";
import { ROSTOS_REFERENCIA, ROSTO_REFERENCIA_PADRAO } from "@/lib/mapaFacial";

/**
 * Escolha do rosto de referência usado como base dos desenhos da anamnese.
 */
export default function RostoReferenciaSelector({ valorId, onEscolher }) {
  const atual = valorId || ROSTO_REFERENCIA_PADRAO;

  return (
    <div>
      <p style={{ fontSize: 10, color: "#666666", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6 }}>
        Rosto de referência
      </p>
      <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2 }}>
        {ROSTOS_REFERENCIA.filter(r=>r.id.endsWith("_navy")||r.id===atual).map((rosto) => {
          const ativo = atual === rosto.id;
          return (
            <button
              key={rosto.id}
              type="button"
              onClick={() => onEscolher(rosto.id)}
              style={{
                flexShrink: 0,
                width: 96,
                background: "#111522",
                border: `1px solid ${ativo ? "#B8FF36" : "#2B2B2B"}`,
                borderRadius: 6,
                padding: 4,
                cursor: "pointer",
              }}
            >
              <img
                src={rosto.url}
                alt={rosto.label}
                style={{ width: "100%", height: 66, objectFit: "contain", borderRadius: 4, display: "block" }}
              />
              <span style={{ display: "block", marginTop: 4, fontSize: 10, color: ativo ? "#B8FF36" : "#98A9C4" }}>
                {rosto.label}{!rosto.id.endsWith("_navy")?" (original)":""}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}