import type { NextFunction, Request, Response } from "express";
import type { ITrackingRepository } from "../repository/ITrackingRepository.js";

declare module "express-serve-static-core" {
  interface Request {
    tenantId: string;
  }
}

/** Resolve o tenant via header x-tenant-id (ou ?tenant=) e garante que está ATIVO. */
export function resolveTenant(repo: ITrackingRepository) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const tenantId = (req.header("x-tenant-id") ?? req.query.tenant)?.toString();
    if (!tenantId) return res.status(400).json({ erro: "Header x-tenant-id obrigatório." });
    const tenant = await repo.getTenant(tenantId);
    if (!tenant) return res.status(404).json({ erro: `Tenant não encontrado: ${tenantId}` });
    if (tenant.status !== "ATIVO") return res.status(403).json({ erro: `Tenant ${tenantId} não está ativo.` });
    req.tenantId = tenant._id;
    next();
  };
}
