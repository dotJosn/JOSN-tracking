import type {
  Estacao, EventoPassagem, Genealogia, OrdemProducao, Tenant, Usuario,
} from "../domain/types.js";

/**
 * Contrato de persistência. As regras de negócio dependem apenas desta
 * interface; trocar JSON por MongoDB/DynamoDB = nova implementação.
 * Toda operação de dados operacionais é particionada por tenantId.
 */
export interface ITrackingRepository {
  // Control plane
  listTenants(): Promise<Tenant[]>;
  getTenant(tenantId: string): Promise<Tenant | null>;
  listUsuarios(tenantId: string): Promise<Usuario[]>;

  // Roteiro
  listEstacoes(tenantId: string): Promise<Estacao[]>;

  // WIP
  listOrdens(tenantId: string): Promise<OrdemProducao[]>;
  getOrdemBySerie(tenantId: string, numeroSerie: string): Promise<OrdemProducao | null>;
  insertOrdem(tenantId: string, ordem: OrdemProducao): Promise<void>;
  updateOrdem(tenantId: string, ordem: OrdemProducao): Promise<void>;

  // Event sourcing (append-only)
  listEventosBySerie(tenantId: string, numeroSerie: string): Promise<EventoPassagem[]>;
  appendEvento(tenantId: string, evento: EventoPassagem): Promise<void>;

  // Genealogia
  listGenealogiaBySerie(tenantId: string, numeroSerie: string): Promise<Genealogia[]>;
  insertGenealogia(tenantId: string, registros: Genealogia[]): Promise<void>;
}
