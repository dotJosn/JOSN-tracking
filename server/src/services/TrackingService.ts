import { randomUUID } from "node:crypto";
import {
  BusinessError, type Estacao, type EventoPassagem, type Genealogia,
  type OrdemProducao, type Resultado,
} from "../domain/types.js";
import type { ITrackingRepository } from "../repository/ITrackingRepository.js";

export interface NovaOrdemInput {
  numero_serie: string;
  modelo: string;
  lote: string;
}

export interface InsumoInput {
  componente_tipo: string;
  numero_serie_ou_lote_filho: string;
}

export interface ApontamentoInput {
  numero_serie: string;
  estacao_id: string;
  operador_id: string;
  resultado: Resultado;
  motivo?: string;
  parametros?: Record<string, string>;
  insumos?: InsumoInput[];
  /** Permite ao simulador informar um tempo de ciclo sintético. */
  tempo_ciclo_segundos?: number;
}

export interface AndonColuna {
  estacao: Estacao;
  wip: number;
  itens: OrdemProducao[];
}

const novoId = (prefixo: string) => `${prefixo}_${randomUUID().slice(0, 8)}`;

/** Motor de rastreamento: depende apenas de ITrackingRepository. */
export class TrackingService {
  constructor(
    private repo: ITrackingRepository,
    private agora: () => Date = () => new Date(),
  ) {}

  async criarOrdem(tenantId: string, input: NovaOrdemInput): Promise<OrdemProducao> {
    const numero_serie = input.numero_serie?.trim();
    if (!numero_serie || !input.modelo?.trim() || !input.lote?.trim()) {
      throw new BusinessError(400, "Informe número de série, modelo e lote.");
    }
    if (await this.repo.getOrdemBySerie(tenantId, numero_serie)) {
      throw new BusinessError(409, `Número de série já cadastrado: ${numero_serie}`);
    }
    const [primeira] = await this.repo.listEstacoes(tenantId);
    if (!primeira) throw new BusinessError(422, "Tenant sem roteiro de estações configurado.");

    const ordem: OrdemProducao = {
      _id: novoId("op"),
      tenant_id: tenantId,
      numero_serie,
      modelo: input.modelo.trim(),
      lote: input.lote.trim(),
      status_atual: "AGUARDANDO",
      estacao_atual_id: primeira._id,
      estacao_atual_nome: primeira.nome,
      ultima_atualizacao: this.agora().toISOString(),
      bloqueado: false,
      motivo_bloqueio: null,
    };
    await this.repo.insertOrdem(tenantId, ordem);
    return ordem;
  }

  async apontar(tenantId: string, input: ApontamentoInput) {
    if (input.resultado !== "APROVADO" && input.resultado !== "REPROVADO") {
      throw new BusinessError(400, "Resultado deve ser APROVADO ou REPROVADO.");
    }
    if (!input.operador_id) throw new BusinessError(400, "Operador não informado.");

    const ordem = await this.repo.getOrdemBySerie(tenantId, input.numero_serie?.trim());
    if (!ordem) throw new BusinessError(404, `Número de série não encontrado: ${input.numero_serie}`);

    const estacoes = await this.repo.listEstacoes(tenantId);
    const estacao = estacoes.find((e) => e._id === input.estacao_id);
    if (!estacao) throw new BusinessError(404, `Estação não encontrada: ${input.estacao_id}`);

    if (ordem.bloqueado) {
      throw new BusinessError(409, `Item bloqueado: ${ordem.motivo_bloqueio ?? "refugo"}`);
    }
    if (ordem.status_atual === "FINALIZADO") {
      throw new BusinessError(409, `Item ${ordem.numero_serie} já finalizado.`);
    }

    const eventos = await this.repo.listEventosBySerie(tenantId, ordem.numero_serie);
    const aprovadoEm = (id: string) => eventos.some((e) => e.estacao_id === id && e.resultado === "APROVADO");

    if (aprovadoEm(estacao._id)) {
      throw new BusinessError(409, `Item ${ordem.numero_serie} já aprovado em ${estacao._id}.`);
    }

    // Poka-Yoke de sequência: etapa N exige aprovação em N-1.
    const anterior = estacoes.find((e) => e.ordem_sequencial === estacao.ordem_sequencial - 1);
    if (anterior && anterior.obrigatorio && !aprovadoEm(anterior._id)) {
      throw new BusinessError(422, `Etapa obrigatória pendente: ${anterior._id}`);
    }

    const insumos = (input.insumos ?? []).filter(
      (i) => i.componente_tipo?.trim() && i.numero_serie_ou_lote_filho?.trim(),
    );
    if (input.resultado === "APROVADO" && estacao.registra_insumos && insumos.length === 0) {
      throw new BusinessError(400, `A estação ${estacao._id} exige o registro de ao menos um insumo.`);
    }
    if (input.resultado === "REPROVADO" && !input.motivo?.trim()) {
      throw new BusinessError(400, "Informe o motivo da reprovação.");
    }

    const agora = this.agora();
    const referencia = eventos.at(-1)?.timestamp ?? ordem.ultima_atualizacao;
    const tempoCiclo =
      input.tempo_ciclo_segundos ??
      Math.max(0, Math.round((agora.getTime() - new Date(referencia).getTime()) / 1000));

    const evento: EventoPassagem = {
      _id: novoId("evt"),
      tenant_id: tenantId,
      numero_serie: ordem.numero_serie,
      estacao_id: estacao._id,
      operador_id: input.operador_id,
      resultado: input.resultado,
      tempo_ciclo_segundos: tempoCiclo,
      parametros: {
        ...(input.parametros ?? {}),
        ...(input.resultado === "REPROVADO" ? { motivo: input.motivo!.trim() } : {}),
      },
      timestamp: agora.toISOString(),
    };
    await this.repo.appendEvento(tenantId, evento);

    let genealogia: Genealogia[] = [];
    if (input.resultado === "APROVADO" && insumos.length > 0) {
      genealogia = insumos.map((i) => ({
        _id: novoId("gen"),
        tenant_id: tenantId,
        numero_serie_pai: ordem.numero_serie,
        componente_tipo: i.componente_tipo.trim(),
        numero_serie_ou_lote_filho: i.numero_serie_ou_lote_filho.trim(),
        estacao_id: estacao._id,
        registrado_em: agora.toISOString(),
      }));
      await this.repo.insertGenealogia(tenantId, genealogia);
    }

    const atualizada: OrdemProducao = { ...ordem, ultima_atualizacao: agora.toISOString() };
    if (input.resultado === "REPROVADO") {
      atualizada.status_atual = "REFUGO";
      atualizada.bloqueado = true;
      atualizada.motivo_bloqueio = `${estacao._id}: ${input.motivo!.trim()}`;
    } else {
      const proxima = estacoes.find((e) => e._id === estacao.proxima_estacao_padrao) ?? null;
      atualizada.status_atual = proxima ? "EM_PRODUCAO" : "FINALIZADO";
      atualizada.estacao_atual_id = proxima?._id ?? null;
      atualizada.estacao_atual_nome = proxima?.nome ?? null;
    }
    await this.repo.updateOrdem(tenantId, atualizada);

    return { evento, ordem: atualizada, genealogia };
  }

