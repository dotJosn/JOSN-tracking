let tenantAtual = "";
export const setTenantApi = (id: string) => { tenantAtual = id; };

/** fetch que injeta x-tenant-id e converte {erro} em exceção. */
export async function api<T>(url: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api${url}`, {
    ...init,
    method: init.method ?? (init.json !== undefined ? "POST" : "GET"),
    headers: { "Content-Type": "application/json", "x-tenant-id": tenantAtual, ...init.headers },
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.erro ?? `HTTP ${res.status}`);
  return body as T;
}
