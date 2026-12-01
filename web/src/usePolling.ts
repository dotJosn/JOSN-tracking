import { useCallback, useEffect, useState } from "react";

/** Busca dados e repete a cada `ms` (padrão 2 s) enquanto o componente estiver montado. */
export function usePolling<T>(fetcher: () => Promise<T>, deps: unknown[], ms = 2000) {
  const [data, setData] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fetcher, deps);

  const refresh = useCallback(() =>
    load().then((d) => { setData(d); setErro(null); }).catch((e: Error) => setErro(e.message)),
  [load]);

  useEffect(() => {
    setData(null);
    refresh();
    const id = setInterval(refresh, ms);
    return () => clearInterval(id);
  }, [refresh, ms]);

  return { data, erro, refresh };
}