  async fila(tenantId: string, estacaoId: string) {
    const ordens = await this.repo.listOrdens(tenantId);
    return ordens
      .filter((o) => o.estacao_atual_id === estacaoId && !o.bloqueado && o.status_atual !== "FINALIZADO")
      .sort((a, b) => a.ultima_atualizacao.localeCompare(b.ultima_atualizacao));
  }

  async andon(tenantId: string) {
    const [estacoes, ordens] = await Promise.all([
      this.repo.listEstacoes(tenantId),
      this.repo.listOrdens(tenantId),
    ]);
    const colunas: AndonColuna[] = estacoes.map((estacao) => {
      const itens = ordens.filter(
        (o) => o.estacao_atual_id === estacao._id && !o.bloqueado && o.status_atual !== "FINALIZADO",
      );
      return { estacao, wip: itens.length, itens };
    });
    const recentes = (lista: OrdemProducao[]) =>
      lista.sort((a, b) => b.ultima_atualizacao.localeCompare(a.ultima_atualizacao));
    const finalizados = recentes(ordens.filter((o) => o.status_atual === "FINALIZADO"));
    const refugos = recentes(ordens.filter((o) => o.bloqueado));
    return {
      colunas,
      finalizados: { total: finalizados.length, itens: finalizados.slice(0, 20) },
      refugos: { total: refugos.length, itens: refugos.slice(0, 20) },
      wip_total: colunas.reduce((s, c) => s + c.wip, 0),
      atualizado_em: this.agora().toISOString(),
    };
  }

  async rastreabilidade(tenantId: string, numeroSerie: string) {
    const ordem = await this.repo.getOrdemBySerie(tenantId, numeroSerie.trim());
    if (!ordem) throw new BusinessError(404, `Número de série não encontrado: ${numeroSerie}`);
    const [eventos, genealogia, estacoes, usuarios] = await Promise.all([
      this.repo.listEventosBySerie(tenantId, ordem.numero_serie),
      this.repo.listGenealogiaBySerie(tenantId, ordem.numero_serie),
      this.repo.listEstacoes(tenantId),
      this.repo.listUsuarios(tenantId),
    ]);
    const nomeEstacao = new Map(estacoes.map((e) => [e._id, e.nome]));
    const nomeOperador = new Map(usuarios.map((u) => [u._id, u.nome]));
    return {
      ordem,
      timeline: eventos.map((e) => ({
        ...e,
        estacao_nome: nomeEstacao.get(e.estacao_id) ?? e.estacao_id,
        operador_nome: nomeOperador.get(e.operador_id) ?? e.operador_id,
      })),
      genealogia,
    };
  }
}
