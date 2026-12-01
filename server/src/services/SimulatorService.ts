import type { ITrackingRepository } from "../repository/ITrackingRepository.js";
import type { TrackingService } from "./TrackingService.js";

const COMPONENTES = ["CHIP_PROCESSADOR", "MODULO_MEMORIA", "CONECTOR_USB", "CAPACITOR_BANK"];
const MOTIVOS = ["Solda fria", "Componente ausente", "Falha no teste elétrico", "Avaria visual"];

const sortear = <T>(lista: T[]) => lista[Math.floor(Math.random() * lista.length)];
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Peca {
  numero_serie: string;
  /** Quantas estações esta peça vai cumprir neste lote (algumas param no meio). */
  alvo: number;
  feitas: number;
}

/**
 * Simula a linha em funcionamento: cria N peças e as avança passo a passo
 * pelo próprio TrackingService (as regras de negócio valem para o simulador).
 */
export class SimulatorService {
  private emExecucao = new Set<string>();

  constructor(
    private tracking: TrackingService,
    private repo: ITrackingRepository,
    private intervaloMs = 300,
  ) {}

  rodando(tenantId: string) {
    return this.emExecucao.has(tenantId);
  }

  /** Cria as peças e dispara o avanço em background. */
  async iniciarLote(tenantId: string, quantidade = 20, taxaRefugo = 0.1) {
    if (this.emExecucao.has(tenantId)) {
      throw new Error("Já existe uma simulação em execução para este tenant.");
    }
    const [estacoes, usuarios] = await Promise.all([
      this.repo.listEstacoes(tenantId),
      this.repo.listUsuarios(tenantId),
    ]);
    const operadores = usuarios.filter((u) => u.papel === "OPERADOR").map((u) => u._id);
    if (operadores.length === 0) operadores.push("OP_SIMULADOR");

    const carimbo = Date.now().toString(36).toUpperCase();
    const lote = `LOTE-SIM-${carimbo}`;
    const pecas: Peca[] = [];
    for (let i = 1; i <= quantidade; i++) {
      const numero_serie = `SN-SIM-${carimbo}-${String(i).padStart(2, "0")}`;
      await this.tracking.criarOrdem(tenantId, { numero_serie, modelo: "PLACA_CONTROLADORA_V2", lote });
      // ~60% chegam ao fim; o resto para em estações variadas para o Andon ficar "vivo".
      const alvo = Math.random() < 0.6 ? estacoes.length : Math.floor(Math.random() * estacoes.length);
      pecas.push({ numero_serie, alvo, feitas: 0 });
    }

    this.emExecucao.add(tenantId);
    void this.executar(tenantId, pecas, operadores, taxaRefugo).finally(() =>
      this.emExecucao.delete(tenantId),
    );
    return { lote, pecas: quantidade };
  }

  private async executar(tenantId: string, pecas: Peca[], operadores: string[], taxaRefugo: number) {
    const estacoes = await this.repo.listEstacoes(tenantId);
    let pendentes = pecas.filter((p) => p.feitas < p.alvo);
    while (pendentes.length > 0) {
      await esperar(this.intervaloMs);
      const peca = sortear(pendentes);
      const estacao = estacoes[peca.feitas];
      const reprova = Math.random() < taxaRefugo;
      try {
        await this.tracking.apontar(tenantId, {
          numero_serie: peca.numero_serie,
          estacao_id: estacao._id,
          operador_id: sortear(operadores),
          resultado: reprova ? "REPROVADO" : "APROVADO",
          motivo: reprova ? sortear(MOTIVOS) : undefined,
          tempo_ciclo_segundos: 20 + Math.floor(Math.random() * 60),
          parametros: { origem: "SIMULADOR" },
          insumos: estacao.registra_insumos
            ? [{
                componente_tipo: sortear(COMPONENTES),
                numero_serie_ou_lote_filho: `LOTE-${Math.floor(1000 + Math.random() * 9000)}`,
              }]
            : undefined,
        });
        peca.feitas = reprova ? peca.alvo : peca.feitas + 1;
      } catch (e) {
        console.error(`[simulador] ${peca.numero_serie}:`, (e as Error).message);
        peca.feitas = peca.alvo; // abandona a peça em caso de erro inesperado
      }
      pendentes = pecas.filter((p) => p.feitas < p.alvo);
    }
  }
}
