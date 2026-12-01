import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { openapiDocument } from "../docs/openapi.js";

/**
 * Documentação interativa da API.
 *   GET /docs              -> Swagger UI
 *   GET /docs/openapi.json -> documento OpenAPI 3.0.3 cru
 */
export function docsRouter() {
  const r = Router();

  r.get("/openapi.json", (_req, res) => {
    res.type("application/json").send(JSON.stringify(openapiDocument, null, 2));
  });

  r.use(
    "/",
    swaggerUi.serve,
    swaggerUi.setup(openapiDocument, {
      customSiteTitle: "API de Rastreamento — Documentação",
      customCss: ".topbar{display:none}.swagger-ui .info{margin:24px 0}",
      swaggerOptions: {
        // Mantém o x-tenant-id informado em "Authorize" entre recarregamentos.
        persistAuthorization: true,
        displayRequestDuration: true,
        docExpansion: "list",
        filter: true,
        tryItOutEnabled: true,
        defaultModelsExpandDepth: 2,
      },
    }),
  );

  return r;
}
