import { useState } from "react";
import { Header, type Pagina } from "./components/Header";
import { useApp } from "./context/AppContext";
import { Andon } from "./pages/Andon";
import { Operador } from "./pages/Operador";
import { Rastreabilidade } from "./pages/Rastreabilidade";

export function App() {
  const [pagina, setPagina] = useState<Pagina>("operador");
  const { tenantId } = useApp();
  return (
    <>
      <Header pagina={pagina} setPagina={setPagina} />
      <main key={tenantId}>
        {!tenantId ? <p className="vazio">Carregando… (a API está rodando?)</p>
          : pagina === "operador" ? <Operador />
          : pagina === "andon" ? <Andon />
          : <Rastreabilidade />}
      </main>
    </>
  );
}
