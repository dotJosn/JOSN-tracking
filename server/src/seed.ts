import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Estacao, EventoPassagem, Genealogia, OrdemProducao, Tenant, Usuario } from "./domain/types.js";

const DATA_DIR = process.env.DATA_DIR ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../data");

const write = async (rel: string, docs: unknown[]) => {
  const file = path.join(DATA_DIR, rel);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(docs, null, 2));
  console.log(`  ✓ ${rel} (${docs.length})`);
};

const tenants: Tenant[] = [
  { _id: "tenant_alfa", razao_social: "Indústria Metalúrgica Alfa S/A", slug: "alfa", plano: "ENTERPRISE", status: "ATIVO", criado_em: "2026-10-15T18:00:00Z" },
  { _id: "tenant_beta", razao_social: "Beta Eletrônicos Ltda", slug: "beta", plano: "PRO", status: "ATIVO", criado_em: "2026-10-15T18:05:00Z" },
  { _id: "tenant_josn", razao_social: "JOSN", slug: "josn", plano: "ENTERPRISE", status: "ATIVO", criado_em: "2026-12-01T00:00:00Z" },
];

const usuarios: Usuario[] = [
  { _id: "OP_VIRTUAL_01", tenant_id: "tenant_alfa", nome: "Ana Souza", papel: "OPERADOR" },
  { _id: "OP_VIRTUAL_02", tenant_id: "tenant_alfa", nome: "Bruno Lima", papel: "OPERADOR" },
  { _id: "OP_VIRTUAL_03", tenant_id: "tenant_alfa", nome: "Carla Mendes", papel: "OPERADOR" },
  { _id: "GES_ALFA_01", tenant_id: "tenant_alfa", nome: "Diego Rocha", papel: "GESTOR" },
  { _id: "OP_BETA_01", tenant_id: "tenant_beta", nome: "Eva Martins", papel: "OPERADOR" },
  { _id: "OP_BETA_02", tenant_id: "tenant_beta", nome: "Felipe Costa", papel: "OPERADOR" },
  { _id: "OP_JOSN_01", tenant_id: "tenant_josn", nome: "Adrian", papel: "OPERADOR" },
  { _id: "OP_JOSN_02", tenant_id: "tenant_josn", nome: "Allan", papel: "OPERADOR" },
  { _id: "OP_JOSN_03", tenant_id: "tenant_josn", nome: "Gustavo", papel: "OPERADOR" },
];

const estacoesAlfa: Estacao[] = [
  { _id: "EST_01", nome: "Inspeção Inicial", ordem_sequencial: 1, obrigatorio: true, proxima_estacao_padrao: "EST_02" },
  { _id: "EST_02", nome: "Montagem de Componentes", ordem_sequencial: 2, obrigatorio: true, proxima_estacao_padrao: "EST_03", registra_insumos: true },
  { _id: "EST_03", nome: "Teste Funcional", ordem_sequencial: 3, obrigatorio: true, proxima_estacao_padrao: "EST_04" },
  { _id: "EST_04", nome: "Embalagem & Despacho", ordem_sequencial: 4, obrigatorio: true, proxima_estacao_padrao: null },
];

const estacoesBeta: Estacao[] = [
  { _id: "EST_01", nome: "Recebimento & Corte", ordem_sequencial: 1, obrigatorio: true, proxima_estacao_padrao: "EST_02" },
  { _id: "EST_02", nome: "Soldagem SMT", ordem_sequencial: 2, obrigatorio: true, proxima_estacao_padrao: "EST_03", registra_insumos: true },
  { _id: "EST_03", nome: "Controle de Qualidade", ordem_sequencial: 3, obrigatorio: true, proxima_estacao_padrao: null },
];

/** Roteiro base do tenant JOSN: sem ordens/eventos, apenas o fluxo de estações. */
const estacoesJosn: Estacao[] = [
  { _id: "EST_01", nome: "Recebimento", ordem_sequencial: 1, obrigatorio: true, proxima_estacao_padrao: "EST_02" },
  { _id: "EST_02", nome: "Montagem", ordem_sequencial: 2, obrigatorio: true, proxima_estacao_padrao: "EST_03", registra_insumos: true },
  { _id: "EST_03", nome: "Inspeção Final", ordem_sequencial: 3, obrigatorio: true, proxima_estacao_padrao: "EST_04" },
  { _id: "EST_04", nome: "Expedição", ordem_sequencial: 4, obrigatorio: true, proxima_estacao_padrao: null },
];

