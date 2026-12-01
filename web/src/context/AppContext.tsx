import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, setTenantApi } from "../api";
import type { Estacao, Tenant, Usuario } from "../types";

interface Ctx {
  tenants: Tenant[];
  tenantId: string;
  setTenantId: (id: string) => void;
  estacoes: Estacao[];
  estacaoId: string;
  setEstacaoId: (id: string) => void;
  usuarios: Usuario[];
  operadorId: string;
  setOperadorId: (id: string) => void;
}

const AppContext = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [tenantId, setTenantIdState] = useState("");
  const [estacoes, setEstacoes] = useState<Estacao[]>([]);
  const [estacaoId, setEstacaoId] = useState("");
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [operadorId, setOperadorId] = useState("");

  useEffect(() => {
    api<Tenant[]>("/tenants").then((t) => {
      setTenants(t);
      if (t[0]) setTenantId(t[0]._id);
    });
  }, []);

  const setTenantId = (id: string) => {
    setTenantApi(id);
    setTenantIdState(id);
  };

  // Troca de tenant recarrega roteiro e operadores daquele tenant.
  useEffect(() => {
    if (!tenantId) return;
    setEstacoes([]);
    setUsuarios([]);
    Promise.all([api<Estacao[]>("/estacoes"), api<Usuario[]>("/usuarios")]).then(([e, u]) => {
      setEstacoes(e);
      setEstacaoId(e[0]?._id ?? "");
      setUsuarios(u);
      setOperadorId(u.find((x) => x.papel === "OPERADOR")?._id ?? u[0]?._id ?? "");
    });
  }, [tenantId]);

  return (
    <AppContext.Provider
      value={{ tenants, tenantId, setTenantId, estacoes, estacaoId, setEstacaoId, usuarios, operadorId, setOperadorId }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp fora do AppProvider");
  return ctx;
}
