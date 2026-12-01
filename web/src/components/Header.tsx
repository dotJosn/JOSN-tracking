import { useState } from "react";
import { api } from "../api";
import { useApp } from "../context/AppContext";

export type Pagina = "operador" | "andon" | "rastreabilidade";

const PAGINAS: { id: Pagina; label: string }[] = [
  { id: "operador", label: "Posto do Operador" },
  { id: "andon", label: "Andon" },
  { id: "rastreabilidade", label: "Rastreabilidade" },
];

export function Header({ pagina, setPagina }: { pagina: Pagina; setPagina: (p: Pagina) => void }) {
  const app = useApp();
  const [simMsg, setSimMsg] = useState<string | null>(null);

  const simular = async () => {
    try {
      const r = await api<{ lote: string; pecas: number }>("/simulador/lote", { json: { quantidade: 20 } });
      setSimMsg(`${r.pecas} peças em ${r.lote}`);
    } catch (e) {
      setSimMsg((e as Error).message);
    }
    setTimeout(() => setSimMsg(null), 4000);
  };

  return (
    <header className="header">
      <div className="brand">▦ Rastreamento</div>
      <nav>
        {PAGINAS.map((p) => (
          <button key={p.id} className={pagina === p.id ? "tab ativo" : "tab"} onClick={() => setPagina(p.id)}>
            {p.label}
          </button>
        ))}
      </nav>
      <div className="seletores">
        <label>
          Tenant
          <select value={app.tenantId} onChange={(e) => app.setTenantId(e.target.value)}>
            {app.tenants.map((t) => <option key={t._id} value={t._id}>{t.razao_social}</option>)}
          </select>
        </label>
        <label>
          Posto
          <select value={app.estacaoId} onChange={(e) => app.setEstacaoId(e.target.value)}>
            {app.estacoes.map((e) => <option key={e._id} value={e._id}>{e._id} · {e.nome}</option>)}
          </select>
        </label>
        <label>
          Operador
          <select value={app.operadorId} onChange={(e) => app.setOperadorId(e.target.value)}>
            {app.usuarios.map((u) => <option key={u._id} value={u._id}>{u.nome}</option>)}
          </select>
        </label>
        <button className="btn sim" onClick={simular}>⚡ Simular lote (20)</button>
        {simMsg && <span className="sim-msg">{simMsg}</span>}
      </div>
    </header>
  );
}
