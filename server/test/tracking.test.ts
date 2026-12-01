import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { JsonTrackingRepository } from "../src/repository/JsonTrackingRepository.js";
import { TrackingService } from "../src/services/TrackingService.js";

const estacoes = [
  { _id: "EST_01", nome: "Inspeção", ordem_sequencial: 1, obrigatorio: true, proxima_estacao_padrao: "EST_02" },
  { _id: "EST_02", nome: "Montagem", ordem_sequencial: 2, obrigatorio: true, proxima_estacao_padrao: "EST_03", registra_insumos: true },
  { _id: "EST_03", nome: "Teste", ordem_sequencial: 3, obrigatorio: true, proxima_estacao_padrao: null },
];

let repo: JsonTrackingRepository;
let svc: TrackingService;
let dir: string;

const op = (numero_serie = "SN-1") => svc.criarOrdem("tenant_a", { numero_serie, modelo: "M", lote: "L" });
const apontar = (estacao_id: string, extra: Record<string, unknown> = {}, numero_serie = "SN-1") =>
  svc.apontar("tenant_a", { numero_serie, estacao_id, operador_id: "OP", resultado: "APROVADO", ...extra });
const insumo = { insumos: [{ componente_tipo: "CHIP", numero_serie_ou_lote_filho: "LOTE-X" }] };

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "tracking-"));
  for (const t of ["tenant_a", "tenant_b"]) {
    await fs.mkdir(path.join(dir, "tenants", t), { recursive: true });
    await fs.writeFile(path.join(dir, "tenants", t, "estacoes.json"), JSON.stringify(estacoes));
  }
  repo = new JsonTrackingRepository(dir);
  svc = new TrackingService(repo);
});

describe("TrackingService", () => {
  it("cria OP aguardando na primeira estação", async () => {
    const o = await op();
    expect(o.status_atual).toBe("AGUARDANDO");
    expect(o.estacao_atual_id).toBe("EST_01");
    await expect(op()).rejects.toMatchObject({ status: 409 });
  });

  it("Poka-Yoke rejeita pular etapa", async () => {
    await op();
    await expect(apontar("EST_02", insumo)).rejects.toThrow("Etapa obrigatória pendente: EST_01");
    await apontar("EST_01");
    await expect(apontar("EST_03")).rejects.toThrow("Etapa obrigatória pendente: EST_02");
  });

  it("percorre o roteiro até FINALIZADO e registra genealogia", async () => {
    await op();
    await apontar("EST_01");
    await expect(apontar("EST_02")).rejects.toMatchObject({ status: 400 }); // insumo obrigatório
    await apontar("EST_02", insumo);
    const { ordem } = await apontar("EST_03");
    expect(ordem.status_atual).toBe("FINALIZADO");
    expect(ordem.estacao_atual_id).toBeNull();

    const r = await svc.rastreabilidade("tenant_a", "SN-1");
    expect(r.timeline.map((e) => e.estacao_id)).toEqual(["EST_01", "EST_02", "EST_03"]);
    expect(r.genealogia).toHaveLength(1);
    await expect(apontar("EST_03")).rejects.toMatchObject({ status: 409 });
  });

  it("não permite aprovar duas vezes na mesma estação", async () => {
    await op();
    await apontar("EST_01");
    await expect(apontar("EST_01")).rejects.toMatchObject({ status: 409 });
  });

  it("refugo bloqueia o item para novos apontamentos", async () => {
    await op();
    await expect(apontar("EST_01", { resultado: "REPROVADO" })).rejects.toMatchObject({ status: 400 });
    const { ordem } = await apontar("EST_01", { resultado: "REPROVADO", motivo: "Avaria" });
    expect(ordem.bloqueado).toBe(true);
    expect(ordem.status_atual).toBe("REFUGO");
    await expect(apontar("EST_01")).rejects.toThrow("Item bloqueado");
    expect((await svc.andon("tenant_a")).refugos.total).toBe(1);
  });

  it("isola dados entre tenants", async () => {
    await op();
    await expect(svc.rastreabilidade("tenant_b", "SN-1")).rejects.toMatchObject({ status: 404 });
    expect((await svc.andon("tenant_b")).wip_total).toBe(0);
    expect((await svc.andon("tenant_a")).wip_total).toBe(1);
  });

  it("serializa escritas concorrentes sem perder documentos", async () => {
    await Promise.all(Array.from({ length: 30 }, (_, i) => op(`SN-${i}`)));
    expect(await repo.listOrdens("tenant_a")).toHaveLength(30);
  });

  it("rejeita tenant_id com path traversal", async () => {
    await expect(repo.listOrdens("../_system")).rejects.toThrow("tenant_id inválido");
  });
});
