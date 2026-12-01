# Rastreamento de Linha — Protótipo

Especificação: `dev.md` · Plano: `PLANO.md`

```bash
npm install
npm run seed    # (re)cria /data com tenant_alfa e tenant_beta
npm run dev     # API http://localhost:3001  ·  Web http://localhost:5173  ·  Docs http://localhost:3001/docs
npm test        # testes do motor de regras
```

- Backend: `server/src` — `TrackingService` (regras) depende só de `ITrackingRepository`; `JsonTrackingRepository` grava em `data/`.
- Frontend: `web/src` — Posto do Operador, Andon (polling 2 s), Rastreabilidade, botão "Simular lote".
- Documentação: Swagger UI em `/docs` (especificação OpenAPI 3.0.3 em `/docs/openapi.json`, fonte em `server/src/docs/openapi.ts`).
- Toda rota operacional exige o header `x-tenant-id`. No Swagger UI, informe-o uma vez em **Authorize** e o valor fica persistido para todos os "Try it out".