const ordensAlfa: OrdemProducao[] = [
  { _id: "op_2026_001", tenant_id: "tenant_alfa", numero_serie: "SN-BR-99812", modelo: "PLACA_CONTROLADORA_V2", lote: "LOTE-2026-10", status_atual: "EM_PRODUCAO", estacao_atual_id: "EST_03", estacao_atual_nome: "Teste Funcional", ultima_atualizacao: "2026-10-15T19:15:00Z", bloqueado: false, motivo_bloqueio: null },
];

const eventosAlfa: EventoPassagem[] = [
  { _id: "evt_1001", tenant_id: "tenant_alfa", numero_serie: "SN-BR-99812", estacao_id: "EST_01", operador_id: "OP_VIRTUAL_01", resultado: "APROVADO", tempo_ciclo_segundos: 45, parametros: { inspecao_visual: "OK" }, timestamp: "2026-10-15T18:46:12Z" },
  { _id: "evt_1002", tenant_id: "tenant_alfa", numero_serie: "SN-BR-99812", estacao_id: "EST_02", operador_id: "OP_VIRTUAL_02", resultado: "APROVADO", tempo_ciclo_segundos: 1728, parametros: {}, timestamp: "2026-10-15T19:15:00Z" },
];

const genealogiaAlfa: Genealogia[] = [
  { _id: "gen_2001", tenant_id: "tenant_alfa", numero_serie_pai: "SN-BR-99812", componente_tipo: "CHIP_PROCESSADOR", numero_serie_ou_lote_filho: "LOTE-CHIP-X100", estacao_id: "EST_02", registrado_em: "2026-10-15T19:15:00Z" },
];

// ---------- Carga maior para o tenant_alfa (determinística) ----------

