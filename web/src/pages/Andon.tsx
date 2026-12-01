import { useEffect, useState } from "react";
import { api } from "../api";
import { DetalheProduto } from "../components/DetalheProduto";
import type { Andon as AndonData, OrdemProducao } from "../types";
import { usePolling } from "../usePolling";

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR");

function Cartao({ o, onAbrir }: { o: OrdemProducao; onAbrir: (serie: string) => void }) {
  return (
    <button className={`peca ${o.bloqueado ? "bloq" : ""}`} onClick={() => onAbrir(o.numero_serie)}
      title="Abrir rastreabilidade do produto">
      <strong>{o.numero_serie}</strong>
      <small>{o.bloqueado ? o.motivo_bloqueio : `${o.modelo} · ${hora(o.ultima_atualizacao)}`}</small>
    </button>
  );
}

function Modal({ numeroSerie, onFechar }: { numeroSerie: string; onFechar: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onFechar]);

  return (
    <div className="modal-fundo" onClick={onFechar}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <button className="btn ghost fechar" onClick={onFechar} aria-label="Fechar">✕</button>
        <DetalheProduto numeroSerie={numeroSerie} />
      </div>
    </div>
  );
}

export function Andon() {
  const { data, erro } = usePolling(() => api<AndonData>("/andon"), []);
  const [aberto, setAberto] = useState<string | null>(null);
  if (erro) return <div className="feedback erro">{erro}</div>;
  if (!data) return <p className="vazio">Carregando…</p>;

  return (
    <div>
      <div className="andon-topo">
        <span>WIP total: <strong>{data.wip_total}</strong></span>
        <span>Finalizados: <strong className="ok">{data.finalizados.total}</strong></span>
        <span>Refugo: <strong className="nok">{data.refugos.total}</strong></span>
        <span className="muted">atualizado {hora(data.atualizado_em)} · polling 2 s · clique numa peça para abrir</span>
      </div>
      <div className="kanban">
        {data.colunas.map((c) => (
          <section key={c.estacao._id} className="coluna">
            <header>
              <span>{c.estacao._id}<br /><small>{c.estacao.nome}</small></span>
              <span className="wip">{c.wip}</span>
            </header>
            {c.itens.map((o) => <Cartao key={o._id} o={o} onAbrir={setAberto} />)}
          </section>
        ))}
        <section className="coluna fim">
          <header><span>Finalizados</span><span className="wip">{data.finalizados.total}</span></header>
          {data.finalizados.itens.map((o) => <Cartao key={o._id} o={o} onAbrir={setAberto} />)}
        </section>
        <section className="coluna refugo">
          <header><span>Refugo</span><span className="wip">{data.refugos.total}</span></header>
          {data.refugos.itens.map((o) => <Cartao key={o._id} o={o} onAbrir={setAberto} />)}
        </section>
      </div>
      {aberto && <Modal numeroSerie={aberto} onFechar={() => setAberto(null)} />}
    </div>
  );
}
