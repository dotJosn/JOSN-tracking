# Relatório de conformidade — JOSN-rastreamento × `JOSN-rastreamento-draft.json`

**Data:** 2026-11-17 · **Escopo:** código em `server/` e `web/` comparado ao draft do Architect (salvo em 2026-10-30).
**Método:** leitura estática do código. Testes e app não foram executados para este relatório.

**Legenda:** ✅ conforme · ⚠️ parcial / divergência menor · ❌ ausente ou em conflito

---

## 1. Resumo executivo

| Área | Situação |
|---|---|
| Regras de negócio (1–16, 19) | ✅ Todas implementadas em `TrackingService` |
| Arquitetura (routes → services → repository, multi-tenant) | ✅ Conforme `service_definition` |
| Contrato HTTP (paths dos domínios) | ⚠️ Paths diferem do draft (plural, rotas próprias) |
| Busca reversa de genealogia (`GET /genealogia`) | ❌ Não existe |
| Auth OAuth2 (`authRequired: true`) | ❌ Sem autenticação (coerente com o MVP, em conflito com o campo) |
| MongoDB | ⚠️ Persistência em JSON; Mongo só previsto via `ITrackingRepository` |
| Testes unitários | ⚠️ 8 testes (vitest); sem medição de cobertura (meta: 70%) |
| Playwright, Postman, CI GitHub Actions | ❌ Ausentes (e o projeto não é um repositório Git) |
| Swagger | ✅ `/docs` com OpenAPI |
| Observabilidade (logs, métricas, Prometheus/Grafana) | ❌ Só `console.log/error` |
| Frontend: fluxos (Posto, Andon, Rastreabilidade, Simulação) | ✅ Implementados |
| Frontend: tema escuro, fonte Inter, telas Login/Home | ❌ Não seguem o draft (ver §6) |

**Conclusão:** o núcleo funcional (regras, isolamento por tenant, trilha append-only, telas operacionais) segue o draft. As divergências estão em três grupos: (a) itens não funcionais marcados no draft e não entregues (CI, Playwright, Postman, observabilidade, cobertura); (b) campos do draft que contradizem o próprio MVP (OAuth2, MongoDB, tema escuro, tela de login); (c) restos de template no JSON que precisam ser limpos.

---

## 2. Regras de negócio (`business_rules`)

| # | Regra | Onde | Status |
|---|---|---|---|
| 1 | Série única por tenant, repetível entre tenants | `criarOrdem` → 409 se existir no tenant; repositório particionado | ✅ |
| 2 | Nasce AGUARDANDO na 1ª estação; sem roteiro → erro | `criarOrdem` → 422 "Tenant sem roteiro…" | ✅ |
| 3 | Poka-Yoke (também na reprovação; exceto 1ª estação e não obrigatória) | `apontar`: `anterior && anterior.obrigatorio && !aprovadoEm` → 422 `Etapa obrigatória pendente: EST_XX` | ✅ Validado contra a trilha, não contra a projeção |
| 4 | Reprovado bloqueado para sempre | `ordem.bloqueado` → 409; não há rota de desbloqueio | ✅ |
| 5 | Finalizado não aceita nada | `status_atual === "FINALIZADO"` → 409 | ✅ |
| 6 | Não aprovar duas vezes na mesma estação | `aprovadoEm(estacao._id)` → 409 | ✅ |
| 7 | Reprovar exige motivo | 400 "Informe o motivo…" | ✅ |
| 8 | Montagem exige insumo na aprovação, não na reprovação | `registra_insumos && insumos.length === 0` só para APROVADO | ✅ |
| 9 | Aprovou → próxima estação ou FINALIZADO | `proxima_estacao_padrao` | ✅ |
| 10 | Reprovou → REFUGO, bloqueado, fica na estação, motivo com nº da estação | `motivo_bloqueio = "EST_XX: motivo"`, `estacao_atual_id` mantido | ✅ |
| 11 | Tempo de ciclo desde a passagem anterior, nunca negativo | `Math.max(0, …)` | ⚠️ O valor de `tempo_ciclo_segundos` enviado no corpo sobrescreve o cálculo sem validação: um cliente HTTP pode gravar valor negativo |
| 12 | Trilha imutável | Interface só tem `appendEvento` | ✅ |
| 13 | Isolamento entre empresas | `tenantId` em toda assinatura; diretório por tenant; teste de isolamento | ✅ |
| 14 | Empresa suspensa não opera | `resolveTenant` → 403 | ✅ |
| 15 | Fila: na estação, não bloqueado, não finalizado, FIFO | `fila()` ordena por `ultima_atualizacao` ascendente | ✅ |
| 16 | Genealogia só em aprovação, na estação, ignora insumo em branco | filtro + `if APROVADO` | ✅ |
| 19 | Andon: 20 mais recentes, total real | `total: lista.length, itens: slice(0, 20)` | ✅ |

