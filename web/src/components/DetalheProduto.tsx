import { api } from "../api";
import type { EventoTimeline, Genealogia, OrdemProducao } from "../types";
import { usePolling } from "../usePolling";

interface Resultado { ordem: OrdemProducao; timeline: EventoTimeline[]; genealogia: Genealogia[] }

const dataHora = (iso: string) => new Date(iso).toLocaleString("pt-BR");

/** Resumo + timeline + genealogia de um número de série (atualiza a cada 2 s). */
export function DetalheProduto({ numeroSerie }: { numeroSerie: string }) {
  const { data: res, erro } = usePolling(
    () => api<Resultado>(`/rastreabilidade/${encodeURIComponent(numeroSerie)}`),
    [numeroSerie],
  );

  if (erro) return <div className="feedback erro">{erro}</div>;
  if (!res) return <p className="vazio">Carregando…</p>;
  const o = res.ordem;

  return (
    <>
      <section className="card resumo">
        <h2>{o.numero_serie}</h2>
        <dl>
          <dt>Modelo</dt><dd>{o.modelo}</dd>
          <dt>Lote</dt><dd>{o.lote}</dd>
          <dt>Status</dt><dd><span className={`status s-${o.status_atual}`}>{o.status_atual}</span></dd>
          <dt>Estação atual</dt><dd>{o.estacao_atual_nome ?? "—"}</dd>
          {o.bloqueado && (<><dt>Bloqueio</dt><dd className="nok">{o.motivo_bloqueio}</dd></>)}
        </dl>
      </section>

      <section className="card">
        <h3>Timeline</h3>
        {res.timeline.length === 0 && <p className="vazio">Nenhuma passagem registrada.</p>}
        <ol className="timeline">
          {res.timeline.map((e) => (
            <li key={e._id} className={e.resultado === "APROVADO" ? "ok" : "nok"}>
              <div className="t-head">
                <strong>{e.estacao_id} · {e.estacao_nome}</strong>
                <span className={`status s-${e.resultado}`}>{e.resultado}</span>
              </div>
              <small>
                {dataHora(e.timestamp)} · {e.operador_nome} · ciclo {e.tempo_ciclo_segundos}s
                {Object.entries(e.parametros).map(([k, v]) => ` · ${k}: ${v}`).join("")}
              </small>
              {res.genealogia.filter((g) => g.estacao_id === e.estacao_id && e.resultado === "APROVADO").map((g) => (
                <div key={g._id} className="insumo">🔗 {g.componente_tipo} ← {g.numero_serie_ou_lote_filho}</div>
              ))}
            </li>
          ))}
        </ol>
      </section>

      <section className="card">
        <h3>Genealogia (insumos vinculados)</h3>
        {res.genealogia.length === 0 ? <p className="vazio">Nenhum insumo vinculado.</p> : (
          <table>
            <thead><tr><th>Componente</th><th>Série / Lote</th><th>Estação</th><th>Registrado em</th></tr></thead>
            <tbody>
              {res.genealogia.map((g) => (
                <tr key={g._id}>
                  <td>{g.componente_tipo}</td><td>{g.numero_serie_ou_lote_filho}</td>
                  <td>{g.estacao_id}</td><td>{dataHora(g.registrado_em)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
