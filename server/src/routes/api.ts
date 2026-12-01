import { Router, type NextFunction, type Request, type Response } from "express";
import { BusinessError } from "../domain/types.js";
import type { ITrackingRepository } from "../repository/ITrackingRepository.js";
import { resolveTenant } from "../middleware/tenant.js";
import type { TrackingService } from "../services/TrackingService.js";
import type { SimulatorService } from "../services/SimulatorService.js";

type Handler = (req: Request, res: Response) => Promise<unknown>;
const h = (fn: Handler) => (req: Request, res: Response, next: NextFunction) =>
  fn(req, res).then((body) => res.json(body)).catch(next);

export function apiRouter(repo: ITrackingRepository, tracking: TrackingService, simulador: SimulatorService) {
  const r = Router();

  // Control plane (sem tenant)
  r.get("/tenants", h(() => repo.listTenants()));

  // Rotas operacionais: sempre isoladas por tenant
  r.use(resolveTenant(repo));

  r.get("/usuarios", h((req) => repo.listUsuarios(req.tenantId)));
  r.get("/estacoes", h((req) => repo.listEstacoes(req.tenantId)));
  r.get("/estacoes/:id/fila", h((req) => tracking.fila(req.tenantId, req.params.id)));
  r.get("/ordens", h((req) => repo.listOrdens(req.tenantId)));
  r.post("/ordens", h(async (req, res) => {
    res.status(201);
    return tracking.criarOrdem(req.tenantId, req.body);
  }));
  r.post("/apontamentos", h((req) => tracking.apontar(req.tenantId, req.body)));
  r.get("/andon", h((req) => tracking.andon(req.tenantId)));
  r.get("/rastreabilidade/:numeroSerie", h((req) => tracking.rastreabilidade(req.tenantId, req.params.numeroSerie)));

  r.get("/simulador/status", h(async (req) => ({ rodando: simulador.rodando(req.tenantId) })));
  r.post("/simulador/lote", h(async (req, res) => {
    if (simulador.rodando(req.tenantId)) throw new BusinessError(409, "Simulação já em execução para este tenant.");
    res.status(202);
    return simulador.iniciarLote(req.tenantId, Number(req.body?.quantidade) || 20);
  }));

  r.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof BusinessError) return res.status(err.status).json({ erro: err.message });
    console.error(err);
    res.status(500).json({ erro: (err as Error).message ?? "Erro interno" });
  });

  return r;
}
