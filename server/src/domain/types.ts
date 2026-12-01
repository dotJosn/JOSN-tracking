export type Plano = "STARTER" | "PRO" | "ENTERPRISE";

export interface Tenant {
  _id: string;
  razao_social: string;
  slug: string;
  plano: Plano;
  status: "ATIVO" | "SUSPENSO";
  criado_em: string;
}

export interface Usuario {
  _id: string;
  tenant_id: string;
  nome: string;
  papel: "OPERADOR" | "GESTOR";
}

export interface Estacao {
  _id: string;
  nome: string;
  ordem_sequencial: number;
  obrigatorio: boolean;
  proxima_estacao_padrao: string | null;
  /** Se true, a aprovação exige o registro de insumos (genealogia). */
  registra_insumos?: boolean;
}

export type StatusOrdem = "AGUARDANDO" | "EM_PRODUCAO" | "FINALIZADO" | "REFUGO";

export interface OrdemProducao {
  _id: string;
  tenant_id: string;
  numero_serie: string;
  modelo: string;
  lote: string;
  status_atual: StatusOrdem;
  estacao_atual_id: string | null;
  estacao_atual_nome: string | null;
  ultima_atualizacao: string;
  bloqueado: boolean;
  motivo_bloqueio: string | null;
}

export type Resultado = "APROVADO" | "REPROVADO";

export interface EventoPassagem {
  _id: string;
  tenant_id: string;
  numero_serie: string;
  estacao_id: string;
  operador_id: string;
  resultado: Resultado;
  tempo_ciclo_segundos: number;
  parametros: Record<string, string>;
  timestamp: string;
}

export interface Genealogia {
  _id: string;
  tenant_id: string;
  numero_serie_pai: string;
  componente_tipo: string;
  numero_serie_ou_lote_filho: string;
  estacao_id: string;
  registrado_em: string;
}

/** Erro de regra de negócio com status HTTP associado. */
export class BusinessError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