**Observações:**
- A numeração do draft pula as regras 17 e 18. Vale confirmar se faltou alguma regra ou se é só numeração.
- Ordem de validação no código: resultado → operador → OP existe → estação existe → bloqueado → finalizado → já aprovado → Poka-Yoke → insumos → motivo. São 10 checagens, como diz o draft (“10 condições em ordem fixa”). O draft não lista a ordem esperada, então não dá para confirmar que é a mesma.
- O `operador_id` não é validado contra os usuários do tenant: qualquer string é aceita. Isso é coerente com “sem autenticação”, mas é mais fraco do que o necessário.

---

## 3. Domínios e endpoints

| Domínio (draft) | Endpoint no draft | Implementado | Status |
|---|---|---|---|
| usuario | `GET /usuario` | `GET /api/usuarios` | ⚠️ nome/plural |
| estacao | `GET /estacao` | `GET /api/estacoes` | ⚠️ nome/plural |
| estacao | `GET /estacao/{id}` | — | ❌ não existe busca por ID |
| estacao | fila (cadastrada como `GET /estacao/{id}`, duplicada) | `GET /api/estacoes/:id/fila` | ⚠️ path errado no draft |
| ordem | `GET /ordem`, `POST /ordem` | `GET/POST /api/ordens` | ⚠️ nome/plural |
| ordem | andon (cadastrado como `GET /ordem`, duplicado) | `GET /api/andon` | ⚠️ path errado no draft |
| apontamento | “Registra a passagem” como **GET** `/apontamento` | `POST /api/apontamentos` | ⚠️ método errado no draft; código correto |
| apontamento | `GET /apontamento/{id}` (rastreabilidade) | `GET /api/rastreabilidade/:numeroSerie` | ⚠️ path diferente |
| genealogia | `GET /genealogia` (busca reversa por lote) | — | ❌ **não implementado** |
| — | — | `GET /api/tenants`, `GET /api/simulador/status`, `POST /api/simulador/lote` | ℹ️ existem no código, faltam no draft |

**Campos dos modelos:**
- `EventoPassagem.parametros`: no draft é `array`, no código é `Record<string,string>` (objeto).
- `EventoPassagem.motivo`: no draft é um campo próprio; no código o motivo é gravado dentro de `parametros.motivo`.
- `EventoPassagem.insumos`: no draft é um campo do evento; no código os insumos vão só para a coleção `genealogia`, não para o evento.
- `tenant_id` e `_id`: existem no código e faltam no draft em `ordem`, `apontamento` e `genealogia`.
- `Tenant` (control plane) existe no código e não tem domínio no draft.
- O draft tem **um domínio vazio** (6º item de `domains`) e **uma integração vazia**. Precisam ser removidos.

---

## 4. Arquitetura e plataforma

| Item do draft | Implementado | Status |
|---|---|---|
| Monólito modular routes → services → repository, domain sem Express/fs | Sim | ✅ |
| `ITrackingRepository` com 13 métodos, todos com tenantId | 12 métodos; `listTenants` não recebe tenant (control plane) | ⚠️ contagem diverge do texto |
| Envelope `{"erro": "..."}`, códigos 400/403/404/409/422 | Sim, mais 500 genérico e 202 no simulador | ✅ |
| Header `x-tenant-id` obrigatório | Sim, mas também aceita `?tenant=` na query | ⚠️ não previsto |
| Simulador passa pelo `TrackingService` | Sim | ✅ |
| Polling de 2 s | `usePolling` | ✅ |
| `databaseType: mongodb` | JSON em `data/` | ⚠️ intencional no MVP; o campo deveria dizer “json (mongo futuro)” |
| `authType: oauth2`, `authRequired: true` | Sem autenticação | ❌ contradiz `business_description` (“Nenhum é autenticado no MVP”) |
| Lock em memória, instância única | Sim (risco conhecido no draft) | ✅ documentado |

---

## 5. Qualidade, testes, CI/CD e observabilidade

| Item | Draft | Encontrado | Status |
|---|---|---|---|
| Testes unitários | sim, cobertura mínima 70% | 8 testes vitest em `server/test/tracking.test.ts`; sem `--coverage`; nenhum teste no `web` | ⚠️ |
| Teste do texto literal do Poka-Yoke | “teste comparando o texto” | caso “Poka-Yoke rejeita pular etapa” | ✅ (texto exato não conferido linha a linha) |
| Testes E2E Playwright | sim | ausente | ❌ |
| Coleção Postman | sim | ausente | ❌ |
| Swagger | sim | `server/src/docs/openapi.ts` + `/docs` | ✅ |
| CI GitHub Actions (lint, SAST, dependências, segredos, imagem, quality gate) | sim | sem `.github/`, sem ESLint/Prettier, sem Dockerfile | ❌ |
| `qaSettings.framework: pytest` | — | projeto é Node/TS (vitest) | ⚠️ resto de template no draft |
| Logs, métricas, tracing, alertas, dashboards (Prometheus/Grafana) | sim | nada além de `console.*` | ❌ |
| Git | “primeiro item” de atenção | diretório ainda **não é repositório Git** | ❌ |
| Backup | apontado como risco | inexistente; `npm run seed` apaga `data/` | ❌ (risco conhecido) |
| CD (`continuous_deploy: false`) | desligado | — | ✅ coerente (`cdItems` estão preenchidos mesmo assim) |

