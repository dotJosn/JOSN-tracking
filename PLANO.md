# Plano do Protótipo — SaaS de Rastreamento de Linha de Produção (MES/WIP/Genealogia)

## Contexto
O `dev.md` especifica um MVP 100% digital, multi-tenant, com persistência em arquivos JSON (modelagem NoSQL) atrás de um Repository Pattern, regras de Poka-Yoke e bloqueio por refugo, e 4 telas (Operador, Andon, Rastreabilidade, Simulador). A pasta `rastreamento/` hoje só contém o `dev.md` — tudo será criado do zero.

Decisões confirmadas com você:
- **Stack:** Node.js + TypeScript (backend Express) + React/Vite (frontend).
- **Sem login:** tenant e operador escolhidos no header global; `usuarios.json` existe como dado (lista de operadores).
- **Andon:** polling a cada 2 s.
- **Genealogia:** ao aprovar na EST_02 o operador informa componente + lote; o simulador gera isso automaticamente.

## Estrutura do projeto
```
rastreamento/
├── package.json              # npm workspaces: server, web; script "dev" sobe os dois
├── data/                     # gerado pelo seed (ver dev.md §3)
│   ├── _system/tenants.json, usuarios.json
│   └── tenants/{tenant_alfa,tenant_beta}/estacoes.json, ordens_producao.json,
│                                          eventos_passagem.json, genealogia.json
├── server/src/
│   ├── domain/types.ts               # Tenant, Estacao, OrdemProducao, EventoPassagem, Genealogia
│   ├── repository/
│   │   ├── ITrackingRepository.ts    # interface genérica (todas as funções recebem tenantId)
│   │   └── JsonTrackingRepository.ts # lê/grava /data; mutex por arquivo + escrita atômica (tmp + rename)
│   ├── services/
│   │   ├── TrackingService.ts        # motor de regras (Poka-Yoke, bloqueio, WIP, eventos)
│   │   └── SimulatorService.ts       # carga de 20 peças
│   ├── middleware/tenant.ts          # resolve x-tenant-id (ou /t/:slug) e valida tenant ATIVO
│   ├── routes/*.ts                   # endpoints abaixo
│   ├── seed.ts                       # cria dados de exemplo para alfa e beta
│   └── index.ts
└── web/src/
    ├── context/AppContext.tsx        # tenant ativo, posto ativo, operador ativo (header)
    ├── api.ts                        # fetch que injeta x-tenant-id
    ├── components/Header.tsx
    └── pages/ Operador.tsx, Andon.tsx, Rastreabilidade.tsx, (Simulador = botão no Andon/Header)
```

## Backend — regras de negócio (TrackingService)
Só depende de `ITrackingRepository` → no futuro basta criar `MongoTrackingRepository`.

1. **Criar OP** (`POST /api/ordens`): nº de série único por tenant, modelo, lote → `status_atual = AGUARDANDO`, `estacao_atual_id = EST_01` (primeira do roteiro).
2. **Apontamento** (`POST /api/apontamentos` `{numero_serie, estacao_id, operador_id, resultado, parametros?, insumos?[]}`):
   - OP inexistente → 404.
   - `bloqueado = true` → 409 "Item bloqueado: <motivo>".
   - Já aprovado nesta estação → 409 (evita dupla passagem).
   - **Poka-Yoke:** se `ordem_sequencial = N > 1`, exige evento `APROVADO` na estação N‑1 em `eventos_passagem` → senão 422 **"Etapa obrigatória pendente: EST_XX"**.
   - Grava evento imutável (append-only, nunca editado) com `tempo_ciclo_segundos` = agora − último evento (ou valor do simulador).
   - `APROVADO`: avança `estacao_atual_id` para `proxima_estacao_padrao`; se `null` → `status_atual = FINALIZADO`. Status `EM_PRODUCAO` nas intermediárias.
   - `REPROVADO`: `bloqueado = true`, `status_atual = REFUGO`, `motivo_bloqueio` informado.
   - `insumos` (EST_02) → registros em `genealogia.json`.
3. **Consultas:** `GET /api/estacoes`, `GET /api/estacoes/:id/fila` (OPs não bloqueadas com `estacao_atual_id = id`), `GET /api/andon` (WIP por estação + finalizados + refugos), `GET /api/rastreabilidade/:numeroSerie` (OP + eventos ordenados + genealogia), `GET /api/tenants`, `GET /api/usuarios`.
4. **Simulador** (`POST /api/simulador/lote`): cria 20 OPs e as avança passando pelo mesmo `TrackingService` (as regras valem também para ele), com ~10% de reprovação aleatória e parada em estações variadas para o Andon ficar "vivo". Opção de execução gradual (um passo a cada ~300 ms em background) para ver as peças andando.
5. **Isolamento:** toda rota operacional passa pelo middleware de tenant; o repositório só acessa `data/tenants/{tenantId}/` (com validação do id contra `tenants.json` para evitar path traversal).

## Frontend — telas
- **Header global:** seletor de Tenant, Posto e Operador; navegação entre telas; botão "Simular lote (20 peças)".
- **Posto do Operador:** fila do posto (polling 2 s), campo nº de série + botão "Processar Próximo", botões **Aprovar** / **Reprovar/Refugo** (motivo obrigatório), campos de insumo quando o posto for EST_02, formulário "Nova OP" na EST_01. Banner verde (sucesso) ou vermelho (erro/bloqueio com a mensagem da API).
- **Andon:** colunas Kanban por estação (ordenadas por `ordem_sequencial`) com contagem WIP e cards dos itens + colunas Finalizados e Refugo; polling 2 s.
- **Rastreabilidade:** busca por nº de série → cabeçalho da OP + timeline (estação, resultado, operador, timestamp, tempo de ciclo, parâmetros) + insumos vinculados.

## Seed
`tenant_alfa` (roteiro do dev.md, 4 estações) e `tenant_beta` (roteiro diferente, ex. 3 estações) para provar o isolamento; alguns operadores por tenant em `usuarios.json`; a OP/evento/genealogia de exemplo do dev.md.

## Fora do escopo do MVP
Autenticação, desbloqueio/retrabalho de refugo, edição de roteiro pela UI, WebSocket, banco real.

## Verificação
1. `npm install && npm run seed && npm run dev` → API em :3001, web em :5173.
2. Testes automatizados (Vitest) do `TrackingService` com repositório em memória: Poka-Yoke rejeita pular etapa, refugo bloqueia, item bloqueado não aceita apontamento, aprovação final → FINALIZADO, isolamento entre tenants.
3. Manual: criar OP em alfa, tentar apontar direto na EST_03 → erro "Etapa obrigatória pendente: EST_02"; aprovar em sequência e conferir timeline; reprovar outro item e ver bloqueio; trocar para beta e confirmar que nada de alfa aparece; clicar "Simular lote" e ver o Andon atualizar sozinho; conferir os `.json` gravados em `data/`.