/** PRNG com semente fixa: o seed gera sempre os mesmos dados. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(2026);
const entre = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
const sortear = <T>(lista: T[]) => lista[Math.floor(rnd() * lista.length)];

const QTD_ALFA = 40;
const MODELOS = ["PLACA_CONTROLADORA_V2", "PLACA_CONTROLADORA_V3", "MODULO_POTENCIA_P1"];
const LOTES = ["LOTE-2026-10-A", "LOTE-2026-10-B", "LOTE-2026-10-C", "LOTE-2026-10-D"];
const COMPONENTES: Record<string, string> = {
  CHIP_PROCESSADOR: "LOTE-CHIP-X1",
  MODULO_MEMORIA: "LOTE-MEM-M4",
  CONECTOR_USB: "LOTE-USB-C2",
  CAPACITOR_BANK: "LOTE-CAP-K7",
};
const MOTIVOS = ["Solda fria", "Componente ausente", "Falha no teste elétrico", "Avaria visual", "Curto-circuito"];
const OPERADORES_ALFA = ["OP_VIRTUAL_01", "OP_VIRTUAL_02", "OP_VIRTUAL_03"];

function parametrosDe(estacaoId: string): Record<string, string> {
  switch (estacaoId) {
    case "EST_01": return { inspecao_visual: "OK" };
    case "EST_03": return { tensao_v: (11.8 + rnd() * 0.4).toFixed(2), corrente_ma: String(entre(480, 520)) };
    case "EST_04": return { embalagem: sortear(["CAIXA_P", "CAIXA_M"]) };
    default: return {};
  }
}

// Início em 13/10 00:00Z, uma peça entrando a cada ~25 min. As mais antigas
// tendem a estar finalizadas; as mais recentes ainda estão em WIP.
const INICIO = Date.parse("2026-10-13T00:00:00Z");
for (let i = 1; i <= QTD_ALFA; i++) {
  const numero_serie = `SN-BR-${String(10000 + i)}`;
  const progresso = i / QTD_ALFA; // 0 = mais antiga, 1 = mais recente
  const refugo = rnd() < 0.08;
  // quantas estações a peça cumpriu (0..4)
  const cumpridas = progresso < 0.65 ? estacoesAlfa.length : entre(0, estacoesAlfa.length - 1);
  // se refugo, reprova na estação seguinte às cumpridas (ou na última)
  const paradaRefugo = Math.min(cumpridas, estacoesAlfa.length - 1);
  const passos = refugo ? paradaRefugo : cumpridas;

  let t = INICIO + i * 25 * 60_000 + entre(0, 600) * 1000;
  const criado = t;
  for (let s = 0; s < passos + (refugo ? 1 : 0); s++) {
    const est = estacoesAlfa[s];
    const ciclo = entre(30, 180);
    t += entre(60, 1200) * 1000 + ciclo * 1000; // fila + ciclo
    const reprovado = refugo && s === paradaRefugo;
    const ts = new Date(t).toISOString();
    eventosAlfa.push({
      _id: `evt_seed_${i}_${s + 1}`,
      tenant_id: "tenant_alfa",
      numero_serie,
      estacao_id: est._id,
      operador_id: sortear(OPERADORES_ALFA),
      resultado: reprovado ? "REPROVADO" : "APROVADO",
      tempo_ciclo_segundos: ciclo,
      parametros: reprovado ? { motivo: sortear(MOTIVOS) } : parametrosDe(est._id),
      timestamp: ts,
    });
    if (est.registra_insumos && !reprovado) {
      const tipos = Object.keys(COMPONENTES).sort(() => rnd() - 0.5).slice(0, entre(1, 3));
      tipos.forEach((tipo, k) =>
        genealogiaAlfa.push({
          _id: `gen_seed_${i}_${k + 1}`,
          tenant_id: "tenant_alfa",
          numero_serie_pai: numero_serie,
          componente_tipo: tipo,
          numero_serie_ou_lote_filho: `${COMPONENTES[tipo]}${entre(0, 3)}`,
          estacao_id: est._id,
          registrado_em: ts,
        }),
      );
    }
  }

  const ultimo = eventosAlfa.at(-1)!;
  const temEventos = passos + (refugo ? 1 : 0) > 0;
  const atual = refugo ? estacoesAlfa[paradaRefugo] : estacoesAlfa[passos] ?? null;
  ordensAlfa.push({
    _id: `op_seed_${String(i).padStart(3, "0")}`,
    tenant_id: "tenant_alfa",
    numero_serie,
    modelo: sortear(MODELOS),
    lote: LOTES[Math.floor((i - 1) / (QTD_ALFA / LOTES.length))],
    status_atual: refugo ? "REFUGO" : !atual ? "FINALIZADO" : passos === 0 ? "AGUARDANDO" : "EM_PRODUCAO",
    estacao_atual_id: atual?._id ?? null,
    estacao_atual_nome: atual?.nome ?? null,
    ultima_atualizacao: temEventos ? ultimo.timestamp : new Date(criado).toISOString(),
    bloqueado: refugo,
    motivo_bloqueio: refugo ? `${atual!._id}: ${ultimo.parametros.motivo}` : null,
  });
}

const ordensBeta: OrdemProducao[] = [
  { _id: "op_beta_001", tenant_id: "tenant_beta", numero_serie: "SN-BETA-0001", modelo: "SENSOR_IOT_MK1", lote: "LOTE-B-2026-10", status_atual: "AGUARDANDO", estacao_atual_id: "EST_01", estacao_atual_nome: "Recebimento & Corte", ultima_atualizacao: "2026-10-15T18:30:00Z", bloqueado: false, motivo_bloqueio: null },
];

console.log(`Seed em ${DATA_DIR}`);
await fs.rm(DATA_DIR, { recursive: true, force: true });
await write("_system/tenants.json", tenants);
await write("_system/usuarios.json", usuarios);
await write("tenants/tenant_alfa/estacoes.json", estacoesAlfa);
await write("tenants/tenant_alfa/ordens_producao.json", ordensAlfa);
await write("tenants/tenant_alfa/eventos_passagem.json", eventosAlfa);
await write("tenants/tenant_alfa/genealogia.json", genealogiaAlfa);
await write("tenants/tenant_beta/estacoes.json", estacoesBeta);
await write("tenants/tenant_beta/ordens_producao.json", ordensBeta);
await write("tenants/tenant_beta/eventos_passagem.json", []);
await write("tenants/tenant_beta/genealogia.json", []);
await write("tenants/tenant_josn/estacoes.json", estacoesJosn);
await write("tenants/tenant_josn/ordens_producao.json", []);
await write("tenants/tenant_josn/eventos_passagem.json", []);
await write("tenants/tenant_josn/genealogia.json", []);
