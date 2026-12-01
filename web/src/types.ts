export interface Tenant { _id: string; razao_social: string; slug: string; plano: string; status: string }
export interface Usuario { _id: string; tenant_id: string; nome: string; papel: "OPERADOR" | "GESTOR" }
export interface Estacao {
  _id: string; nome: string; ordem_sequencial: number; obrigatorio: boolean;
  proxima_estacao_padrao: string | null; registra_insumos?: boolean;
}
export interface OrdemProducao {
  _id: string; numero_serie: string; modelo: string; lote: string;
  status_atual: "AGUARDANDO" | "EM_PRODUCAO" | "FINALIZADO" | "REFUGO";
  estacao_atual_id: string | null; estacao_atual_nome: string | null;
  ultima_atualizacao: string; bloqueado: boolean; motivo_bloqueio: string | null;
}
export interface EventoTimeline {
  _id: string; estacao_id: string; estacao_nome: string; operador_id: string; operador_nome: string;
  resultado: "APROVADO" | "REPROVADO"; tempo_ciclo_segundos: number;
  parametros: Record<string, string>; timestamp: string;
}
export interface Genealogia {
  _id: string; componente_tipo: string; numero_serie_ou_lote_filho: string; estacao_id: string; registrado_em: string;
}
export interface Andon {
  colunas: { estacao: Estacao; wip: number; itens: OrdemProducao[] }[];
  finalizados: { total: number; itens: OrdemProducao[] };
  refugos: { total: number; itens: OrdemProducao[] };
  wip_total: number;
  atualizado_em: string;
}
