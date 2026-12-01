import { useEffect, useState } from "react";
import { api } from "../api";
import { DetalheProduto } from "../components/DetalheProduto";
import type { OrdemProducao } from "../types";

export function Rastreabilidade() {
  const [serie, setSerie] = useState("");
  const [buscado, setBuscado] = useState<string | null>(null);
  const [sugestoes, setSugestoes] = useState<string[]>([]);

  useEffect(() => {
    api<OrdemProducao[]>("/ordens").then((os) => setSugestoes(os.map((o) => o.numero_serie)));
  }, []);

  const buscar = () => serie.trim() && setBuscado(serie.trim());

  return (
    <div className="rastreio">
      <div className="card linha">
        <input className="serie" list="series" placeholder="Número de série" value={serie}
          onChange={(e) => setSerie(e.target.value)} onKeyDown={(e) => e.key === "Enter" && buscar()} />
        <datalist id="series">{sugestoes.map((s) => <option key={s} value={s} />)}</datalist>
        <button className="btn" onClick={buscar}>Buscar</button>
      </div>
      {buscado && <DetalheProduto key={buscado} numeroSerie={buscado} />}
    </div>
  );
}