---

## 6. Frontend

**Fluxos e componentes (`frontendTheme`):**

| Requisito | Status |
|---|---|
| Header com marca, 3 abas, seletores Tenant/Posto/Operador, botão de simulação | ✅ |
| Posto: fila com polling, Processar Próximo, Aprovar/Reprovar, Nova OP só na 1ª estação, insumos só na montagem | ✅ |
| Andon Kanban + Finalizados/Refugo + modal de detalhe | ✅ |
| Rastreabilidade com sugestões (`datalist`), timeline e genealogia | ✅ |
| Tokens de cor (`--header`, `--bg`, `--primary`, `--ok`, `--nok`…) | ✅ idênticos em `styles.css` |
| Largura máxima 1400px, modal máx. 760px | ✅ |
| `aria-live` nas faixas de feedback | ❌ não encontrado |
| Foco/focus trap no modal | ❌ não encontrado |
| Rótulos reais nos campos | ❌ só `placeholder` (Operador e Rastreabilidade) |
| Responsivo (`frontendResponsive: true`) | ⚠️ há `@media (max-width: 800px)`, mas o grid do posto continua `1fr 340px` |
| Confirmação antes de aprovar | ❌ não existe (risco apontado no próprio draft) |

**Campos do draft em conflito com a implementação e com o próprio `frontendTheme`:**
- `frontendUiThemeMode: dark` e `frontendFontColor: #E5E7EB`: o app usa tema claro (`--bg #f4f5f7`), que é o que a tabela de identidade visual descreve.
- `frontendFontFamily: Inter`: o app usa `system-ui`, como manda o `frontendTheme`.
- `frontendButtonColor #26a269` / `frontendButtonTextColor #5e5c64`: não foram aplicadas. O texto cinza sobre verde também tem contraste baixo para WCAG AA.
- `frontendUploadSupport: true`: não há upload em nenhuma tela.
- `frontendScreens`: as telas **Login** (`/login`, usuário/senha) e **Home** (menu “Criar Solução / Soluções / Health Inspector”) não existem. Elas parecem restos de template: contradizem “sem autenticação” e não têm relação com o domínio.

---

## 7. Restos de template no JSON

- `iacConfig` descreve outro projeto (`orders-platform`, gestão de pedidos, PostgreSQL, EKS, SQS, ERP korp, payment-gateway). `createIac: false`, mas o bloco induz a erro.
- `qaSettings.framework: pytest` não combina com Node.
- Domínio vazio e integração vazia.
- Endpoints duplicados com summary usado como path (`estacao`, `ordem`, `apontamento`).
- `moduleNotes` em branco: `code_quality`, `quality_assurance`, `frontend`, `devsecops`, `iac`, `observability`.

---

## 8. Recomendações (por prioridade)

1. **Iniciar o Git** (`git init`). Custo trivial; o próprio draft coloca como item nº 1.
2. **Corrigir o draft** para refletir o MVP: auth `none` (OAuth2 futuro), banco `json`, tema claro e `system-ui`, remover Login/Home, `iacConfig`, `pytest`, o domínio e a integração vazios, e alinhar paths e métodos aos reais (`POST /apontamentos` etc.).
3. **Implementar `GET /api/genealogia?lote=X`** (busca reversa para recall) e a tela correspondente. Os dados já existem; o esforço é baixo e o valor é alto.
4. **Validar `tempo_ciclo_segundos`** vindo do cliente (≥ 0, ou aceitar só do simulador) e validar `operador_id` contra os usuários do tenant.
5. **CI mínimo no GitHub Actions:** `tsc --noEmit`, ESLint/Prettier, `vitest --coverage` com gate de 70%, `npm audit` e varredura de segredos.
6. **Acessibilidade:** `aria-live` nas faixas, focus trap no modal, `<label>` nos inputs, grid do posto responsivo.
7. **Postman e Playwright:** gerar a coleção a partir do OpenAPI e escrever 1 E2E do fluxo principal (criar OP → aprovar até FINALIZADO → rastrear).
8. **Observabilidade básica:** log estruturado (pino) e `/metrics` com prom-client (latência, taxa de erro), seguindo o `obsMetricsSelected`.
