import React from "react";

export default function CatalogActions({onStart,onEdit,onDelete,disabled=false}) {
  return <div className="healthivo-catalog-actions" role="group" aria-label="Ações do catálogo">
    {onStart && <button type="button" className="healthivo-catalog-action is-start" disabled={disabled} onClick={onStart}>Iniciar</button>}
    {onEdit && <button type="button" className="healthivo-catalog-action is-edit" disabled={disabled} onClick={onEdit}>Editar</button>}
    {onDelete && <button type="button" className="healthivo-catalog-action is-delete" disabled={disabled} onClick={onDelete}>Excluir</button>}
  </div>;
}
