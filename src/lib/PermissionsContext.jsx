import React, { createContext, useContext, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { getPerfilEfetivo, canAccessMenu, canDo, podeExcluirKitDocumental, MENU_PERMISSIONS, ACTION_PERMISSIONS } from "./permissions";

const PermissionsContext = createContext(null);

export function PermissionsProvider({ children }) {
  const [user, setUser] = useState(null);
  const [clinicUser, setClinicUser] = useState(null);
  const [perfil, setPerfil] = useState("visualizacao");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const u = await base44.auth.me();
        setUser(u);
        if (u?.email) {
          const found = await base44.entities.ClinicUser.filter({ email: u.email });
          if (found?.length > 1) { setPerfil("visualizacao"); return; }
          const cu = found?.[0] || null;
          setClinicUser(cu);
          setPerfil(getPerfilEfetivo(u, cu));
          // Registrar último acesso
          if (cu && cu.status === "ativo") {
            base44.entities.ClinicUser.update(cu.id, { ultimo_acesso: new Date().toISOString() }).catch(() => {});
          }
        }
      } catch (_) {
        setPerfil("visualizacao");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const hasMenu = (menuKey) => canAccessMenu(perfil, menuKey);
  const hasAction = (action) => canDo(perfil, action);
  const podeExcluirKit = podeExcluirKitDocumental(user);

  return (
    <PermissionsContext.Provider value={{ user, clinicUser, perfil, loading, hasMenu, hasAction, podeExcluirKit }}>
      {children}
    </PermissionsContext.Provider>
  );
}

export function usePermissions() {
  const ctx = useContext(PermissionsContext);
  if (!ctx) throw new Error("usePermissions must be used within PermissionsProvider");
  return ctx;
}