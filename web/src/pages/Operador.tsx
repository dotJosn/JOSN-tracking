import { useState } from "react";
import { api } from "../api";
import { useApp } from "../context/AppContext";
import type { OrdemProducao } from "../types";
import { usePolling } from "../usePolling";

type Feedback = { tipo: "ok" | "erro"; msg: string } | null;
type Insumo = { componente_tipo: string; numero_serie_ou_lote_filho: string };
const insumoVazio = (): Insumo => ({ componente_tipo: "", numero_serie_ou_lote_filho: "" });

export function Operador() {
  const { estacoes, estacaoId, operadorId } = useApp();
  const estacao = estacoes.find((e) => e._id === estacaoId);
  const primeira = estacoes[0]?._id === estacaoId;

  const { data: fila, refresh } = usePolling(
    () => (estacaoId ? api<OrdemProducao[]>(`/estacoes/${estacaoId}/fila`) : Promise.resolve([])),
    [estacaoId],
  );

  const [serie, setSerie] = useState("");
  const [motivo, setMotivo] = useState("");
  const [insumos, setInsumos] = useState<Insumo[]>([insumoVazio()]);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [novaOp, setNovaOp] = useState({ numero_serie: "", modelo: "PLACA_CONTROLADORA_V2", lote: "LOTE-2026-10" });

  const mostrar = (f: Feedback) => {
    setFeedback(f);
    refresh();
  };

  const apontar = async (resultado: "APROVADO" | "REPROVADO") => {
    if (!serie.trim()) return mostrar({ tipo: "erro", msg: "Informe o número de série." });
    try {
      const r = await api<{ ordem: OrdemProducao }>("/apontamentos", {
        json: {
          numero_serie: serie.trim(),
          estacao_id: estacaoId,
          operador_id: operadorId,
          resultado,
          motivo: resultado === "REPROVADO" ? motivo : undefined,
          insumos: estacao?.registra_insumos ? insumos : undefined,
        },
      });
      const o = r.ordem;
      mostrar({
        tipo: resultado === "APROVADO" ? "ok" : "erro",
        msg: resultado === "APROVADO"
          ? `${o.numero_serie} aprovado → ${o.status_atual === "FINALIZADO" ? "FINALIZADO" : o.estacao_atual_nome}`
          : `${o.numero_serie} reprovado e BLOQUEADO (refugo)`,
      });
      setSerie("");
      setMotivo("");
      setInsumos([insumoVazio()]);
    } catch (e) {
      mostrar({ tipo: "erro", msg: (e as Error).message });
    }
  };

  const criarOp = async () => {
    try {
      const o = await api<OrdemProducao>("/ordens", { json: novaOp });
      mostrar({ tipo: "ok", msg: `OP criada: ${o.numero_serie} na fila de ${o.estacao_atual_nome}` });
      setNovaOp({ ...novaOp, numero_serie: "" });
    } catch (e) {
      mostrar({ tipo: "erro", msg: (e as Error).message });
    }
  };

  const setInsumo = (i: number, campo: keyof Insumo, v: string) =>
    setInsumos(insumos.map((x, j) => (j === i ? { ...x, [campo]: v } : x)));

  if (!estacao) return <p className="vazio">Selecione um posto.</p>;

  return (
    <div className="operador">
      <section className="card">
        <h2>{estacao._id} · {estacao.nome}</h2>
        {feedback && <div className={`feedback ${feedback.tipo}`}>{feedback.msg}</div>}

        <div className="linha">
          <input
            className="serie"
            placeholder="Número de série"
            value={serie}
            onChange={(e) => setSerie(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && apontar("APROVADO")}
          />
          <button className="btn" disabled={!fila?.length} onClick={() => fila?.[0] && setSerie(fila[0].numero_serie)}>
            Processar Próximo
          </button>
        </div>

        {estacao.registra_insumos && (
          <fieldset>
            <legend>Insumos consumidos (genealogia)</legend>
            {insumos.map((ins, i) => (
              <div className="linha" key={i}>
                <input placeholder="Tipo do componente (ex. CHIP_PROCESSADOR)" value={ins.componente_tipo}
                  onChange={(e) => setInsumo(i, "componente_tipo", e.target.value)} />
                <input placeholder="Nº série ou lote do insumo" value={ins.numero_serie_ou_lote_filho}
                  onChange={(e) => setInsumo(i, "numero_serie_ou_lote_filho", e.target.value)} />
                {insumos.length > 1 && (
                  <button className="btn ghost" onClick={() => setInsumos(insumos.filter((_, j) => j !== i))}>✕</button>
                )}
              </div>
            ))}
            <button className="btn ghost" onClick={() => setInsumos([...insumos, insumoVazio()])}>+ insumo</button>
          </fieldset>
        )}

        <div className="linha">
          <input placeholder="Motivo (obrigatório para reprovar)" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </div>
        <div className="acoes">
          <button className="btn aprovar" onClick={() => apontar("APROVADO")}>✔ Aprovar</button>
          <button className="btn reprovar" onClick={() => apontar("REPROVADO")}>✖ Reprovar / Refugo</button>
        </div>
      </section>

      <aside className="card">
        <h3>Fila do posto <span className="badge">{fila?.length ?? 0}</span></h3>
        {!fila?.length && <p className="vazio">Nenhum item aguardando.</p>}
        <ul className="fila">
          {fila?.map((o) => (
            <li key={o._id} onClick={() => setSerie(o.numero_serie)} className={o.numero_serie === serie ? "sel" : ""}>
              <strong>{o.numero_serie}</strong>
              <small>{o.modelo} · {o.lote}</small>
            </li>
          ))}
        </ul>

        {primeira && (
          <div className="nova-op">
            <h3>Nova OP</h3>
            <input placeholder="Número de série" value={novaOp.numero_serie}
              onChange={(e) => setNovaOp({ ...novaOp, numero_serie: e.target.value })} />
            <input placeholder="Modelo" value={novaOp.modelo} onChange={(e) => setNovaOp({ ...novaOp, modelo: e.target.value })} />
            <input placeholder="Lote" value={novaOp.lote} onChange={(e) => setNovaOp({ ...novaOp, lote: e.target.value })} />
            <button className="btn" onClick={criarOp}>Criar OP</button>
          </div>
        )}
      </aside>
    </div>
  );
}
