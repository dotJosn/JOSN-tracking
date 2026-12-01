import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  Estacao, EventoPassagem, Genealogia, OrdemProducao, Tenant, Usuario,
} from "../domain/types.js";
import type { ITrackingRepository } from "./ITrackingRepository.js";

type Colecao = "estacoes" | "ordens_producao" | "eventos_passagem" | "genealogia";

/** Cada arquivo .json é uma coleção NoSQL (array de documentos). */
export class JsonTrackingRepository implements ITrackingRepository {
  /** Fila de escrita por arquivo: serializa read-modify-write concorrentes. */
  private locks = new Map<string, Promise<unknown>>();

  constructor(private dataDir: string) {}

  // ---------- infraestrutura ----------

  private systemFile(nome: "tenants" | "usuarios") {
    return path.join(this.dataDir, "_system", `${nome}.json`);
  }

  private tenantFile(tenantId: string, colecao: Colecao) {
    if (!/^[a-z0-9_-]+$/i.test(tenantId)) throw new Error(`tenant_id inválido: ${tenantId}`);
    return path.join(this.dataDir, "tenants", tenantId, `${colecao}.json`);
  }

  private async read<T>(file: string): Promise<T[]> {
    try {
      return JSON.parse(await fs.readFile(file, "utf8")) as T[];
    } catch (e: any) {
      if (e.code === "ENOENT") return [];
      throw e;
    }
  }

  private async writeAtomic(file: string, docs: unknown[]) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(docs, null, 2));
    await fs.rename(tmp, file);
  }

  private mutate<T>(file: string, fn: (docs: T[]) => T[] | void): Promise<void> {
    const prev = this.locks.get(file) ?? Promise.resolve();
    const next = prev.catch(() => {}).then(async () => {
      const docs = await this.read<T>(file);
      const result = fn(docs) ?? docs;
      await this.writeAtomic(file, result);
    });
    this.locks.set(file, next);
    return next;
  }

  // ---------- control plane ----------

  async listTenants() {
    return this.read<Tenant>(this.systemFile("tenants"));
  }

  async getTenant(tenantId: string) {
    return (await this.listTenants()).find((t) => t._id === tenantId) ?? null;
  }

  async listUsuarios(tenantId: string) {
    return (await this.read<Usuario>(this.systemFile("usuarios"))).filter((u) => u.tenant_id === tenantId);
  }

  // ---------- operacional ----------

  async listEstacoes(tenantId: string) {
    const docs = await this.read<Estacao>(this.tenantFile(tenantId, "estacoes"));
    return docs.sort((a, b) => a.ordem_sequencial - b.ordem_sequencial);
  }

  async listOrdens(tenantId: string) {
    return this.read<OrdemProducao>(this.tenantFile(tenantId, "ordens_producao"));
  }

  async getOrdemBySerie(tenantId: string, numeroSerie: string) {
    return (await this.listOrdens(tenantId)).find((o) => o.numero_serie === numeroSerie) ?? null;
  }

  async insertOrdem(tenantId: string, ordem: OrdemProducao) {
    return this.mutate<OrdemProducao>(this.tenantFile(tenantId, "ordens_producao"), (docs) => {
      if (docs.some((o) => o.numero_serie === ordem.numero_serie)) {
        throw new Error(`Número de série duplicado: ${ordem.numero_serie}`);
      }
      docs.push(ordem);
    });
  }

  async updateOrdem(tenantId: string, ordem: OrdemProducao) {
    return this.mutate<OrdemProducao>(this.tenantFile(tenantId, "ordens_producao"), (docs) =>
      docs.map((o) => (o._id === ordem._id ? ordem : o)),
    );
  }

  async listEventosBySerie(tenantId: string, numeroSerie: string) {
    const docs = await this.read<EventoPassagem>(this.tenantFile(tenantId, "eventos_passagem"));
    return docs
      .filter((e) => e.numero_serie === numeroSerie)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }

  async appendEvento(tenantId: string, evento: EventoPassagem) {
    return this.mutate<EventoPassagem>(this.tenantFile(tenantId, "eventos_passagem"), (docs) => {
      docs.push(evento);
    });
  }

  async listGenealogiaBySerie(tenantId: string, numeroSerie: string) {
    const docs = await this.read<Genealogia>(this.tenantFile(tenantId, "genealogia"));
    return docs.filter((g) => g.numero_serie_pai === numeroSerie);
  }

  async insertGenealogia(tenantId: string, registros: Genealogia[]) {
    return this.mutate<Genealogia>(this.tenantFile(tenantId, "genealogia"), (docs) => {
      docs.push(...registros);
    });
  }
}
