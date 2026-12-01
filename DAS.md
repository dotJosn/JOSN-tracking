# DAS — Documento de Arquitetura de Sistemas

**Sistema SaaS de Rastreamento de Linha de Produção (MES / WIP / Genealogia)**

| Campo | Conteúdo |
| --- | --- |
| **Projeto** | Rastreamento de Linha de Produção — plataforma SaaS multi-tenant (MES / WIP / Genealogia) |
| **Versão** | 1.0 |
| **Status** | Aprovado para a fase de protótipo (PoC/MVP) |
| **Responsável** | Gustavo — Arquitetura e Engenharia |
| **Data** | 29/10/2026 |

---

## Controle do documento

| Versão | Data | Autor | Alteração | Aprovador |
| --- | --- | --- | --- | --- |
| 0.1 | 15/10/2026 | Gustavo | Criação do documento a partir da especificação técnica `dev.md` | — |
| 0.2 | 19/10/2026 | Gustavo | Inclusão das visões de dados, integrações e segurança; registro dos ADR-001 a ADR-010 | — |
| 1.0 | 29/10/2026 | Gustavo | Alinhamento integral do documento ao código implementado (`server/`, `web/`, `data/`); versão aprovada para a PoC | Gustavo |

### Distribuição e classificação

- **Classificação:** Interno
- **Público-alvo:** Arquitetura, Engenharia, Produto, Qualidade, Operações
- **Repositório oficial:** `rastreamento/DAS.md` (versionado junto ao código-fonte)
- **Periodicidade de revisão:** por release — e obrigatoriamente antes da promoção do protótipo a ambiente compartilhado

> **Observação de escopo.** Este DAS descreve um **protótipo (PoC/MVP) executado em estação de trabalho local**. Para não induzir o leitor a erro, cada seção separa explicitamente **Estado atual (PoC)** de **Arquitetura alvo (produção)**. Seções sem implementação no protótipo são marcadas como *Não implementado na PoC* com o respectivo encaminhamento, em vez de descreverem controles inexistentes.

---

## Sumário

1. Objetivo e escopo do documento
2. Resumo executivo da arquitetura
3. Contexto de negócio e capacidades
4. Escopo da solução e contexto sistêmico
5. Premissas, restrições e dependências
6. Drivers e atributos de qualidade
7. Requisitos arquiteturalmente significativos (ASRs)
8. Princípios e padrões de arquitetura
9. Visão lógica da solução
10. Visão de dados
11. Visão de integrações e APIs
12. Visão de segurança e privacidade
13. Visão de infraestrutura e implantação
14. DevOps, CI/CD e estratégia de releases
15. Observabilidade e operação
16. Desempenho, escalabilidade e capacidade
17. Disponibilidade, resiliência e continuidade
18. Qualidade, testes e validação arquitetural
19. Decisões arquiteturais (ADRs)
20. Riscos técnicos, débitos e trade-offs
21. Custos e FinOps
22. Governança, ownership e modelo operacional
23. Roadmap e arquitetura alvo
24. Rastreabilidade e referências
- Anexos — modelos reutilizáveis (A.1 a A.7)
- Glossário

---

## 1. Objetivo e escopo do documento

### 1.1 Objetivo

Este DAS formaliza a arquitetura do **Sistema SaaS de Rastreamento de Linha de Produção**, um protótipo 100% digital de MES (*Manufacturing Execution System*) que controla a execução da linha, o inventário em processo (WIP) e a genealogia de insumos de forma isolada por cliente (*tenant*).

O documento registra, de forma rastreável:

- a decomposição lógica da solução e a responsabilidade de cada componente;
- o modelo de dados orientado a documentos e o seu particionamento por tenant;
- as decisões arquiteturais que condicionam a evolução (ADR-001 a ADR-010);
- os requisitos arquiteturalmente significativos e como são verificados;
- os riscos e débitos técnicos conscientemente assumidos na PoC.

### 1.2 Cobertura

| Dimensão | Cobertura |
| --- | --- |
| Sistema | API de rastreamento (`server/`), aplicação web (`web/`) e repositório de dados em arquivos (`data/`) |
| Domínio | Execução de linha, rastreabilidade unitária, genealogia de insumos, WIP |
| Ambientes | **Desenvolvimento local** (único ambiente existente). Homologação e produção estão descritas apenas como arquitetura alvo (§13, §23) |
| Tenants | `tenant_alfa` (roteiro de 4 estações) e `tenant_beta` (roteiro de 3 estações) |

### 1.3 Fora de escopo deste documento

- Arquitetura interna de sistemas de terceiros (ERP, WMS, PLM) — não há integração no MVP.
- Projeto visual e guia de estilo da interface.
- Arquitetura de dispositivos de piso de fábrica (coletores, RFID, PLC, sensores): a premissa do projeto é a **ausência de periféricos físicos** (§5).
- Detalhamento contratual dos endpoints em OpenAPI — deliberadamente delegado a um artefato próprio (`openapi.yaml`, pendência **DEC-005** do RFS).

### 1.4 Relação com outros documentos

| Documento | Papel | Local |
| --- | --- | --- |
| `dev.md` | Especificação técnica de origem: premissas, schemas NoSQL e regras de negócio | repositório |
| `PLANO.md` | Plano de implementação e decisões de stack acordadas | repositório |
| `RFS.md` | Requisitos funcionais, regras de negócio e critérios de aceite | repositório |
| `README.md` | Instruções de execução | repositório |
| `openapi.yaml` | Contrato de API (**a produzir**) | pendente |

---

## 2. Resumo executivo da arquitetura

### 2.1 Problema

O controle de execução de linhas de montagem em pequenas e médias indústrias costuma ser feito em papel ou planilhas. As consequências são conhecidas: não há como provar que um produto cumpriu todas as etapas obrigatórias, peças com defeito seguem avançando na linha, o WIP não é visível em tempo real e, diante de um recall, não é possível responder *quais produtos receberam o lote de componente X*.

### 2.2 Solução

Uma plataforma SaaS multi-tenant composta por:

- um **motor de rastreamento** (`TrackingService`) que valida cada apontamento contra o roteiro da linha (*Poka-Yoke* de sequência), bloqueia itens refugados e grava uma trilha de eventos imutável;
- uma **trilha de auditoria append-only** (`eventos_passagem`) que é a fonte da verdade, com o estado consolidado do item (`ordens_producao`) atuando como projeção de leitura;
- quatro superfícies de uso na web: **Posto do Operador**, **Andon** (torre de controle Kanban), **Rastreabilidade/Genealogia** e **Simulador de Linha**;
- isolamento de dados por tenant desde a camada de persistência (um diretório por tenant), não apenas por filtro de consulta.

### 2.3 Componentes e tecnologias estruturantes

| Camada | Tecnologia | Observação |
| --- | --- | --- |
| Aplicação web (SPA) | React 18.3 + Vite 6 + TypeScript 5.7 | `web/` — porta 5173, proxy `/api` → 3001 |
| API HTTP | Node.js (ES2022, ESM) + Express 4.21 + TypeScript | `server/` — porta 3001, executada via `tsx` |
| Regras de negócio | TypeScript puro, sem dependência de framework | `TrackingService`, `SimulatorService` |
| Persistência | Arquivos `.json` em disco, modelados como coleções de documentos | `JsonTrackingRepository` sobre `data/` |
| Testes | Vitest 2.1 | `server/test/tracking.test.ts` — 8 casos |

### 2.4 Decisões arquiteturais mais relevantes

| ADR | Decisão | Por que importa |
| --- | --- | --- |
| ADR-001 | Persistência em arquivos JSON com modelagem de documentos | Permite a PoC sem infraestrutura, preservando o modelo NoSQL de destino |
| ADR-002 | **Repository Pattern** com a interface `ITrackingRepository` | A migração para MongoDB/DynamoDB não toca nenhuma regra de negócio |
| ADR-003 | Eventos append-only + projeção consolidada | Garante rastreabilidade auditável e imutável |
| ADR-004 | Resolução de tenant por header `x-tenant-id` | Mantém o front desacoplado de domínios/subdomínios |
| ADR-005 | Andon por *polling* de 2 s | Entrega "tempo real" percebido sem o custo de WebSocket |
| ADR-006 | Ausência de autenticação no MVP | Débito consciente e **bloqueante para produção** (RSK-002) |

### 2.5 Principais riscos, restrições e dependências

- **Concorrência limitada a um processo.** A serialização de escritas é um *mutex em memória*; dois processos Node sobre o mesmo `data/` podem perder documentos (**RSK-001**).
- **Sem autenticação.** Qualquer chamador que informe um `x-tenant-id` válido acessa aquele tenant (**RSK-002**).
- **Custo de leitura linear.** Toda consulta carrega e desserializa a coleção inteira (**RSK-003**).
- **Refugo é terminal.** Não há retrabalho nem desbloqueio no MVP (**RSK-005**).

### 2.6 Estado atual e evolução esperada

O protótipo está **funcional e verificado**: 8 testes automatizados cobrem as regras críticas, e a base semeada contém 41 ordens, 129 eventos e 78 vínculos de genealogia no `tenant_alfa`. A evolução prevista (§23) é, em ordem: contrato OpenAPI → autenticação/autorização → `MongoTrackingRepository` → containerização e CI/CD → observabilidade.

---

## 3. Contexto de negócio e capacidades

### 3.1 Objetivos de negócio

| ID | Objetivo | Como a arquitetura suporta |
| --- | --- | --- |
| OBJ-01 | Impedir que produtos avancem sem cumprir etapas obrigatórias | Poka-Yoke de sequência no `TrackingService` (RN-003) |
| OBJ-02 | Conter refugo na própria estação onde foi detectado | Bloqueio do documento da OP no apontamento `REPROVADO` (RN-004) |
| OBJ-03 | Dar visibilidade imediata do WIP à supervisão | Andon com WIP por estação e atualização a cada 2 s |
| OBJ-04 | Responder a recall em minutos | Genealogia pai→insumo persistida por estação |
| OBJ-05 | Atender múltiplos clientes na mesma plataforma | Isolamento físico por diretório de tenant |
| OBJ-06 | Comprovar conformidade de processo em auditoria | Trilha de eventos imutável com operador, horário e parâmetros |

### 3.2 Capacidades suportadas

1. **Cadastro de roteiro de produção** — estações ordenadas, com obrigatoriedade e próxima estação padrão.
2. **Abertura de ordem de produção (OP)** — identificação unitária por número de série.
3. **Apontamento de passagem** — aprovação ou reprovação por estação, com operador e parâmetros de processo.
4. **Controle de WIP** — fila por posto e contagem por estação.
5. **Genealogia de insumos** — vínculo entre produto-pai e lote/série do componente consumido.
6. **Rastreabilidade unitária** — linha de tempo completa do item.
7. **Simulação de linha** — geração e avanço automático de lotes para demonstração e teste de carga funcional.

### 3.3 Processos impactados

| Processo | Antes | Depois |
| --- | --- | --- |
| Liberação de etapa | Conferência visual pelo operador | Validação automática da etapa anterior pela API |
| Tratamento de não conformidade | Etiqueta física, item segue na linha | Item bloqueado no sistema; nenhum apontamento é aceito |
| Apuração de WIP | Contagem manual por turno | Painel Andon atualizado a cada 2 s |
| Investigação de qualidade | Busca em arquivos de papel | Consulta por número de série com linha de tempo e insumos |

### 3.4 Perfis de usuários e partes interessadas

| Perfil | Interesse | Superfície principal |
| --- | --- | --- |
| Operador de produção | Processar a fila do seu posto com feedback imediato | Posto do Operador |
| Gestor / supervisor de linha | Ver gargalos, WIP, finalizados e refugos | Andon |
| Analista de qualidade | Investigar um item e seus insumos | Rastreabilidade e Genealogia |
| Administrador SaaS | Cadastrar tenants e usuários | `data/_system/` (via *seed*) |
| Auditoria | Comprovar cumprimento do roteiro | Trilha de eventos |

### 3.5 Indicadores de sucesso relevantes para a arquitetura

| Indicador | Meta na PoC | Método |
| --- | --- | --- |
| Tentativas de salto de etapa rejeitadas | 100 % | Teste automatizado CT-002 |
| Apontamentos aceitos em item refugado | 0 | Teste automatizado CT-005 |
| Vazamento de dados entre tenants | 0 | Teste automatizado CT-006 |
| Latência percebida do apontamento | < 300 ms (p95, local) | Medição manual em `POST /api/apontamentos` |
| Atraso de atualização do Andon | ≤ 2 s + latência da chamada | Intervalo de *polling* em `usePolling` |
| Perda de documentos sob concorrência | 0 em 30 escritas simultâneas | Teste automatizado CT-007 |

---

## 4. Escopo da solução e contexto sistêmico

### 4.1 Diagrama de contexto (C4 — Nível 1)

```
         ┌───────────────┐   ┌───────────────┐   ┌───────────────┐   ┌───────────────┐
         │   Operador    │   │    Gestor /   │   │   Analista    │   │  Admin SaaS   │
         │  de Produção  │   │   Supervisor  │   │  de Qualidade │   │(control plane)│
         └───────┬───────┘   └───────┬───────┘   └───────┬───────┘   └───────┬───────┘
                 │ apontamentos      │ monitora WIP      │ investiga         │ cadastra
                 │ (HTTP/JSON)       │ (HTTP/JSON)       │ (HTTP/JSON)       │ tenants (seed)
                 ▼                   ▼                   ▼                   ▼
    ╔════════════════════════════════════════════════════════════════════════════════╗
    ║                 SISTEMA DE RASTREAMENTO DE LINHA (escopo deste DAS)            ║
    ║                                                                                ║
    ║    SPA React (web:5173)  ──── /api (proxy Vite) ────►  API Express (:3001)     ║
    ║                                                              │                 ║
    ║                                                              ▼                 ║
    ║                                          Arquivos JSON em ./data (coleções)    ║
    ╚════════════════════════════════════════════════════════════════════════════════╝
                 ▲
                 │ gera e avança lotes pelas MESMAS regras de negócio
         ┌───────┴────────┐
         │  Simulador de  │   ator sistêmico interno (SimulatorService)
         │     Linha      │   substitui coletores e sensores físicos
         └────────────────┘

    Sistemas externos: NENHUM no MVP (sem ERP, WMS, PLM, IdP ou broker de mensagens).
```

### 4.2 Fronteira do sistema

**Dentro da fronteira:** SPA, API HTTP, motor de regras, simulador, repositório de arquivos, dados de *seed*.

**Fora da fronteira:** autenticação corporativa, ERP/MRP, etiquetagem e impressão, coleta automática de dados de máquina, BI.

### 4.3 Atores humanos

Operador de produção, gestor/supervisor, analista de qualidade e administrador SaaS — detalhados no RFS §4. **Nenhum deles é autenticado no MVP**: a identidade do operador é um valor selecionado no cabeçalho da SPA e enviado como `operador_id`, declarativo e não verificado (ADR-006, RSK-002).

### 4.4 Atores sistêmicos

| Ator | Natureza | Interface |
| --- | --- | --- |
| Simulador de Linha | Interno, server-side | `POST /api/simulador/lote` → executa via `TrackingService` |
| Script de *seed* | Interno, linha de comando | `npm run seed` → escreve diretamente em `data/` |

### 4.5 Entradas, saídas e fluxos principais

| Fluxo | Entrada | Processamento | Saída |
| --- | --- | --- | --- |
| F1 — Abertura de OP | `numero_serie`, `modelo`, `lote` | Valida unicidade e posiciona na 1ª estação | Documento de OP em `AGUARDANDO` |
| F2 — Apontamento | `numero_serie`, `estacao_id`, `operador_id`, `resultado`, `parametros?`, `insumos?` | Poka-Yoke, bloqueio, cálculo de ciclo, gravação de evento, atualização da projeção | Evento + OP atualizada + registros de genealogia |
| F3 — Andon | `x-tenant-id` | Agrega ordens por estação | Colunas com WIP, finalizados, refugos |
| F4 — Rastreabilidade | `numero_serie` | Junta OP + eventos + genealogia + nomes | Linha de tempo enriquecida |
| F5 — Simulação | `quantidade` | Cria N OPs e as avança em *background* | `202 Accepted` com identificador do lote |

### 4.6 Protocolos de integração

Um único protocolo: **HTTP/1.1 com corpo JSON** (`Content-Type: application/json`), sem TLS no ambiente local. Não há mensageria, arquivos em lote, SOAP, gRPC ou GraphQL.

### 4.7 Responsabilidades que **não** pertencem à solução

- Autenticar e autorizar usuários (delegado a um IdP na arquitetura alvo).
- Decidir o retrabalho de um item refugado (processo humano; o sistema apenas bloqueia).
- Garantir durabilidade de nível empresarial dos dados (responsabilidade do banco gerenciado na arquitetura alvo).

---

## 5. Premissas, restrições e dependências

### 5.1 Premissas

| ID | Premissa | Consequência se deixar de valer |
| --- | --- | --- |
| PRE-01 | **Não existem periféricos físicos.** Toda entrada de dado vem de tela web ou do simulador | Seria necessária uma camada de ingestão (fila, *gateway* de dispositivos) e o modelo de evento ganharia origem/dispositivo |
| PRE-02 | A modelagem é **orientada a documentos**, espelhando MongoDB/DynamoDB | Um modelo relacional exigiria reescrever o repositório e revisar a normalização |
| PRE-03 | O protótipo roda em **uma única máquina e um único processo** de API | Invalida o mecanismo de *lock* em memória (RSK-001) e exige banco transacional |
| PRE-04 | O roteiro de produção é **linear** (estação N → N+1), sem desvios ou paralelismo | Poka-Yoke e `proxima_estacao_padrao` precisariam suportar grafo, não lista |
| PRE-05 | O volume da PoC é de **centenas de documentos por tenant** | Leitura integral da coleção deixa de ser aceitável (RSK-003) |
| PRE-06 | Os dados do protótipo são **sintéticos**, sem informação pessoal real | Passariam a valer requisitos de LGPD (§12.9) |
| PRE-07 | Uma OP pertence a **um único tenant** e nunca transita entre tenants | Quebraria o particionamento físico por diretório |

### 5.2 Restrições

| ID | Restrição | Origem |
| --- | --- | --- |
| RES-01 | Persistência obrigatoriamente em arquivos `.json` no protótipo | `dev.md` §1.2 |
| RES-02 | Regras de negócio não podem depender da tecnologia de persistência | `dev.md` §5.3 (Repository Pattern) |
| RES-03 | Multi-tenancy nativo, com isolamento de dados e de visualização | `dev.md` §1.3 |
| RES-04 | Eventos de passagem são **imutáveis** (append-only, nunca editados) | `dev.md` §4.D |
| RES-05 | Mensagem de erro de sequência padronizada: `Etapa obrigatória pendente: EST_XX` | `dev.md` §5.1 |
| RES-06 | Stack Node.js + TypeScript no backend e React/Vite no frontend | `PLANO.md` |
| RES-07 | Sem autenticação no MVP; tenant, posto e operador escolhidos no cabeçalho | `PLANO.md` |
| RES-08 | Atualização do Andon por *polling* de 2 s | `PLANO.md` |
| RES-09 | Sem licenças pagas: todas as dependências são MIT/BSD/Apache-2.0 | Decisão de projeto |

### 5.3 Dependências

| Tipo | Dependência | Versão | Criticidade |
| --- | --- | --- | --- |
| Runtime | Node.js com suporte a ESM e *top-level await* | ≥ 20 (validado em v24.13.0) | Alta |
| Backend | `express` | ^4.21.2 | Alta |
| Backend | `cors` | ^2.8.5 | Média |
| Backend (dev) | `tsx`, `typescript`, `vitest`, `@types/*` | ^4.19 / ^5.7 / ^2.1 | Média |
| Frontend | `react`, `react-dom` | ^18.3.1 | Alta |
| Frontend (dev) | `vite`, `@vitejs/plugin-react`, `typescript` | ^6.0.3 / ^4.3.4 / ^5.7 | Média |
| Orquestração | `concurrently` (sobe API e web juntos) | ^9.1.0 | Baixa |
| Sistema de arquivos | POSIX com `rename()` atômico no mesmo *filesystem* | — | **Alta** (base da escrita atômica) |

> `fs.rename()` só é atômico dentro do mesmo sistema de arquivos. O arquivo temporário é criado no **mesmo diretório** do destino exatamente para preservar essa garantia.

### 5.4 Prazos, janelas e orçamento

Protótipo acadêmico/demonstrativo sem janela de implantação nem orçamento de infraestrutura: a execução é local e o custo de nuvem é zero (§21).

---

## 6. Drivers e atributos de qualidade

### 6.1 Priorização

| Prioridade | Atributo | Justificativa |
| --- | --- | --- |
| **1 — Crítico** | **Integridade e auditabilidade dos dados** | Um evento perdido ou alterado destrói o valor do sistema: a rastreabilidade deixa de ser prova |
| **1 — Crítico** | **Isolamento multi-tenant** | Vazamento entre clientes é falha inaceitável em SaaS |
| **1 — Crítico** | **Manutenibilidade / portabilidade da persistência** | A troca de JSON por NoSQL é um requisito explícito do projeto |
| **2 — Alto** | **Desempenho percebido no apontamento** | O operador não pode esperar: o posto é o gargalo da linha |
| **2 — Alto** | **Observabilidade do processo (WIP)** | É o valor central entregue ao gestor |
| **3 — Médio** | **Usabilidade sob erro** | O operador precisa entender *por que* um apontamento foi recusado |
| **3 — Médio** | **Testabilidade** | As regras de negócio precisam ser verificáveis sem infraestrutura |
| **4 — Baixo (PoC)** | Disponibilidade, escalabilidade horizontal, segurança perimetral, custo | Deliberadamente postergados; são bloqueantes para produção |

### 6.2 Cenários mensuráveis dos atributos críticos

| Atributo | Cenário | Resposta esperada | Verificação |
| --- | --- | --- | --- |
| Integridade | 30 ordens são criadas simultaneamente no mesmo tenant | As 30 persistem; nenhuma escrita sobrescreve a outra | CT-007 (`serializa escritas concorrentes sem perder documentos`) |
| Integridade | O processo é interrompido durante uma gravação | O arquivo anterior permanece íntegro (escrita em `.tmp` + `rename`) | Inspeção de `writeAtomic` |
| Imutabilidade | Um apontamento é registrado | Nenhum evento anterior é alterado; só há `append` | `ITrackingRepository` não expõe `updateEvento`/`deleteEvento` |
| Isolamento | `tenant_b` consulta uma série que existe apenas em `tenant_a` | `404` e WIP zero | CT-006 (`isola dados entre tenants`) |
| Isolamento | Um chamador envia `x-tenant-id: ../_system` | Erro `tenant_id inválido` antes de qualquer acesso a disco | CT-008 (`rejeita tenant_id com path traversal`) |
| Portabilidade | É criado um `MongoTrackingRepository` | Nenhuma linha de `TrackingService` muda | `TrackingService` depende apenas da interface |
| Desempenho | Apontamento com até 1.000 eventos no tenant | p95 < 300 ms em ambiente local | Medição manual |

### 6.3 Trade-offs conhecidos

| Trade-off | Ganho | Custo aceito |
| --- | --- | --- |
| Arquivos JSON em vez de banco real | Zero infraestrutura; dados inspecionáveis a olho nu | Sem transações, sem índices, sem concorrência multi-processo |
| *Polling* em vez de WebSocket | Simplicidade, sem estado de conexão | Até 2 s de atraso e N requisições por cliente por minuto |
| Projeção consolidada ao lado dos eventos | Leitura O(1) do estado atual do item | Duas fontes a manter coerentes na mesma operação |
| Sem autenticação | Velocidade de demonstração do fluxo fabril | Sistema inutilizável fora de ambiente controlado |
| Validação de regras apenas no servidor | Uma única fonte de verdade | *Round-trip* de rede para cada recusa |

---

## 7. Requisitos arquiteturalmente significativos (ASRs)

| ID | Requisito | Fonte | Prioridade | Impacto arquitetural | Decisão / componente | Critério verificável |
| --- | --- | --- | --- | --- | --- | --- |
| ASR-001 | As regras de negócio não podem depender da tecnologia de persistência | `dev.md` §5.3 | Alta | Define a inversão de dependência de todo o backend | ADR-002; `ITrackingRepository` | `TrackingService` só importa a interface; os testes a substituem sem alterar regras |
| ASR-002 | Nenhum apontamento é aceito na etapa N sem aprovação na etapa N−1 obrigatória | `dev.md` §5.1 | Alta | Obriga a consulta ao histórico de eventos antes de cada escrita | RN-003 em `TrackingService.apontar` | CT-002 rejeita com `422` e mensagem padronizada |
| ASR-003 | Item reprovado é bloqueado para qualquer novo apontamento | `dev.md` §5.2 | Alta | Exige campo de bloqueio na projeção e verificação prévia | RN-004; `bloqueado`/`motivo_bloqueio` | CT-005: `409 Item bloqueado: <motivo>` |
| ASR-004 | A trilha de eventos é imutável | `dev.md` §4.D | Alta | Proíbe operações de atualização/exclusão de evento no contrato do repositório | ADR-003; `appendEvento` | A interface não expõe mutação de evento |
| ASR-005 | Dados operacionais são isolados por tenant | `dev.md` §1.3 | Alta | Particionamento físico: um diretório por tenant; `tenantId` em toda assinatura | ADR-010; `tenantFile()` | CT-006 e CT-008 |
| ASR-006 | O `tenant_id` recebido não pode permitir travessia de diretório | Segurança | Alta | Validação por *allowlist* antes de compor qualquer caminho | `/^[a-z0-9_-]+$/i` em `JsonTrackingRepository` | CT-008 |
| ASR-007 | Apenas tenants `ATIVO` operam | Negócio (SaaS) | Média | Middleware obrigatório antes de qualquer rota operacional | `resolveTenant` | `403` para tenant suspenso |
| ASR-008 | Escritas concorrentes não podem perder documentos | Integridade | Alta | Serialização por arquivo + escrita atômica | ADR-007; `mutate` + `writeAtomic` | CT-007 (30 escritas simultâneas) |
| ASR-009 | O número de série é único por tenant | `dev.md` §4.C | Alta | Verificação na regra **e** na persistência | RN-001 | CT-001 rejeita duplicata com `409` |
| ASR-010 | O Andon reflete o estado da linha com atraso máximo de 2 s | `dev.md` §6 | Média | Determina *polling* em vez de WebSocket e endpoint agregado | ADR-005; `GET /api/andon` | `usePolling(..., 2000)` |
| ASR-011 | O simulador deve respeitar as mesmas regras do operador humano | `PLANO.md` | Média | Proíbe acesso direto do simulador ao repositório para escrita de evento | `SimulatorService` → `TrackingService.apontar` | Rejeições do simulador são registradas em log |
| ASR-012 | Estações marcadas com `registra_insumos` exigem genealogia na aprovação | `dev.md` §4.E | Média | Acopla a gravação de genealogia à mesma operação de apontamento | RN-008 | CT-003 rejeita com `400` sem insumo |
| ASR-013 | A persistência deve ser legível e inspecionável para fins didáticos | `dev.md` §1.2 | Baixa | JSON formatado com indentação de 2 espaços | `JSON.stringify(docs, null, 2)` | Inspeção dos arquivos em `data/` |

---

## 8. Princípios e padrões de arquitetura

### 8.1 Princípios adotados

| Princípio | Aplicação concreta neste sistema |
| --- | --- |
| **Dependency inversion / Ports & Adapters** | `TrackingService` (domínio) depende de `ITrackingRepository` (porta); `JsonTrackingRepository` é o adaptador. A troca de persistência é um ponto único: `server/src/index.ts` |
| **Domínio independente de framework** | Nenhum arquivo de `domain/` ou `services/` importa Express ou `fs` |
| **Fonte da verdade única e append-only** | O estado é derivado dos eventos; a projeção existe por desempenho, não por autoridade |
| **Fail fast com erro de negócio tipado** | `BusinessError(status, mensagem)` carrega o código HTTP; o tratador central traduz, sem `try/catch` espalhado nas rotas |
| **Multi-tenancy explícito na assinatura** | Toda função do repositório recebe `tenantId`; é impossível esquecer o filtro |
| **Validação no servidor é a autoridade** | A SPA replica apenas conveniências de UX; nenhuma regra existe só no cliente |
| **Mensagens de erro acionáveis** | A API devolve `{"erro": "..."}` em linguagem de operador, exibido sem tradução na tela |
| **Dados determinísticos de demonstração** | O *seed* usa PRNG com semente fixa (`mulberry32(2026)`): a mesma base a cada execução |
| **API-first (parcial)** | A API é consumível independentemente da SPA, mas o contrato OpenAPI ainda é pendência (DEC-005) |
| *Security-by-design* | **Não atendido na PoC.** Há apenas controles pontuais (anti-traversal, validação de tenant). Autenticação é pré-requisito de produção |
| *Observability-by-default* | **Não atendido na PoC.** Apenas `console.*` (§15) |
| *Infrastructure-as-code* | **Não atendido na PoC.** Não há infraestrutura provisionada (§13) |

### 8.2 Padrões arquiteturais

- **Monólito modular** com fronteiras internas explícitas: `domain` → `services` → `repository`, `routes` e `middleware` nas bordas (ADR-008).
- **Repository Pattern** (ADR-002).
- **Event Sourcing parcial com CQRS leve** (ADR-003): escrita gera evento; leitura usa a projeção.
- **Middleware chain** para preocupações transversais (CORS, parse JSON, resolução de tenant, tratamento de erro).
- **Guard clauses** como estilo de validação em `apontar()`: cada regra é uma condição que interrompe com `BusinessError`.
- **Atomic file write** (`tmp` + `rename`) e **promise chain lock** por arquivo (ADR-007).

### 8.3 Tecnologias homologadas e restritas

| Status | Tecnologias |
| --- | --- |
| Homologadas | Node.js LTS, TypeScript `strict`, Express 4, React 18, Vite, Vitest |
| Previstas para a arquitetura alvo | MongoDB (ou DynamoDB), Docker, OpenAPI 3.1, OpenTelemetry |
| Restritas | Qualquer ORM relacional (contraria PRE-02); bibliotecas com licença copyleft forte; dependências que exijam binário nativo compilado |
| Proibidas na PoC | Gravação direta em `data/` por qualquer componente que não seja `JsonTrackingRepository` ou `seed.ts` |

### 8.4 Versionamento, compatibilidade e depreciação

- **Código:** versionamento semântico do protótipo; `0.x` enquanto a API puder quebrar.
- **API:** sem prefixo de versão hoje (`/api/...`). A arquitetura alvo adota `/api/v1/...` antes do primeiro consumidor externo.
- **Dados:** os documentos não têm campo de versão de schema. A introdução de `schema_version` é pré-requisito da migração para MongoDB (§23, fase 3).
- **Compatibilidade:** campos opcionais (como `registra_insumos`) são a forma preferida de evoluir o schema sem migração destrutiva.
- **Depreciação:** `?tenant=` na *query string* é alternativa de conveniência ao header `x-tenant-id` e deve ser removida antes de produção (facilita vazamento de identificador em logs e histórico de navegador).

---

## 9. Visão lógica da solução

### 9.1 Diagrama de contêineres (C4 — Nível 2)

```
┌──────────────────────────────── Navegador do usuário ─────────────────────────────────┐
│  SPA "Rastreamento"  —  React 18 + Vite  (http://localhost:5173)                      │
│                                                                                       │
│   AppProvider (contexto global: tenantId · estacaoId · operadorId)                    │
│        │                                                                              │
│        ├── Header ............. seletores + botão "Simular lote (20)"                 │
│        ├── Operador ........... fila do posto · apontamento · insumos · nova OP       │
│        ├── Andon .............. Kanban por estação + modal de detalhe                 │
│        ├── Rastreabilidade .... busca por série                                       │
│        ├── DetalheProduto ..... resumo + timeline + genealogia (reutilizado)          │
│        ├── usePolling ......... refetch a cada 2 s                                    │
│        └── api.ts ............. fetch com x-tenant-id; {erro} → Error                 │
└──────────────────────────────────────┬────────────────────────────────────────────────┘
                                       │ HTTP/JSON  (proxy Vite /api → :3001)
┌──────────────────────────────────────▼────────────────────────────────────────────────┐
│  API "server"  —  Node.js + Express 4  (http://localhost:3001)                        │
│                                                                                       │
│   index.ts ......... composition root: instancia repo → tracking → simulador          │
│   middlewares ...... cors() · express.json() · resolveTenant(repo)                    │
│   routes/api.ts .... 11 endpoints + tratador central de erro (BusinessError → status) │
│        │                                                                              │
│        ├──► TrackingService ... MOTOR DE REGRAS (Poka-Yoke, bloqueio, WIP, eventos)   │
│        └──► SimulatorService .. gera lotes e avança peças chamando TrackingService    │
│                     │                                                                 │
│                     ▼  (depende apenas da interface)                                  │
│              ITrackingRepository                                                      │
│                     ▲                                                                 │
│        ┌────────────┴─────────────┐                                                   │
│   JsonTrackingRepository     [MongoTrackingRepository — futuro, não implementado]     │
│    lock por arquivo + escrita atômica                                                 │
└──────────────────────────────────────┬────────────────────────────────────────────────┘
                                       │ fs (leitura/escrita de arquivos)
┌──────────────────────────────────────▼────────────────────────────────────────────────┐
│  ./data  —  coleções de documentos JSON                                               │
│     _system/{tenants,usuarios}.json          tenants/{tenant_id}/{4 coleções}.json    │
└───────────────────────────────────────────────────────────────────────────────────────┘
```

### 9.2 Catálogo de componentes e responsabilidades

| Componente | Arquivo | Responsabilidade | Não é responsável por |
| --- | --- | --- | --- |
| `domain/types.ts` | `server/src/domain/types.ts` | Tipos do domínio (`Tenant`, `Usuario`, `Estacao`, `OrdemProducao`, `EventoPassagem`, `Genealogia`) e `BusinessError` | Validação, persistência |
| `ITrackingRepository` | `server/src/repository/` | Contrato de persistência particionado por `tenantId` | Regras de negócio |
| `JsonTrackingRepository` | `server/src/repository/` | Ler/gravar coleções JSON, serializar escritas, escrita atômica, validar `tenant_id` | Decidir se uma operação é permitida |
| `TrackingService` | `server/src/services/` | **Todas** as regras: Poka-Yoke, bloqueio, transição de status, cálculo de ciclo, genealogia, agregação do Andon, montagem da rastreabilidade | HTTP, formato de arquivo |
| `SimulatorService` | `server/src/services/` | Criar N peças, sortear operador/refugo/insumo e avançar em *background* a cada 300 ms; controlar execução única por tenant | Burlar regras de negócio |
| `resolveTenant` | `server/src/middleware/tenant.ts` | Extrair `x-tenant-id` (ou `?tenant=`), verificar existência e status `ATIVO`, publicar `req.tenantId` | Autenticar o usuário |
| `apiRouter` | `server/src/routes/api.ts` | Mapear HTTP ↔ serviços; `h()` padroniza `then(res.json)/catch(next)`; tradutor central de erro | Lógica de domínio |
| `index.ts` | `server/src/index.ts` | *Composition root* e porta única de troca de persistência; lê `DATA_DIR` e `PORT` | — |
| `seed.ts` | `server/src/seed.ts` | Recriar `data/` com base determinística (2 tenants, 6 usuários, 41+21 ordens, 129+35 eventos, 78+10 genealogias) | Ser usado em produção |
| `AppContext` | `web/src/context/` | Estado global de tenant/posto/operador; recarrega roteiro e operadores na troca de tenant | Chamadas de domínio |
| `api.ts` (web) | `web/src/api.ts` | Injetar `x-tenant-id`, converter `{erro}` em `Error` | Decidir regras |
| `usePolling` | `web/src/usePolling.ts` | *Refetch* periódico (2 s) com controle de erro e `refresh()` manual | — |
| `Operador` | `web/src/pages/` | Fila, apontamento, insumos, nova OP, faixa de feedback verde/vermelha | Validar regras de sequência |
| `Andon` | `web/src/pages/` | Kanban por estação + colunas Finalizados/Refugo + modal de detalhe | Agregar dados (vem do servidor) |
| `Rastreabilidade` | `web/src/pages/` | Busca por série com `datalist` de sugestões | Renderizar o detalhe (delegado) |
| `DetalheProduto` | `web/src/components/` | Resumo, linha de tempo e tabela de genealogia; reutilizado na página e no modal | Buscar lista de ordens |

### 9.3 Interfaces entre componentes

| Origem → Destino | Interface | Natureza |
| --- | --- | --- |
| SPA → API | HTTP/JSON com `x-tenant-id` | Síncrona |
| `apiRouter` → `TrackingService` | Chamada de método tipada | Síncrona (`Promise`) |
| `apiRouter` → `SimulatorService` | `iniciarLote`, `rodando` | Síncrona na aceitação, **assíncrona na execução** |
| `SimulatorService` → `TrackingService` | `criarOrdem`, `apontar` | Síncrona, em laço temporizado |
| `*Service` → `ITrackingRepository` | 13 métodos, todos recebendo `tenantId` | Síncrona (`Promise`) |
| `JsonTrackingRepository` → disco | `fs.promises` | Síncrona com serialização por arquivo |

### 9.4 Dependências síncronas e assíncronas

- **Síncrono:** todo o caminho de requisição do operador, do clique à resposta HTTP.
- **Assíncrono (*fire-and-forget*):** o laço do simulador. `POST /api/simulador/lote` responde `202 Accepted` e o avanço das peças prossegue em *background* (`void this.executar(...)`), sem retorno ao chamador. Falhas inesperadas são registradas em log e a peça é abandonada.
- **Pseudo-assíncrono:** o *polling* da SPA, que converte a ausência de *push* em atualização periódica.

### 9.5 Limites de domínio e *ownership*

| Subdomínio | Conteúdo | Observação |
| --- | --- | --- |
| **Control plane (SaaS)** | `tenants`, `usuarios` | Coleções globais em `_system/`; acessadas sem `tenantId` (`listTenants`) ou com filtro (`listUsuarios`) |
| **Roteiro de produção** | `estacoes` | Configuração por tenant; somente leitura pela API (alterada via *seed*) |
| **Execução / WIP** | `ordens_producao` | Projeção mutável do estado do item |
| **Auditoria** | `eventos_passagem` | Append-only; núcleo da rastreabilidade |
| **Genealogia** | `genealogia` | Vínculos pai→insumo, gravados junto ao apontamento |

### 9.6 Fluxo detalhado do apontamento (caminho crítico)

```
POST /api/apontamentos
  │
  ├─ express.json() ................ corpo JSON desserializado
  ├─ resolveTenant ................. 400 sem header · 404 tenant inexistente · 403 suspenso
  │
  └─ TrackingService.apontar(tenantId, input)
       1. resultado ∈ {APROVADO, REPROVADO} ................... senão 400
       2. operador_id informado ............................... senão 400
       3. OP existe (getOrdemBySerie) ......................... senão 404
       4. estação existe no roteiro ........................... senão 404
       5. OP não está bloqueada ............................... senão 409 "Item bloqueado: <motivo>"
       6. OP não está FINALIZADA .............................. senão 409
       7. não há APROVADO prévio nesta estação ................ senão 409
       8. POKA-YOKE: estação N−1 obrigatória aprovada ......... senão 422 "Etapa obrigatória pendente: EST_XX"
       9. insumos presentes se registra_insumos && APROVADO ... senão 400
      10. motivo presente se REPROVADO ....................... senão 400
      ────────────────────────────────────────────────────────────────────
      11. tempo_ciclo = agora − (último evento | ultima_atualizacao)
      12. appendEvento(...) ............................. ESCRITA 1 (imutável)
      13. insertGenealogia(...) ......................... ESCRITA 2 (se houver insumo)
      14. updateOrdem(...) .............................. ESCRITA 3 (projeção)
           APROVADO  → próxima estação | FINALIZADO se proxima_estacao_padrao = null
           REPROVADO → status REFUGO · bloqueado = true · motivo_bloqueio = "EST_XX: <motivo>"
      ────────────────────────────────────────────────────────────────────
      return { evento, ordem, genealogia }
```

> **Débito conhecido (DEB-002).** Os passos 12–14 são três escritas em arquivos distintos, sem transação. Uma falha entre eles pode deixar um evento gravado sem a projeção atualizada. A mitigação é a ordem escolhida — o evento imutável, que é a fonte da verdade, é gravado primeiro, permitindo reconstruir a projeção. A solução definitiva é a transação do banco gerenciado (§23, fase 3).

---

## 10. Visão de dados

### 10.1 Modelo conceitual

```
   TENANT (1) ──────< USUARIO
      │
      ├──────< ESTACAO ──(proxima_estacao_padrao)──► ESTACAO        [roteiro linear]
      │
      └──────< ORDEM_PRODUCAO ───< EVENTO_PASSAGEM ──► ESTACAO      [trilha imutável]
                      │                      └──────► USUARIO       [operador]
                      │
                      └──────< GENEALOGIA ───► ESTACAO              [insumo consumido]

   Chave de negócio da ORDEM_PRODUCAO: (tenant_id, numero_serie)
   Vínculos entre coleções são feitos por numero_serie / _id, sem integridade referencial
   imposta pelo armazenamento: é o TrackingService que a garante.
```

### 10.2 Modelo lógico das coleções

Cada arquivo `.json` é um **array de documentos** — a representação de uma coleção NoSQL.

#### `data/_system/tenants.json`

| Campo | Tipo | Regra |
| --- | --- | --- |
| `_id` | string | Identificador do tenant; usado como **nome de diretório** (daí a validação anti-traversal) |
| `razao_social` | string | Exibido no seletor do cabeçalho |
| `slug` | string | Identificador curto, reservado para roteamento por URL |
| `plano` | `STARTER` \| `PRO` \| `ENTERPRISE` | Informativo no MVP |
| `status` | `ATIVO` \| `SUSPENSO` | **Funcional:** apenas `ATIVO` opera (ASR-007) |
| `criado_em` | ISO-8601 UTC | — |

#### `data/_system/usuarios.json`

| Campo | Tipo | Regra |
| --- | --- | --- |
| `_id` | string | Usado como `operador_id` nos eventos |
| `tenant_id` | string | Filtro de `listUsuarios` |
| `nome` | string | Exibido na linha de tempo |
| `papel` | `OPERADOR` \| `GESTOR` | O simulador sorteia apenas entre `OPERADOR` |

#### `data/tenants/{tenant_id}/estacoes.json`

| Campo | Tipo | Regra |
| --- | --- | --- |
| `_id` | string | Ex.: `EST_01` |
| `nome` | string | Rótulo da coluna no Andon |
| `ordem_sequencial` | número | **Base do Poka-Yoke**; o repositório ordena por este campo na leitura |
| `obrigatorio` | booleano | Se `false`, a etapa anterior deixa de bloquear a seguinte |
| `proxima_estacao_padrao` | string \| null | `null` marca o fim do roteiro → `FINALIZADO` |
| `registra_insumos` | booleano? | Opcional; quando `true`, a aprovação exige genealogia (RN-008) |

#### `data/tenants/{tenant_id}/ordens_producao.json` — projeção de WIP (mutável)

| Campo | Tipo | Regra |
| --- | --- | --- |
| `_id` | string | `op_<uuid8>` (ou `op_seed_NNN` na base semeada) |
| `tenant_id` | string | Redundante ao diretório; mantido para a migração ao MongoDB (chave de partição) |
| `numero_serie` | string | **Único por tenant** (RN-001) |
| `modelo`, `lote` | string | Dados do produto |
| `status_atual` | `AGUARDANDO` \| `EM_PRODUCAO` \| `FINALIZADO` \| `REFUGO` | Derivado do último apontamento |
| `estacao_atual_id` / `estacao_atual_nome` | string \| null | `null` quando finalizado; o nome é **desnormalizado** para evitar *join* na leitura |
| `ultima_atualizacao` | ISO-8601 | Ordena a fila do posto e as listas do Andon |
| `bloqueado` | booleano | `true` impede qualquer apontamento |
| `motivo_bloqueio` | string \| null | Formato `"EST_XX: <motivo>"` |

#### `data/tenants/{tenant_id}/eventos_passagem.json` — trilha imutável (append-only)

| Campo | Tipo | Regra |
| --- | --- | --- |
| `_id` | string | `evt_<uuid8>` |
| `tenant_id`, `numero_serie`, `estacao_id`, `operador_id` | string | Vínculos |
| `resultado` | `APROVADO` \| `REPROVADO` | — |
| `tempo_ciclo_segundos` | número | Calculado ou informado pelo simulador |
| `parametros` | mapa string→string | Dados de processo (`inspecao_visual`, `tensao_v`, `corrente_ma`, `embalagem`, `origem`); na reprovação recebe `motivo` |
| `timestamp` | ISO-8601 | Chave de ordenação da linha de tempo |

#### `data/tenants/{tenant_id}/genealogia.json`

| Campo | Tipo | Regra |
| --- | --- | --- |
| `_id` | string | `gen_<uuid8>` |
| `numero_serie_pai` | string | Produto que consumiu o insumo |
| `componente_tipo` | string | Ex.: `CHIP_PROCESSADOR` |
| `numero_serie_ou_lote_filho` | string | Série ou lote do insumo — **chave da consulta de recall** |
| `estacao_id` | string | Onde o consumo ocorreu |
| `registrado_em` | ISO-8601 | — |

### 10.3 Volumetria atual da base semeada

| Coleção | `tenant_alfa` | `tenant_beta` |
| --- | --- | --- |
| `estacoes` | 4 | 3 |
| `ordens_producao` | 41 | 21 |
| `eventos_passagem` | 129 | 35 |
| `genealogia` | 78 | 10 |

Globais: 2 tenants, 6 usuários. Tamanho total de `data/` na ordem de dezenas de kilobytes.

### 10.4 Estratégia de chaves e particionamento

| Aspecto | PoC | Arquitetura alvo |
| --- | --- | --- |
| Partição | Diretório `data/tenants/{tenant_id}/` | Chave de partição `tenant_id` (DynamoDB) ou banco/coleção por tenant (MongoDB) |
| Chave primária | `_id` string com prefixo semântico (`op_`, `evt_`, `gen_`) via `randomUUID().slice(0,8)` | Mesmo formato, preservando legibilidade |
| Chave de negócio | `(tenant_id, numero_serie)` | Índice único composto |
| Índices necessários | Nenhum (varredura completa) | `(tenant_id, numero_serie)`, `(tenant_id, estacao_atual_id)`, `(tenant_id, numero_serie, timestamp)`, `(tenant_id, numero_serie_ou_lote_filho)` |

> **Atenção à colisão.** `randomUUID().slice(0, 8)` reduz o identificador a 32 bits. O risco é desprezível na volumetria da PoC, mas a migração deve adotar o UUID completo ou um ULID (**DEB-005**).

### 10.5 Consistência, transações, cache e replicação

| Tema | Estado atual |
| --- | --- |
| Transações | **Inexistentes.** Cada arquivo é escrito de forma independente (DEB-002) |
| Consistência | Forte dentro de um arquivo (serialização por *lock*); eventual entre arquivos de uma mesma operação |
| Isolamento | Serial por arquivo, dentro de um único processo |
| Cache | Nenhum no servidor. No cliente, o `datalist` de sugestões é carregado uma vez ao montar a tela de rastreabilidade |
| Replicação | Nenhuma |

### 10.6 Classificação dos dados e dados pessoais

| Dado | Classificação | Observação |
| --- | --- | --- |
| Roteiro, ordens, eventos, genealogia | Interno / Confidencial (segredo industrial do cliente) | Dados **sintéticos** na PoC |
| Nome do operador em `usuarios.json` | **Dado pessoal** | São nomes fictícios (Ana Souza, Bruno Lima, …); num cenário real, o vínculo operador↔evento caracteriza monitoramento de produtividade e exige base legal (§12.9) |
| `tenants.json` | Interno | Razão social de cliente |

### 10.7 Criptografia

| Camada | PoC | Arquitetura alvo |
| --- | --- | --- |
| Em trânsito | **Nenhuma** — HTTP em `localhost` | TLS 1.2+ obrigatório, HSTS |
| Em repouso | **Nenhuma** — arquivos em texto claro | Criptografia do volume/banco gerenciado com chave gerenciada (KMS) |

### 10.8 Backup, retenção, descarte e restauração

| Tema | PoC | Arquitetura alvo |
| --- | --- | --- |
| Backup | Inexistente. `data/` depende do versionamento manual do sistema de arquivos | *Snapshot* diário + *point-in-time recovery* |
| Restauração | `npm run seed` recria a base determinística — **operação destrutiva**: `fs.rm(DATA_DIR, {recursive: true, force: true})` apaga tudo antes de escrever | Restauração de *snapshot*, sem perda |
| Retenção | Indefinida (nada é expurgado) | Eventos: ≥ 5 anos (rastreabilidade fabril); revisão com jurídico |
| Descarte | Manual | Processo formal por tenant, incluindo *offboarding* |

> **Risco operacional.** `npm run seed` destrói qualquer dado real sem confirmação. Documentado no README e registrado como **DEB-006**: a arquitetura alvo exige uma trava (`--force` explícito ou bloqueio fora de desenvolvimento).

### 10.9 Migração e qualidade de dados

A migração JSON → MongoDB é, por construção, direta: cada arquivo vira uma coleção e cada elemento do array, um documento, **sem transformação de formato**. O trabalho real está em: criar os índices da §10.4, introduzir `schema_version`, adotar identificadores completos (DEB-005) e validar que o `MongoTrackingRepository` passa nos **mesmos 8 testes** hoje aplicados ao repositório de arquivos — este é o critério objetivo de aceite da migração.

---

## 11. Visão de integrações e APIs

### 11.1 Catálogo de endpoints

Base: `http://localhost:3001/api` · Todos os endpoints respondem JSON. Exceto `GET /tenants`, **todos exigem o header `x-tenant-id`**.

| # | Método e rota | Tenant | Código de sucesso | Descrição | Handler |
| --- | --- | --- | --- | --- | --- |
| 1 | `GET /api/tenants` | Não | 200 | Lista os tenants (control plane) | `repo.listTenants` |
| 2 | `GET /api/usuarios` | Sim | 200 | Usuários do tenant | `repo.listUsuarios` |
| 3 | `GET /api/estacoes` | Sim | 200 | Roteiro ordenado por `ordem_sequencial` | `repo.listEstacoes` |
| 4 | `GET /api/estacoes/:id/fila` | Sim | 200 | Itens aguardando no posto, mais antigos primeiro | `tracking.fila` |
| 5 | `GET /api/ordens` | Sim | 200 | Todas as ordens do tenant (alimenta as sugestões de busca) | `repo.listOrdens` |
| 6 | `POST /api/ordens` | Sim | **201** | Cria OP na primeira estação | `tracking.criarOrdem` |
| 7 | `POST /api/apontamentos` | Sim | 200 | **Operação central:** registra passagem | `tracking.apontar` |
| 8 | `GET /api/andon` | Sim | 200 | Agregação de WIP, finalizados e refugos | `tracking.andon` |
| 9 | `GET /api/rastreabilidade/:numeroSerie` | Sim | 200 | OP + linha de tempo + genealogia | `tracking.rastreabilidade` |
| 10 | `GET /api/simulador/status` | Sim | 200 | `{ rodando: boolean }` | `simulador.rodando` |
| 11 | `POST /api/simulador/lote` | Sim | **202** | Dispara lote em *background* | `simulador.iniciarLote` |

### 11.2 Contrato das operações de escrita

**`POST /api/ordens`**

```jsonc
// requisição
{ "numero_serie": "SN-BR-99812", "modelo": "PLACA_CONTROLADORA_V2", "lote": "LOTE-2026-10" }
// resposta 201: o documento completo da OrdemProducao criada (status AGUARDANDO)
```

**`POST /api/apontamentos`**

```jsonc
// requisição
{
  "numero_serie": "SN-BR-99812",
  "estacao_id": "EST_02",
  "operador_id": "OP_VIRTUAL_02",
  "resultado": "APROVADO",                  // ou "REPROVADO"
  "motivo": "Solda fria",                   // obrigatório quando REPROVADO
  "parametros": { "tensao_v": "11.95" },    // opcional
  "insumos": [                              // obrigatório se a estação registra_insumos
    { "componente_tipo": "CHIP_PROCESSADOR", "numero_serie_ou_lote_filho": "LOTE-CHIP-X100" }
  ],
  "tempo_ciclo_segundos": 45                // opcional; uso restrito ao simulador
}
// resposta 200
{ "evento": { …EventoPassagem }, "ordem": { …OrdemProducao }, "genealogia": [ …Genealogia ] }
```

**`POST /api/simulador/lote`**

```jsonc
// requisição
{ "quantidade": 20 }     // padrão 20 quando ausente ou não numérico
// resposta 202
{ "lote": "LOTE-SIM-M2X7A1", "pecas": 20 }
```

> `tempo_ciclo_segundos` é um campo de confiança: qualquer chamador pode falsear o tempo de ciclo registrado na trilha de auditoria. Aceitável enquanto a API não é exposta; registrado como **DEB-007** (restringir a um chamador autenticado de serviço).

### 11.3 Padrão de erro

Toda falha devolve o mesmo envelope, traduzido pelo tratador central a partir de `BusinessError`:

```json
{ "erro": "Etapa obrigatória pendente: EST_02" }
```

| Status | Significado | Exemplos |
| --- | --- | --- |
| 400 | Entrada inválida ou regra de preenchimento | `Header x-tenant-id obrigatório.` · `Informe o motivo da reprovação.` |
| 403 | Tenant não está ativo | `Tenant tenant_x não está ativo.` |
| 404 | Recurso inexistente | `Número de série não encontrado: SN-1` · `Estação não encontrada: EST_09` |
| 409 | Conflito de estado | `Item bloqueado: EST_02: Solda fria` · `Item SN-1 já finalizado.` · `Simulação já em execução para este tenant.` |
| 422 | Violação de regra de processo | `Etapa obrigatória pendente: EST_02` · `Tenant sem roteiro de estações configurado.` |
| 500 | Erro não previsto | Registrado via `console.error` com a mensagem no corpo |

> **Débito (DEB-008).** `JsonTrackingRepository.insertOrdem` e `SimulatorService.iniciarLote` lançam `Error` comum, não `BusinessError`. Nas corridas em que a verificação prévia passa mas a verificação na persistência falha, o cliente recebe **500** onde o correto seria **409**. A correção é trocar esses `throw new Error` por `BusinessError`.

### 11.4 Autenticação e autorização

| Aspecto | Estado atual |
| --- | --- |
| Autenticação | **Nenhuma.** Não há credencial, token ou sessão |
| Identificação de tenant | Header `x-tenant-id` (ou `?tenant=`) — identificador, **não** credencial |
| Identificação de operador | Campo `operador_id` no corpo, escolhido no seletor da SPA; declarativo |
| Autorização | Nenhuma. Qualquer chamador executa qualquer operação do tenant informado |
| CORS | `cors()` sem configuração — **qualquer origem** é aceita |

Encaminhamento para a arquitetura alvo: OIDC/JWT com `tenant_id` e `papel` como *claims*; o header `x-tenant-id` deixa de ser aceito como fonte de verdade e passa a ser conferido contra o token; CORS restrito por *allowlist*.

### 11.5 Versionamento e compatibilidade

Sem versionamento de rota no MVP (§8.4). A adoção de `/api/v1` é pré-requisito da primeira exposição externa.

### 11.6 Confiabilidade: *timeouts*, *retries*, idempotência

| Mecanismo | Estado atual | Observação |
| --- | --- | --- |
| *Timeout* | Padrões de Node/Express; nenhum explícito | Aceitável sem dependência externa |
| *Retry* | Nenhum no servidor. No cliente, o *polling* de 2 s funciona como nova tentativa natural das leituras | — |
| **Idempotência** | **Ausente nas escritas** | `POST /api/apontamentos` **não** é idempotente; duas submissões iguais são barradas apenas por efeito colateral da RN-006 (aprovação única por estação), que devolve `409`. Uma dupla **reprovação** é barrada pelo bloqueio. Não há chave de idempotência (**DEB-009**) |
| *Circuit breaker* / DLQ | Não aplicável | Não há dependência externa nem mensageria |
| *Rate limit* | **Ausente** | O *polling* de 2 s por cliente é amplificado por aba aberta; sem proteção contra abuso (**RSK-006**) |

### 11.7 *Ownership* do contrato

O contrato é de propriedade da equipe de engenharia do protótipo. O único consumidor hoje é a própria SPA, o que torna a mudança de contrato de baixo custo — condição que se encerra assim que houver consumidor externo.

---

## 12. Visão de segurança e privacidade

> **Declaração explícita.** Este protótipo **não é seguro para ambiente compartilhado ou exposto à rede**. A ausência de autenticação (ADR-006) é decisão consciente do MVP e é **bloqueante para qualquer promoção de ambiente**. Esta seção descreve honestamente o que existe e o que falta.

### 12.1 Modelo de identidade e autenticação

| Item | Estado |
| --- | --- |
| Autenticação de usuário | **Não implementada** |
| Identidade do operador | Valor selecionado na SPA e enviado no corpo; não verificado |
| Identidade do tenant | Header `x-tenant-id`; verificada apenas quanto à **existência** e ao **status ATIVO** |
| Sessão | Inexistente (SPA sem estado de autenticação) |

### 12.2 Autorização e segregação de funções

Não há autorização. O papel `OPERADOR`/`GESTOR` existe nos dados, é usado pelo simulador para sortear operadores e é exibido na interface, mas **não restringe nenhuma operação**. Na arquitetura alvo: `OPERADOR` pode apontar; `GESTOR` consulta Andon e rastreabilidade; `ADMIN` gerencia tenants; e o disparo do simulador é restrito a ambientes não produtivos.

### 12.3 Gestão de segredos e chaves

Não há segredos no sistema: nenhuma senha, token ou credencial de banco. As únicas variáveis de ambiente são `DATA_DIR` e `PORT`, ambas não sensíveis. Nenhum segredo está versionado — propriedade a ser preservada com *secret scanning* quando houver CI (§14).

### 12.4 Controles efetivamente implementados

| Controle | Implementação | Ameaça mitigada |
| --- | --- | --- |
| **Prevenção de *path traversal*** | `if (!/^[a-z0-9_-]+$/i.test(tenantId)) throw` antes de compor qualquer caminho | Leitura/escrita fora do diretório do tenant (ex.: `../_system`) — CT-008 |
| **Validação de tenant** | `resolveTenant` confere existência em `tenants.json` e exige `status === "ATIVO"` | Acesso a tenant inexistente ou suspenso |
| **Particionamento físico** | Diretório por tenant; `tenantId` obrigatório em toda assinatura do repositório | Vazamento entre clientes por filtro esquecido — CT-006 |
| **Imutabilidade da auditoria** | O contrato do repositório não expõe atualização/exclusão de evento | Adulteração de trilha |
| **Escrita atômica** | `tmp` + `rename()` no mesmo diretório | Arquivo corrompido por interrupção |
| **Serialização de escritas** | Cadeia de *promises* por arquivo | Perda de documento por *read-modify-write* concorrente — CT-007 |
| **Tipagem estrita** | `strict: true` em ambos os `tsconfig.json` | Classe inteira de defeitos de tipo e `null` |
| **Validação server-side** | 10 verificações em `apontar()`, independentes da interface | Burla de regra via chamada direta à API |
| **Sem construção dinâmica de consulta** | Acesso a arrays em memória, sem SQL/NoSQL *query string* | Injeção de consulta |

### 12.5 Lacunas de segurança (não implementado)

| Lacuna | Risco | Encaminhamento |
| --- | --- | --- |
| Sem autenticação nem autorização | **RSK-002 — Crítico** | OIDC/JWT antes de qualquer exposição |
| Sem TLS | Alto em rede não confiável | *Reverse proxy* com TLS obrigatório |
| CORS totalmente aberto (`cors()`) | Médio/Alto | *Allowlist* de origens |
| Sem *rate limiting* | **RSK-006 — Médio** | `express-rate-limit` ou limite no *gateway* |
| Sem validação de schema de entrada | Médio | Zod/Valibot nas bordas; hoje a validação é manual e parcial |
| Sem limite de tamanho de corpo configurado | Baixo/Médio | `express.json({ limit: "100kb" })` |
| Sem cabeçalhos de segurança (CSP, HSTS, `X-Content-Type-Options`) | Médio | `helmet` |
| Sem log de auditoria de acesso | Médio | Log estruturado com correlação (§15) |
| `tempo_ciclo_segundos` aceito do cliente | **DEB-007 — Médio** | Restringir a chamador de serviço autenticado |

### 12.6 *Threat modeling* resumido (STRIDE)

| Categoria | Ameaça concreta | Situação |
| --- | --- | --- |
| **S**poofing | Forjar `operador_id` e atribuir um apontamento a outro operador | **Exposto.** Nada verifica a identidade |
| **T**ampering | Editar diretamente os arquivos em `data/` | **Exposto.** A proteção é apenas o sistema de arquivos do host |
| **T**ampering | Adulterar a trilha via API | **Mitigado.** Não há endpoint de atualização de evento |
| **R**epudiation | Operador negar um apontamento | **Exposto.** Sem autenticação, a atribuição não é prova |
| **I**nformation disclosure | Acessar dados de outro tenant informando outro `x-tenant-id` | **Exposto** por desenho (o identificador não é credencial). O isolamento *técnico* está mitigado e testado |
| **I**nformation disclosure | Travessia de diretório para `_system` | **Mitigado** (CT-008) |
| **D**enial of service | Inundar `POST /api/simulador/lote` | **Parcialmente mitigado:** uma simulação por tenant (`409`), mas o custo de I/O é alto e não há *rate limit* |
| **D**enial of service | Crescimento ilimitado dos arquivos de evento | **Exposto.** Leitura integral degrada linearmente (RSK-003) |
| **E**levation of privilege | Executar operação de gestor sendo operador | **Não aplicável:** não há distinção de privilégio |

### 12.7 *Pipeline* de segurança (SAST, DAST, SCA, IaC, segredos)

**Não implementado.** Não há CI, portanto não há SAST, DAST, SCA, *IaC scanning*, *secret scanning* nem *pentest*. A primeira medida da fase 4 do roadmap é um *pipeline* com `npm audit` (SCA), *secret scanning* e execução obrigatória dos testes (§14.6).

### 12.8 Logs de auditoria

A auditoria **de negócio** é forte: `eventos_passagem` registra quem (`operador_id`), quando (`timestamp`), onde (`estacao_id`), o quê (`resultado`, `parametros`) — e é imutável. A auditoria **técnica** (quem chamou a API, de onde, com que resultado) é inexistente.

### 12.9 Privacidade e requisitos legais

| Tema | Situação |
| --- | --- |
| Dados pessoais tratados | Apenas nome e identificador de operador, **fictícios** na PoC |
| Base legal | Não aplicável a dados sintéticos. Num cenário real, o vínculo operador↔evento permite medir produtividade individual, exigindo base legal, transparência e avaliação de impacto (LGPD) |
| Minimização | Atendida: apenas `_id`, `nome` e `papel` |
| Retenção | Indefinida na PoC; a definir com jurídico |
| Direitos do titular | Não implementados. Nota relevante: a **imutabilidade da trilha** (RES-04) tensiona o direito de eliminação e exige decisão formal (pseudonimização do operador em vez de exclusão) — pendência **DEC-007** |
| Normas aplicáveis na arquitetura alvo | LGPD; boas práticas ISO 9001/IATF 16949 de rastreabilidade; ISA-95 como referência de MES |

---

## 13. Visão de infraestrutura e implantação

### 13.1 Estado atual (PoC)

```
┌────────────────────── Estação de trabalho do desenvolvedor (Linux) ──────────────────────┐
│                                                                                          │
│   Terminal:  npm run dev   →   concurrently -n api,web                                   │
│                                                                                          │
│   ┌─ processo 1 ─────────────────────┐      ┌─ processo 2 ────────────────────────┐      │
│   │ tsx watch server/src/index.ts    │      │ vite (dev server)                   │      │
│   │ :3001  API Express               │◄─────│ :5173  SPA + proxy /api → :3001     │      │
│   └───────────────┬──────────────────┘      └─────────────────────────────────────┘      │
│                   │ fs                                                                   │
│            ./data (JSON)   ← volume local, sem réplica, sem backup                       │
└──────────────────────────────────────────────────────────────────────────────────────────┘

Sem nuvem · sem contêiner · sem rede externa · sem TLS · sem balanceador · sem DNS
```

| Item | Valor |
| --- | --- |
| Modelo | **On-premises de desenvolvimento** (uma única máquina) |
| Compute | Dois processos Node.js em primeiro plano |
| Runtime validado | Node.js v24.13.0 (requisito: ≥ 20 por ESM e *top-level await* no `seed.ts`) |
| Rede | `localhost` apenas |
| Portas | 3001 (API), 5173 (web) |
| Configuração | `DATA_DIR` (padrão `<repo>/data`) e `PORT` (padrão 3001) |
| Armazenamento | Sistema de arquivos local; `rename()` atômico no mesmo *filesystem* |
| Isolamento de ambientes | **Inexistente.** Há um único ambiente |
| IaC | **Inexistente** |

### 13.2 Procedimento de implantação atual

```bash
npm install          # instala os workspaces server e web
npm run seed         # DESTRÓI e recria ./data com a base determinística
npm run dev          # sobe API (:3001) e web (:5173)
npm test             # 8 testes do motor de regras (Vitest)
```

### 13.3 Arquitetura alvo de infraestrutura

| Camada | Proposta | Justificativa |
| --- | --- | --- |
| Empacotamento | Imagem de contêiner por serviço (API e web estática) | Reprodutibilidade; elimina "funciona na minha máquina" |
| Compute | Contêineres gerenciados (ECS/Cloud Run/App Service) ou Kubernetes | A API é *stateless* **após** a migração ao banco |
| Frontend | Build estático (`vite build`) servido por CDN | Elimina o processo de *dev server* em produção |
| Dados | MongoDB gerenciado (Atlas) ou DynamoDB | Transações, índices, concorrência, *backup* |
| Rede | *Load balancer* com TLS, WAF, rede privada para o banco | Perímetro mínimo |
| Identidade | IdP externo (OIDC) | Fecha RSK-002 |
| Ambientes | `dev` → `hml` → `prd`, isolados por conta/projeto | Segregação real |
| IaC | Terraform com estado remoto | Infraestrutura auditável e versionada |
| Segredos | Cofre gerenciado (Secrets Manager/Key Vault) | Nenhum segredo em imagem ou repositório |

### 13.4 Restrição estrutural à escala horizontal

> O *lock* de escrita de `JsonTrackingRepository` é um `Map` **em memória do processo**. Duas instâncias da API sobre o mesmo `data/` **não** se coordenam e podem perder documentos em um *read-modify-write* concorrente. Portanto, enquanto a persistência for em arquivos, a API está limitada a **uma única instância** (RSK-001). A migração ao banco gerenciado é pré-requisito técnico da escala horizontal, não uma otimização.

---

## 14. DevOps, CI/CD e estratégia de releases

### 14.1 Estado atual

| Prática | Situação |
| --- | --- |
| Controle de versão | **O diretório não é um repositório Git** (verificado). O histórico de alterações existe apenas nestes documentos |
| *Pipeline* de CI | Inexistente |
| *Pipeline* de CD | Inexistente |
| Quality gates automatizados | Inexistentes (os testes existem, mas a execução é manual) |
| Artefatos | Nenhum artefato publicado |
| *Rollback* | Não aplicável |

> **Recomendação imediata, de custo quase nulo:** inicializar o Git e passar a versionar `server/`, `web/`, os documentos e `package.json`, mantendo `data/` e `node_modules/` ignorados — `.gitignore` já existe. Sem isso, nem o histórico nem o *rollback* de código são possíveis. Registrado como **DEB-010**.

### 14.2 Scripts disponíveis

| Comando | Escopo | Ação |
| --- | --- | --- |
| `npm run seed` | server | Recria `data/` de forma determinística (destrutivo) |
| `npm run dev` | raiz | Sobe API e web em paralelo (`concurrently`) |
| `npm test` | server | `vitest run` — 8 casos |
| `npm run typecheck` | server | `tsc --noEmit` |
| `npm run build` | web | `tsc --noEmit && vite build` |

### 14.3 Fluxo de *branches* proposto

*Trunk-based* com `main` protegida e *branches* de curta duração (`feat/`, `fix/`, `docs/`); *merge* via *pull request* com CI verde obrigatório. Versionamento semântico, `0.x` enquanto a API puder quebrar.

### 14.4 *Pipeline* de CI proposto

```
push / pull request
   ├─ setup node (versão fixada por .nvmrc)
   ├─ npm ci
   ├─ npm run typecheck -w server        ← gate: zero erro de tipo
   ├─ npm run build -w web               ← gate: typecheck + build do frontend
   ├─ npm test -w server                 ← gate: 8/8 testes verdes
   ├─ npm audit --audit-level=high       ← gate: SCA
   └─ secret scanning                    ← gate: nenhum segredo versionado
```

### 14.5 *Pipeline* de CD proposto

`build da imagem` → `push no registry` → `deploy automático em hml` → `smoke test` → **aprovação manual** → `deploy em prd` (*rolling update*) → `verificação de saúde` → *rollback* automático em falha. *Feature flags* para funcionalidades de risco (ex.: habilitar o simulador em um ambiente específico).

### 14.6 Quality gates e cobertura

| Gate | Meta proposta | Hoje |
| --- | --- | --- |
| Erros de TypeScript | 0 | Verificável por `npm run typecheck` |
| Testes do motor de regras | 100 % verdes | 8/8 |
| Cobertura de `TrackingService` | ≥ 80 % de linhas | **Não medida** (sem `--coverage` configurado) |
| Vulnerabilidades altas/críticas | 0 | Não medido |
| Segredos versionados | 0 | Não medido |

### 14.7 Segregação de funções e trilha de auditoria da entrega

Não aplicável à PoC (desenvolvedor único, sem ambiente compartilhado). Na arquitetura alvo: quem aprova o *pull request* não é quem aprova a promoção para produção, e toda promoção deixa registro no histórico do *pipeline*.

---

## 15. Observabilidade e operação

### 15.1 Estado atual

| Pilar | Situação |
| --- | --- |
| **Logs** | Não estruturados. Três pontos de saída: `console.log` da porta e do `DATA_DIR` na subida; `console.error` no tratador de erro 500; `console.error("[simulador] <serie>: <mensagem>")` quando uma peça falha. O *seed* registra `✓ arquivo (n)` por coleção |
| **Métricas** | Nenhuma métrica técnica exportada |
| **Tracing** | Inexistente |
| **Dashboards e alertas** | Inexistentes |
| **SLI/SLO/SLA** | Não definidos formalmente |
| **Runbooks** | O `README.md` cobre a execução; não há procedimento de incidente |
| **On-call** | Não aplicável |
| **Health check** | **Nenhum endpoint** `/health` ou `/ready` (**DEB-011**) |

### 15.2 Observabilidade de negócio (o ponto forte)

Embora a observabilidade técnica seja mínima, a **observabilidade de processo é o próprio produto**: `GET /api/andon` entrega, a cada 2 s, WIP por estação, WIP total, finalizados, refugos e o horário da agregação — exatamente os indicadores que um gestor de linha precisa. A base semeada já permite extrair tempo de ciclo médio por estação, taxa de refugo e motivos mais frequentes a partir de `eventos_passagem`.

### 15.3 Observabilidade proposta (arquitetura alvo)

| Pilar | Proposta |
| --- | --- |
| Logs | JSON estruturado (`pino`) com `request_id`, `tenant_id`, `rota`, `status`, `duracao_ms`; **nunca** o corpo completo |
| Correlação | `x-request-id` propagado do *gateway* à resposta |
| Métricas técnicas | Latência por rota (p50/p95/p99), taxa de erro por status, taxa de I/O do repositório |
| Métricas de negócio | Apontamentos por minuto, taxa de refugo por estação, tempo de ciclo p95 por estação, WIP por estação, idade do item mais antigo em WIP |
| *Tracing* | OpenTelemetry cobrindo rota → serviço → repositório |
| Alertas | Taxa de erro 5xx > 1 % em 5 min; p95 de apontamento > 1 s; refugo acima do limite por estação (alerta de **negócio**, não técnico); WIP estagnado |
| *Health check* | `/health` (vivo) e `/ready` (acesso ao `DATA_DIR`/banco confirmado) |

### 15.4 SLIs e SLOs propostos

| SLI | SLO |
| --- | --- |
| Disponibilidade da API de apontamento | 99,5 % mensal (fase inicial de produção) |
| Latência do apontamento | p95 < 500 ms |
| Atraso de atualização do Andon | p95 < 3 s (2 s de *polling* + latência) |
| Taxa de erro 5xx | < 0,5 % das requisições |

### 15.5 *Runbooks* mínimos a escrever

1. **API não sobe** — porta 3001 ocupada; `DATA_DIR` inacessível.
2. **Andon vazio** — tenant sem roteiro (`422`), tenant errado selecionado, API fora do ar.
3. **Item travado em WIP** — verificar bloqueio e o último evento na linha de tempo.
4. **Resíduos `.tmp` em `data/`** — indicam interrupção durante gravação; o arquivo final está íntegro e os temporários podem ser removidos.
5. **Simulação presa** — `GET /api/simulador/status`; o estado é em memória, logo reiniciar a API libera a trava (e interrompe o lote em andamento).
6. **Restaurar base de demonstração** — `npm run seed`, **ciente de que apaga todos os dados**.

---

## 16. Desempenho, escalabilidade e capacidade

### 16.1 Volume atual e projetado

| Cenário | Tenants | Ordens/tenant | Eventos/tenant | Viabilidade da arquitetura atual |
| --- | --- | --- | --- | --- |
| PoC (hoje) | 2 | 41 / 21 | 129 / 35 | **Confortável** |
| Demonstração com simulações repetidas | 2 | centenas | milhares | Aceitável, com degradação perceptível |
| Linha real, um turno | 1 | ~500/dia | ~2.000/dia | **Limite prático** dos arquivos JSON |
| Linha real, um ano | 1 | ~120.000 | ~500.000 | **Inviável** sem banco e índices |

### 16.2 Perfil de custo das operações

| Operação | Custo | Observação |
| --- | --- | --- |
| `POST /api/apontamentos` | 3 leituras integrais + 3 escritas integrais | A operação mais cara: lê ordens, estações e eventos; grava evento, genealogia e projeção |
| `GET /api/andon` | 2 leituras integrais (estações + ordens) | Chamada a cada 2 s **por cliente conectado** |
| `GET /api/estacoes/:id/fila` | 1 leitura integral de ordens | A cada 2 s por posto aberto |
| `GET /api/rastreabilidade/:sn` | 4 leituras integrais | Em *polling* de 2 s enquanto o detalhe está aberto |
| `GET /api/ordens` | 1 leitura integral | Uma vez, ao montar a tela de rastreabilidade |

> Toda leitura é `readFile` + `JSON.parse` da coleção **inteira**: custo **O(n)** em tempo e memória, sem índice nem cache (RSK-003). Com 10 abas de Andon abertas, são ~300 leituras integrais por minuto do arquivo de ordens.

### 16.3 Metas de latência

| Operação | Meta (PoC, local) | Meta (arquitetura alvo) |
| --- | --- | --- |
| `POST /api/apontamentos` | p95 < 300 ms | p95 < 500 ms |
| `GET /api/andon` | p95 < 200 ms | p95 < 300 ms |
| `GET /api/rastreabilidade/:sn` | p95 < 200 ms | p95 < 400 ms |
| Carga inicial da SPA | < 2 s | < 1,5 s (build estático em CDN) |

### 16.4 Estratégia de cache

Nenhum cache no servidor — decisão deliberada: com *polling* de 2 s, um cache mal invalidado faria o Andon exibir estado obsoleto, destruindo a proposta de valor. Na arquitetura alvo, o cache correto é o do próprio banco (índices e *working set* em memória), eventualmente com ETag/`304` nas leituras agregadas.

### 16.5 Escalonamento

| Dimensão | Hoje | Alvo |
| --- | --- | --- |
| Horizontal (API) | **Impossível** — *lock* em memória (§13.4) | *Stateless* após a migração; escala por réplicas |
| Vertical | Limitado por I/O de arquivo, não por CPU | Pouco relevante após o banco |
| Dados | Um diretório por tenant, sem particionamento interno | Índices + partição por `tenant_id` |
| Frontend | *Dev server* Vite | Estático em CDN, escala naturalmente |

### 16.6 Testes de carga e gatilhos de expansão

Não há teste de carga formal. O recurso mais próximo é o próprio simulador, que gera apontamentos reais a cada 300 ms. **Gatilhos para migrar ao banco gerenciado:** qualquer arquivo de coleção acima de ~5 MB; p95 de apontamento acima de 1 s; necessidade de mais de um processo de API; ou mais de 5 usuários simultâneos sustentados.

---

## 17. Disponibilidade, resiliência e continuidade

### 17.1 Criticidade

| Dimensão | Classificação |
| --- | --- |
| Criticidade do protótipo | **Tier 4 — não crítico.** Ambiente de demonstração; indisponibilidade sem impacto de negócio |
| Criticidade do sistema real equivalente | **Tier 1.** Um MES indisponível **para a linha de produção**: sem apontamento, não há liberação de etapa |

Essa assimetria é o ponto central desta seção: as lacunas abaixo são irrelevantes hoje e inaceitáveis no sistema real.

### 17.2 Pontos únicos de falha (SPOFs)

| SPOF | Impacto | Mitigação atual | Mitigação alvo |
| --- | --- | --- | --- |
| Processo único da API | Indisponibilidade total | Nenhuma | Múltiplas réplicas atrás de *load balancer* |
| Diretório `data/` sem réplica | **Perda total e definitiva** dos dados | Nenhuma (nem *backup*) | Banco gerenciado com réplicas e *backup* |
| Máquina do desenvolvedor | Indisponibilidade total | Nenhuma | Infraestrutura em nuvem multi-AZ |
| *Lock* em memória | Impede redundância ativa | — | Transações do banco |

### 17.3 Redundância e alta disponibilidade

Inexistentes na PoC. Alvo: ≥ 2 réplicas da API em zonas distintas, banco com réplica e *failover* automático, frontend estático em CDN.

### 17.4 Padrões de resiliência

| Padrão | Situação |
| --- | --- |
| *Retry* | Apenas implícito, pelo *polling* das leituras |
| *Circuit breaker* | Não aplicável (sem dependência externa) |
| Fila / *buffer* | Inexistente. Com a API fora do ar, o operador **não pode apontar** — não há fila local no cliente |
| Degradação graciosa | **Parcial e bem resolvida na UX:** `usePolling` separa `data` de `erro`; a tela exibe a mensagem sem perder o conteúdo já carregado, e o `App` mostra "Carregando… (a API está rodando?)" quando o contexto não carrega |
| *Timeout* | Padrões da plataforma |
| *Bulkhead* | Inexistente. O simulador e o operador compartilham o mesmo processo e os mesmos arquivos: uma simulação de 20 peças concorre com o apontamento humano |

### 17.5 RTO e RPO

| Cenário | RTO atual | RPO atual | RTO alvo | RPO alvo |
| --- | --- | --- | --- | --- |
| Queda do processo da API | Minutos (reinício manual) | 0 (dados em disco) | < 1 min (automático) | 0 |
| Corrupção de um arquivo de coleção | Minutos, **com perda total** daquela coleção | **∞ — dados não recuperáveis** | < 15 min | < 5 min |
| Perda da máquina/volume | **Irrecuperável** | **Irrecuperável** | < 4 h | < 15 min |

> O RPO infinito da PoC é a consequência mais séria da ausência de *backup* e deve ser comunicado a qualquer pessoa que insira dados reais no protótipo.

### 17.6 *Backup*, restauração e DR

| Item | Situação |
| --- | --- |
| *Backup* | Inexistente |
| Teste de restauração | O único caminho é `npm run seed`, que **recria dados sintéticos** — não restaura dados reais |
| *Disaster recovery* | Inexistente |
| *Failover* | Inexistente |

### 17.7 Indisponibilidade de terceiros

Não há dependência de terceiros em tempo de execução: nenhuma chamada externa, nenhum CDN, nenhum IdP. Esta é, paradoxalmente, a característica mais resiliente da arquitetura atual — e ela se perde na arquitetura alvo, que introduz banco gerenciado e IdP como novas dependências críticas, cada uma exigindo seu próprio plano de contingência.

---

## 18. Qualidade, testes e validação arquitetural

### 18.1 Estratégia de testes

| Nível | Situação | Observação |
| --- | --- | --- |
| **Unitário / de domínio** | **Implementado** — 8 casos em `server/test/tracking.test.ts` (Vitest) | Cobre as regras críticas |
| Integração (HTTP) | **Ausente** — nenhum teste exercita as rotas Express nem o `resolveTenant` | Lacuna relevante: os códigos 400/403/404 do middleware não são testados |
| Contrato | **Ausente** | Depende do OpenAPI (DEC-005) |
| E2E (interface) | **Ausente** — a verificação da SPA é manual, roteirizada em `PLANO.md` §Verificação | Candidato a Playwright |
| Carga | **Ausente** — o simulador serve como aproximação funcional | — |
| Segurança | **Ausente** | — |
| Caos | Não aplicável | — |

### 18.2 Casos de teste automatizados existentes

Os testes usam `JsonTrackingRepository` sobre um diretório temporário (`mkdtemp`) e um roteiro de três estações, sendo `EST_02` com `registra_insumos: true`.

| ID | Caso (`it`) | Regras verificadas |
| --- | --- | --- |
| CT-001 | cria OP aguardando na primeira estação | RN-001, RN-002 (status `AGUARDANDO`, `EST_01`, duplicata → `409`) |
| CT-002 | Poka-Yoke rejeita pular etapa | **RN-003** — mensagem exata `Etapa obrigatória pendente: EST_01` e `EST_02` |
| CT-003 | percorre o roteiro até FINALIZADO e registra genealogia | RN-008, RN-009, RN-016, ordem da linha de tempo, `409` após finalizar |
| CT-004 | não permite aprovar duas vezes na mesma estação | RN-006 |
| CT-005 | refugo bloqueia o item para novos apontamentos | RN-007, RN-010, RN-004 e contagem de refugo no Andon |
| CT-006 | isola dados entre tenants | **ASR-005** — `404` cruzado e WIP zero no outro tenant |
| CT-007 | serializa escritas concorrentes sem perder documentos | **ASR-008** — 30 criações simultâneas, 30 documentos persistidos |
| CT-008 | rejeita `tenant_id` com *path traversal* | **ASR-006** — `../_system` → `tenant_id inválido` |

### 18.3 Teste de arquitetura e *fitness functions*

| Função | Como é verificada hoje | Proposta de automação |
| --- | --- | --- |
| O domínio não depende de infraestrutura | Revisão de código | Regra de lint de dependência: `services/` e `domain/` não podem importar `express` nem `node:fs` |
| A persistência é substituível | **CT-001 a CT-008 validam a regra através da interface** | Executar a mesma suíte contra cada implementação de `ITrackingRepository` — é o critério de aceite da migração ao MongoDB |
| Eventos são imutáveis | O contrato não expõe mutação | Teste que falhe se `ITrackingRepository` ganhar `updateEvento`/`deleteEvento` |
| Toda rota operacional passa por `resolveTenant` | Revisão de código (`r.use` antes das rotas) | Teste de integração que chame cada rota sem o header e exija `400` |

### 18.4 Ambientes e dados de teste

Testes unitários: diretório temporário isolado por caso (`beforeEach`), sem compartilhamento de estado. Demonstração: base determinística do `seed.ts` (PRNG `mulberry32(2026)`), que produz sempre os mesmos 41 ordens/129 eventos/78 genealogias no `tenant_alfa` — propriedade valiosa, pois permite comparar execuções e descrever cenários de forma reprodutível.

### 18.5 Critérios técnicos de aceite de release

1. `npm run typecheck -w server` sem erros.
2. `npm run build -w web` concluído (inclui `tsc --noEmit`).
3. `npm test` com 8/8 verdes.
4. Verificação manual roteirizada: criar OP, tentar apontar fora de ordem e obter `Etapa obrigatória pendente`, concluir o roteiro, reprovar um item e confirmar o bloqueio, trocar de tenant e confirmar o isolamento, disparar a simulação e ver o Andon atualizar, inspecionar os arquivos em `data/`.
5. `DAS.md` e `RFS.md` atualizados quando houver mudança de arquitetura ou de regra.

---

## 19. Decisões arquiteturais (ADRs)

### ADR-001 — Persistência em arquivos JSON com modelagem de documentos

- **Status:** Aceita · 15/10/2026 · Responsável: Gustavo
- **Contexto:** O protótipo precisa demonstrar um MES multi-tenant sem exigir infraestrutura, e o destino de produção é NoSQL documental.
- **Alternativas:** (a) SQLite — transacional, mas modelo relacional contrariando PRE-02; (b) MongoDB em contêiner — fiel ao alvo, porém exige Docker e desvia o foco; (c) memória — perderia a demonstração de persistência; (d) **arquivos JSON**.
- **Decisão:** arquivos `.json`, cada um representando uma coleção de documentos, com indentação de 2 espaços para inspeção humana.
- **Consequências:** **+** zero infraestrutura, dados auditáveis a olho nu, didático. **−** sem transações (DEB-002), sem índices (RSK-003), concorrência limitada a um processo (RSK-001).

### ADR-002 — Repository Pattern com a interface `ITrackingRepository`

- **Status:** Aceita · 15/10/2026
- **Contexto:** ADR-001 é explicitamente temporária; a troca de persistência não pode custar a reescrita das regras.
- **Alternativas:** (a) acesso direto a `fs` nos serviços — mais simples, inviabiliza a migração; (b) ORM/ODM — contraria PRE-02 e acopla ao produto; (c) **interface própria com 13 métodos, todos recebendo `tenantId`**.
- **Decisão:** `TrackingService` depende apenas da interface; `index.ts` é o único ponto de troca de implementação.
- **Consequências:** **+** migração com custo localizado; testes substituem o repositório sem *mock* de framework; multi-tenancy explícito na assinatura. **−** a interface não expressa transação, o que limita o aproveitamento de um banco transacional sem evoluí-la (ver ADR-003 e §23).

### ADR-003 — Eventos append-only com projeção consolidada (Event Sourcing parcial + CQRS leve)

- **Status:** Aceita · 15/10/2026
- **Contexto:** A rastreabilidade só tem valor se a trilha for imutável; ao mesmo tempo, Andon e fila precisam do estado atual sem recalcular o histórico.
- **Alternativas:** (a) apenas estado mutável — destrói a auditabilidade; (b) Event Sourcing puro — toda leitura recalcula a projeção, caro no *polling* de 2 s; (c) **eventos imutáveis + projeção mantida na mesma operação**.
- **Decisão:** `eventos_passagem` é a fonte da verdade e nunca é alterado; `ordens_producao` é a projeção de leitura.
- **Consequências:** **+** auditoria forte; leitura de estado em O(1) por item; a projeção é reconstruível a partir dos eventos. **−** duas escritas a manter coerentes sem transação (DEB-002); risco de divergência temporária.

### ADR-004 — Resolução de tenant por header `x-tenant-id`

- **Status:** Aceita · 15/10/2026
- **Contexto:** É preciso identificar o tenant em toda operação e permitir alternar entre clientes para demonstrar o isolamento.
- **Alternativas:** (a) subdomínio (`alfa.app.com`) — fiel a SaaS, exige DNS/TLS curinga; (b) prefixo de caminho (`/t/alfa/...`) — visível, mas acopla todas as rotas; (c) **header HTTP**, com `?tenant=` como conveniência de depuração.
- **Decisão:** `resolveTenant` lê o header (ou a *query*), valida contra `tenants.json`, exige `status ATIVO` e publica `req.tenantId`.
- **Consequências:** **+** rotas limpas; troca de tenant instantânea na SPA; um único ponto de validação. **−** invisível na URL (não dá para compartilhar um link de contexto); o `?tenant=` vaza o identificador para logs e histórico, devendo ser removido antes de produção; **o header é identificador, não credencial** (RSK-002).

### ADR-005 — Atualização do Andon por *polling* de 2 segundos

- **Status:** Aceita · 15/10/2026
- **Contexto:** O Andon precisa parecer "tempo real" para o gestor.
- **Alternativas:** (a) WebSocket — menor latência, mas adiciona estado de conexão, reconexão e *broadcast* por tenant; (b) SSE — mais simples que WebSocket, ainda assim estado no servidor; (c) **`setInterval` de 2 s** encapsulado em `usePolling`.
- **Decisão:** *polling* de 2 s, com o mesmo *hook* reutilizado na fila do posto e no detalhe do produto.
- **Consequências:** **+** servidor sem estado, implementação trivial, reaproveitada em três telas. **−** até 2 s de atraso; N leituras integrais por minuto por aba aberta (§16.2); desperdício quando a linha está parada.

### ADR-006 — Ausência de autenticação no MVP

- **Status:** Aceita (temporária) · 15/10/2026
- **Contexto:** O objetivo do protótipo é demonstrar o fluxo fabril e o isolamento multi-tenant; autenticação é trabalho substancial e ortogonal.
- **Alternativas:** (a) OIDC completo — correto, caro para a PoC; (b) autenticação simplificada própria — custo médio e a ilusão perigosa de segurança; (c) **nenhuma autenticação, com seletores explícitos de tenant/posto/operador no cabeçalho**.
- **Decisão:** sem autenticação; `usuarios.json` existe como **dado de domínio** (catálogo de operadores), não como credencial.
- **Consequências:** **+** demonstração do isolamento em segundos, alternando o seletor; nenhum segredo a gerir. **−** `operador_id` é forjável, comprometendo o não repúdio da trilha; o sistema **não pode** ser exposto (RSK-002). Esta decisão deve ser **substituída** antes de qualquer promoção de ambiente.

### ADR-007 — Serialização de escritas por *lock* em memória e escrita atômica

- **Status:** Aceita · 15/10/2026
- **Contexto:** Dois `read-modify-write` concorrentes sobre o mesmo arquivo fazem a última escrita sobrescrever a primeira; além disso, uma interrupção durante a gravação corromperia o arquivo.
- **Alternativas:** (a) nenhum controle — perda de dados comprovável; (b) *lock file* no sistema de arquivos — funciona entre processos, com complexidade de *stale lock*; (c) **cadeia de *promises* por arquivo** (`Map<string, Promise>`) + gravação em `.tmp` seguida de `rename()`.
- **Decisão:** `mutate()` encadeia cada operação na anterior do mesmo arquivo; `writeAtomic()` grava o temporário no mesmo diretório e renomeia.
- **Consequências:** **+** nenhuma perda dentro do processo (CT-007); leitor nunca vê arquivo parcial; implementação curta. **−** **não protege entre processos**, o que limita a API a uma instância (§13.4, RSK-001); arquivos `.tmp` podem restar após uma interrupção.

### ADR-008 — Monólito modular em vez de microsserviços

- **Status:** Aceita · 15/10/2026
- **Contexto:** O domínio é pequeno e altamente coeso: todo apontamento toca roteiro, ordens, eventos e genealogia simultaneamente.
- **Alternativas:** (a) microsserviços por subdomínio — introduziria consistência distribuída num fluxo que precisa de atomicidade; (b) **monólito modular** com fronteiras internas explícitas.
- **Decisão:** um processo, camadas separadas por diretório e dependências apontando para dentro.
- **Consequências:** **+** fluxo crítico em memória, sem rede intermediária; refatoração barata; implantação trivial. **−** escala em bloco; a disciplina de camadas depende de revisão, não de limite físico (mitigável pela *fitness function* da §18.3).

### ADR-009 — Simulador executando através do `TrackingService`

- **Status:** Aceita · 19/10/2026
- **Contexto:** A premissa PRE-01 elimina periféricos físicos; é preciso "dar vida" à linha para demonstrar o Andon. Um simulador que escrevesse direto no repositório geraria dados impossíveis — eventos fora de ordem, apontamentos em itens bloqueados — contaminando a demonstração.
- **Alternativas:** (a) *seed* estático — base morta, Andon imóvel; (b) simulador no cliente — N chamadas HTTP e lógica duplicada; (c) gerador escrevendo direto nos arquivos — rápido e **sem garantia de consistência**; (d) **serviço server-side usando as mesmas regras**.
- **Decisão:** `SimulatorService` chama `criarOrdem`/`apontar`, sorteia operador, refugo (~10 %) e insumos, avança uma peça a cada 300 ms em *background*, e responde `202` imediatamente. Uma simulação por tenant, controlada por um `Set` em memória.
- **Consequências:** **+** todo dado gerado é necessariamente válido; o simulador funciona como teste de integração contínuo das regras; o comportamento do Andon é realista. **−** concorre com o operador humano pelos mesmos arquivos (falta de *bulkhead*, §17.4); o estado de execução em memória se perde no reinício; o uso de `tempo_ciclo_segundos` sintético abriu o campo de confiança DEB-007.

### ADR-010 — Isolamento físico por diretório com validação do identificador de tenant

- **Status:** Aceita · 15/10/2026
- **Contexto:** Em SaaS, isolamento por filtro de consulta falha no dia em que alguém esquece a cláusula. Como o `tenant_id` compõe um caminho de arquivo, ele também é uma superfície de *path traversal*.
- **Alternativas:** (a) arquivo único com campo `tenant_id` e filtro na leitura — um esquecimento vaza dados; (b) **um diretório por tenant** com `tenantId` obrigatório em toda assinatura do repositório, mais validação por *allowlist*.
- **Decisão:** `tenantFile()` valida `/^[a-z0-9_-]+$/i` **antes** de compor o caminho e lança erro em caso contrário; as coleções operacionais vivem em `data/tenants/{tenant_id}/`.
- **Consequências:** **+** isolamento verificável e testado (CT-006, CT-008); mapeia diretamente para chave de partição no MongoDB/DynamoDB; esquecer o tenant é erro de compilação. **−** consultas entre tenants (relatórios agregados do SaaS) exigem varrer diretórios; o campo `tenant_id` fica redundante dentro do documento — redundância mantida de propósito para a migração.

### 19.1 Registro consolidado

| ADR | Decisão | Status | Data | Substitui / é substituída por |
| --- | --- | --- | --- | --- |
| ADR-001 | Persistência em arquivos JSON | Aceita | 15/10/2026 | A ser substituída na fase 3 (§23) |
| ADR-002 | Repository Pattern | Aceita | 15/10/2026 | — |
| ADR-003 | Eventos append-only + projeção | Aceita | 15/10/2026 | — |
| ADR-004 | Tenant via header | Aceita | 15/10/2026 | A rever junto com a autenticação |
| ADR-005 | *Polling* de 2 s | Aceita | 15/10/2026 | Candidata a WebSocket (DEC-003 do RFS) |
| ADR-006 | Sem autenticação | Aceita (temporária) | 15/10/2026 | **Deve ser substituída na fase 2** |
| ADR-007 | *Lock* em memória + escrita atômica | Aceita | 15/10/2026 | Cai com ADR-001 |
| ADR-008 | Monólito modular | Aceita | 15/10/2026 | — |
| ADR-009 | Simulador via `TrackingService` | Aceita | 19/10/2026 | — |
| ADR-010 | Isolamento por diretório + validação | Aceita | 15/10/2026 | Evolui para chave de partição |

---

## 20. Riscos técnicos, débitos e trade-offs

### 20.1 Riscos

| ID | Risco | Prob. | Impacto | Mitigação | Contingência | Owner | Risco residual |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RSK-001 | *Lock* em memória não coordena processos: duas instâncias sobre o mesmo `data/` perdem documentos | Média | **Crítico** | Limitar a API a **uma instância**; documentar em §13.4 | Reconstruir a projeção a partir dos eventos | Engenharia | **Alto** enquanto ADR-001 vigorar |
| RSK-002 | Sem autenticação: qualquer chamador opera qualquer tenant e forja `operador_id` | **Alta** | **Crítico** | Uso restrito a `localhost`; declaração explícita em §12 | Desligar o serviço | Arquitetura | **Crítico** — bloqueante para produção |
| RSK-003 | Leitura integral das coleções degrada linearmente com o volume | **Alta** | Alto | Volumetria controlada; gatilhos de migração em §16.6 | Migrar ao banco; arquivar eventos antigos | Engenharia | Médio |
| RSK-004 | Estado do simulador em memória: reinício perde o controle de execução | Média | Baixo | `GET /api/simulador/status`; reinício libera a trava | Reiniciar a API | Engenharia | Baixo |
| RSK-005 | Refugo é terminal: não há retrabalho nem desbloqueio | **Alta** | Médio | Fora de escopo declarado do MVP | Editar o JSON manualmente (**não auditável**) | Produto | Médio — lacuna funcional real |
| RSK-006 | Sem *rate limit* e CORS aberto | Média | Médio | Ambiente local | Proxy com limite | Engenharia | Médio |
| RSK-007 | Sem CI/CD, sem contêiner e **sem repositório Git** | **Alta** | Alto | Scripts documentados e testes executáveis | Inicializar Git imediatamente (DEB-010) | Engenharia | Alto |
| RSK-008 | Janela de corrida entre a verificação de unicidade e a inserção devolve `500` em vez de `409` | Baixa | Baixo | A verificação na persistência impede a duplicata | Repetir a operação | Engenharia | Baixo (DEB-008) |
| RSK-009 | Ausência de *backup*: perda do volume é irrecuperável (RPO infinito) | Média | **Crítico** se houver dado real | Dados sintéticos; `seed` reprodutível | Nenhuma para dado real | Operações | Alto se o protótipo receber dado real |
| RSK-010 | `npm run seed` apaga `data/` sem confirmação | Média | Alto | Aviso no README e nesta seção | Nenhuma | Engenharia | Médio (DEB-006) |
| RSK-011 | Divergência entre evento e projeção por falha entre as três escritas | Baixa | Médio | Evento (fonte da verdade) é gravado primeiro | Reconstruir a projeção | Engenharia | Baixo |
| RSK-012 | Colisão de `_id` por truncar o UUID em 8 caracteres | Muito baixa | Médio | Volumetria pequena | Regerar o identificador | Engenharia | Baixo (DEB-005) |

### 20.2 Débitos técnicos

| ID | Débito | Origem | Esforço | Prioridade |
| --- | --- | --- | --- | --- |
| DEB-001 | Sem autenticação e autorização | ADR-006 | Alto | **P0** |
| DEB-002 | Três escritas sem transação no apontamento | ADR-001/003 | Médio | P1 (resolve-se com o banco) |
| DEB-003 | Sem testes de integração das rotas e do middleware de tenant | Escopo | Baixo | **P1** — melhor relação custo/benefício |
| DEB-004 | Sem validação de schema de entrada (Zod/Valibot) | Escopo | Baixo | P2 |
| DEB-005 | `_id` truncado em 8 caracteres do UUID | Implementação | Baixo | P2 |
| DEB-006 | `seed` destrutivo sem trava | Implementação | Baixo | P2 |
| DEB-007 | `tempo_ciclo_segundos` aceito do cliente | ADR-009 | Baixo | P2 |
| DEB-008 | `Error` comum onde deveria haver `BusinessError` (devolve 500 em vez de 409) | Implementação | **Trivial** | **P1** |
| DEB-009 | Escritas não idempotentes, sem chave de idempotência | Escopo | Médio | P2 |
| DEB-010 | **Projeto não versionado em Git** | Processo | **Trivial** | **P0** |
| DEB-011 | Sem endpoint de *health check* | Escopo | Trivial | P2 |
| DEB-012 | Sem contrato OpenAPI | Escopo | Médio | P1 |
| DEB-013 | Logs não estruturados, sem correlação | Escopo | Baixo | P2 |
| DEB-014 | Cobertura de testes não medida | Processo | Trivial | P2 |

### 20.3 *Trade-offs* conscientes

| Dimensão privilegiada | Dimensão sacrificada | Decisão | Avaliação |
| --- | --- | --- | --- |
| Velocidade de demonstração | Segurança | Sem autenticação (ADR-006) | **Correto para a PoC, intolerável adiante.** O erro seria esquecer que é temporário |
| Simplicidade operacional | Durabilidade e concorrência | Arquivos JSON (ADR-001) | Correto: o objetivo era demonstrar o modelo de documentos, e o Repository Pattern preserva a saída |
| Simplicidade de implementação | Eficiência de rede | *Polling* (ADR-005) | Correto na escala atual; reavaliar com dezenas de clientes |
| Atomicidade do fluxo crítico | Escalabilidade independente | Monólito (ADR-008) | Correto: o domínio não justifica distribuição |
| Consistência dos dados gerados | Isolamento de carga | Simulador via regras (ADR-009) | Correto: dado inválido na demonstração custaria mais que a concorrência de I/O |
| Garantia de isolamento | Facilidade de consulta agregada | Diretório por tenant (ADR-010) | Correto: isolamento é requisito, relatório global não é |

---

## 21. Custos e FinOps

### 21.1 Estado atual

**Custo de infraestrutura: R$ 0,00.** Não há nuvem, licença paga ou serviço gerenciado. Todas as dependências são de licença permissiva (MIT/BSD/Apache-2.0). O único custo é o tempo de engenharia e a estação de trabalho já existente.

### 21.2 Direcionadores de custo da arquitetura alvo

| Direcionador | Relação com a arquitetura | Elasticidade |
| --- | --- | --- |
| Compute da API | Proporcional a apontamentos/s **e ao *polling***: cada aba de Andon gera 30 requisições/min | Elástico (autoscaling) |
| Operações de leitura no banco | Amplificadas pelo *polling* (ADR-005): é o principal item a observar | Elástico |
| Armazenamento | Eventos crescem **monotonicamente** (append-only, sem expurgo): ~500 mil eventos/ano por linha | Fixo e crescente |
| *Backup* e retenção | Proporcional ao volume e à janela de retenção (≥ 5 anos para rastreabilidade) | Fixo |
| Transferência de dados | Baixa: respostas JSON pequenas | Elástico |
| IdP | Por usuário ativo; poucos operadores por linha | Semi-fixo |
| Observabilidade | Por volume de log e métrica ingerido — costuma surpreender | Elástico |

> O *polling* de 2 s é, simultaneamente, uma decisão de arquitetura (ADR-005) e o maior direcionador de custo recorrente da arquitetura alvo. Se o custo de leitura se tornar relevante, a troca por WebSocket/SSE passa a ter justificativa **financeira**, além de técnica.

### 21.3 Mecanismos de controle propostos

- *Tags* obrigatórias por ambiente, tenant e centro de custo em todo recurso provisionado.
- Orçamento por ambiente com alerta em 80 % e 100 %.
- Desligamento programado dos ambientes de desenvolvimento e homologação fora do horário comercial.
- *Rightsizing* trimestral do banco e do compute.
- Política de arquivamento de eventos antigos para armazenamento de baixo custo, preservando a trilha.
- Teto de requisições por cliente, que limita simultaneamente custo e abuso (RSK-006).

### 21.4 Premissas da estimativa

Qualquer estimativa monetária aqui seria especulativa: não há provedor, região, SLA nem volumetria de produção definidos. O compromisso registrado é **metodológico** — estimar por ambiente e por volume quando a fase 4 do roadmap (§23) for autorizada, usando como entrada os direcionadores da §21.2 e a volumetria projetada da §16.1.

---

## 22. Governança, *ownership* e modelo operacional

### 22.1 *Ownership*

| Papel | Responsável | Escopo |
| --- | --- | --- |
| *Owner* do sistema | Gustavo | Visão de produto, priorização, aceite funcional |
| *Owner* técnico / arquiteto | Gustavo | Decisões arquiteturais, ADRs, revisão deste DAS |
| Engenharia | Gustavo | Implementação de `server/`, `web/` e testes |
| Operação | Não aplicável | Não há ambiente compartilhado |

> **Concentração de papéis.** Em um protótipo conduzido por uma pessoa, não há segregação de funções possível. O efeito prático é que **nenhuma decisão passa por revisão independente** — razão pela qual as decisões estão registradas em ADRs explícitos com alternativas e consequências: o registro substitui, parcialmente, o revisor ausente. A primeira contratação da equipe deve restabelecer a revisão por pares.

### 22.2 Componentes e responsáveis

| Componente | Responsável | Criticidade |
| --- | --- | --- |
| `TrackingService` (motor de regras) | Engenharia | **Alta** — qualquer alteração exige os 8 testes verdes |
| `ITrackingRepository` / `JsonTrackingRepository` | Engenharia | Alta |
| `SimulatorService` | Engenharia | Média |
| Rotas e middlewares | Engenharia | Média |
| SPA (`web/`) | Engenharia | Média |
| `seed.ts` e base de demonstração | Engenharia | Média (destrutivo) |
| `DAS.md` / `RFS.md` | Arquitetura | Alta — desatualização corrói a confiança nos artefatos |

### 22.3 Matriz RACI das atividades principais

| Atividade | *Owner* do sistema | Arquiteto | Engenharia |
| --- | --- | --- | --- |
| Alterar regra de negócio | **A** | C | R |
| Criar ou substituir ADR | C | **A/R** | C |
| Alterar o contrato da API | C | **A** | R |
| Migrar a persistência | C | **A** | R |
| Aceitar um release | **A/R** | C | C |
| Aceitar um risco residual | **A** | R | C |

### 22.4 Processo de revisão arquitetural

Toda mudança que afete uma das condições a seguir exige novo ADR e atualização deste documento: contrato da API; schema de documento; regra de negócio em `TrackingService`; mecanismo de isolamento de tenant; tecnologia de persistência; modelo de autenticação. Mudanças internas que não alterem contrato nem regra seguem por revisão de código apenas.

### 22.5 Padrões de aprovação e exceção

Uma exceção a um princípio da §8 só é válida se registrada como ADR (com o princípio contrariado e a justificativa), tiver prazo e responsável definidos e for revisada na próxima revisão arquitetural. ADR-006 (sem autenticação) é o exemplo canônico: exceção explícita, com prazo amarrado à fase 2 do roadmap.

### 22.6 Gestão de obsolescência e ciclo de vida

| Item | Política |
| --- | --- |
| Node.js | Permanecer em versão LTS suportada; revisar a cada release LTS |
| Dependências | Revisão trimestral; atualização de segurança imediata quando houver CI com SCA |
| Express 4 | Avaliar a migração para a versão 5 quando estabilizada |
| React 18 | Avaliar a versão 19 após a estabilização do ecossistema |
| ADR-001 (arquivos JSON) | **Obsolescência programada:** encerra-se na fase 3 do roadmap |
| ADR-006 (sem autenticação) | **Obsolescência programada:** encerra-se na fase 2 |
| Parâmetro `?tenant=` | Depreciar e remover antes da primeira exposição externa |

---

## 23. Roadmap e arquitetura alvo

### 23.1 Arquitetura atual (as-is)

Monólito modular TypeScript em um processo, persistindo coleções JSON em disco, com SPA React consumindo a API por *polling*, isolamento multi-tenant por diretório, sem autenticação, sem infraestrutura provisionada e sem CI/CD. **O protótipo cumpre integralmente o objetivo declarado em `dev.md`:** demonstrar MES, WIP e genealogia com Poka-Yoke e bloqueio por refugo, de forma 100 % digital e multi-tenant.

### 23.2 Arquitetura alvo (to-be)

```
   Usuários ──► CDN (SPA estática)
                    │
                    ▼
            API Gateway / LB  ──► TLS · WAF · rate limit · validação de JWT
                    │
                    ├──► IdP externo (OIDC): autenticação, tenant_id e papel como claims
                    │
                    ▼
            API (N réplicas, stateless, em contêiner)
               routes → TrackingService → ITrackingRepository
                                              │
                                              ▼
                                   MongoTrackingRepository
                                              │
                                              ▼
                        MongoDB gerenciado (partição por tenant_id, índices,
                        transações, réplicas, backup com PITR)
                    │
                    └──► OpenTelemetry → logs/métricas/traces → dashboards e alertas

   Entregue por: IaC (Terraform) + CI/CD com quality gates e rollback automático
```

**O que muda:** persistência, autenticação, infraestrutura, observabilidade, entrega.
**O que permanece intacto:** `domain/types.ts`, `TrackingService`, `SimulatorService`, `ITrackingRepository` e toda a SPA — exatamente o valor arquitetural que ADR-002 preserva.

### 23.3 Fases de transição

| Fase | Objetivo | Entregas | Critério para avançar | Dependências |
| --- | --- | --- | --- | --- |
| **0 — Higiene** (imediata) | Tornar o trabalho rastreável e corrigir débitos triviais | Git inicializado (DEB-010); `BusinessError` nos pontos faltantes (DEB-008); `/health` (DEB-011); trava no `seed` (DEB-006); cobertura medida (DEB-014) | Histórico versionado e 8/8 testes verdes | Nenhuma |
| **1 — Contrato e testes** | Permitir consumo externo com segurança funcional | `openapi.yaml` completo (DEB-012); testes de integração das rotas e do middleware (DEB-003); validação de schema com Zod (DEB-004) | Contrato publicado e rotas cobertas por teste | Fase 0 |
| **2 — Segurança** | Tornar o sistema exponível | OIDC/JWT; autorização por papel; `x-tenant-id` conferido contra o token; CORS restrito; `helmet`; *rate limit*; remoção de `?tenant=`; `tempo_ciclo_segundos` restrito (DEB-007) | **ADR-006 substituída**; RSK-002 fechado | Fase 1 + IdP escolhido |
| **3 — Persistência** | Remover o limite estrutural de escala | `MongoTrackingRepository`; índices da §10.4; `schema_version`; identificadores completos (DEB-005); transações (DEB-002); migração dos dados | **A mesma suíte de 8 testes passa contra o novo repositório**; RSK-001 e RSK-003 fechados | Fase 2 |
| **4 — Infraestrutura e entrega** | Operar em ambiente real | Contêineres; IaC; ambientes dev/hml/prd; CI com quality gates; CD com *rollback*; *backup* com PITR | RTO/RPO da §17.5 demonstrados em teste de restauração | Fase 3 |
| **5 — Observabilidade e operação** | Operar com previsibilidade | Logs estruturados (DEB-013); OpenTelemetry; dashboards; alertas técnicos e de negócio; SLIs/SLOs; *runbooks* | SLOs medidos por 30 dias | Fase 4 |
| **6 — Evolução funcional** | Atender as lacunas de produto | Retrabalho e desbloqueio auditável (RSK-005); gestão de roteiro pela interface; WebSocket/SSE se o custo justificar (ADR-005); relatórios e indicadores | Aceite do *owner* do sistema | Fase 2 (auditoria do desbloqueio exige identidade real) |

### 23.4 Marcos e dependências críticas

1. **Fase 0 é pré-requisito de tudo:** sem Git, não há *rollback* nem evolução segura.
2. **Fase 2 antes da fase 6:** desbloquear um item refugado sem identidade autenticada criaria um furo de auditoria pior que a ausência da funcionalidade.
3. **Fase 3 antes da fase 4:** containerizar e escalar horizontalmente sobre arquivos JSON materializaria RSK-001 em perda de dados.

### 23.5 Itens temporários e estratégia de remoção

| Item temporário | Remoção |
| --- | --- |
| `JsonTrackingRepository` | Substituído na fase 3; pode ser mantido **apenas** como implementação de teste |
| Seletor de operador no cabeçalho | Substituído pela identidade do token na fase 2 |
| `?tenant=` na *query string* | Removido na fase 2 |
| `tempo_ciclo_segundos` aceito do cliente | Restrito a chamador de serviço na fase 2 |
| `seed.ts` como mecanismo de restauração | Substituído por restauração de *backup* na fase 4 |
| *Polling* de 2 s | Reavaliado na fase 6 com base em custo medido |

---

## 24. Rastreabilidade e referências

### 24.1 Artefatos deste projeto

| Artefato | Caminho | Relação com este DAS |
| --- | --- | --- |
| Especificação técnica de origem | `dev.md` | Fonte de PRE-01 a PRE-07, RES-01 a RES-05 e dos schemas da §10 |
| Plano de implementação | `PLANO.md` | Fonte de RES-06 a RES-08 e do roteiro de verificação manual (§18.5) |
| **Requisitos funcionais** | `RFS.md` | Detalha RF, RN, mensagens e critérios de aceite; a §7 (ASRs) referencia suas regras |
| Instruções de execução | `README.md` | *Runbook* mínimo (§15.5) |
| Contrato de API | `openapi.yaml` — **a produzir** | DEB-012 / DEC-005; formalizará a §11 |

### 24.2 Código-fonte (evidência das decisões)

| Decisão / ASR | Evidência no código |
| --- | --- |
| ADR-002, ASR-001 | `server/src/repository/ITrackingRepository.ts` · troca em `server/src/index.ts` |
| ADR-003, ASR-004 | `appendEvento` em `JsonTrackingRepository`; ausência de mutação de evento na interface |
| ADR-004, ASR-007 | `server/src/middleware/tenant.ts` |
| ADR-005, ASR-010 | `web/src/usePolling.ts` · `GET /api/andon` |
| ADR-007, ASR-008 | `mutate()` e `writeAtomic()` em `JsonTrackingRepository` |
| ADR-009, ASR-011 | `server/src/services/SimulatorService.ts` |
| ADR-010, ASR-005/006 | `tenantFile()` em `JsonTrackingRepository` |
| ASR-002, ASR-003, ASR-009, ASR-012 | `TrackingService.apontar()` e `TrackingService.criarOrdem()` |
| Todos os ASRs testáveis | `server/test/tracking.test.ts` (CT-001 a CT-008) |

### 24.3 Diagramas contidos neste documento

| Diagrama | Seção | Nível |
| --- | --- | --- |
| Contexto do sistema | §4.1 | C4 — Nível 1 |
| Contêineres e componentes | §9.1 | C4 — Níveis 2/3 |
| Fluxo do apontamento | §9.6 | Sequência/decisão |
| Modelo conceitual de dados | §10.1 | Entidades e relacionamentos |
| Implantação atual | §13.1 | Implantação |
| Arquitetura alvo | §23.2 | Implantação (to-be) |

### 24.4 Artefatos ausentes (lacunas declaradas de rastreabilidade)

OpenAPI/AsyncAPI, repositório de IaC, *threat model* formal (há apenas o STRIDE resumido da §12.6), plano de testes formal, *runbooks* operacionais (há apenas a lista mínima da §15.5), política corporativa de classificação de informação e evidências de *pipeline* de CI.

### 24.5 Referências externas

| Referência | Uso neste documento |
| --- | --- |
| **Modelo C4** (Simon Brown) | Estrutura dos diagramas de contexto e contêineres |
| **ADR** (Michael Nygard) | Formato dos registros de decisão da §19 |
| **Domain-Driven Design** / **Arquitetura Hexagonal** (Cockburn) | Fundamento de ADR-002 e da separação domínio/infraestrutura |
| **Event Sourcing / CQRS** (Fowler, Young) | Fundamento de ADR-003 |
| **STRIDE** (Microsoft) | Categorias do *threat modeling* (§12.6) |
| **OWASP API Security Top 10** | Base das lacunas listadas em §12.5 |
| **ISA-95 / ISO 9001 / IATF 16949** | Referência conceitual de MES e de rastreabilidade fabril |
| **LGPD** (Lei 13.709/2018) | Base dos requisitos de privacidade (§12.9) |
| **Google SRE Book** | Conceitos de SLI/SLO (§15.4) |
| **Templates DAS/RFS** — *Jornada de Aprendizagem DevOps* | Estrutura e numeração deste documento |

---

# Anexos — modelos reutilizáveis

## A.1 Catálogo de componentes

| ID | Componente | Responsabilidade | Tecnologia | Owner | Criticidade |
| --- | --- | --- | --- | --- | --- |
| CMP-001 | `TrackingService` | Motor de regras: Poka-Yoke, bloqueio, transições, eventos, WIP, rastreabilidade | TypeScript puro | Engenharia | **Alta** |
| CMP-002 | `ITrackingRepository` | Contrato de persistência particionado por tenant | TypeScript (interface) | Arquitetura | **Alta** |
| CMP-003 | `JsonTrackingRepository` | Coleções JSON, *lock* por arquivo, escrita atômica, validação de tenant | Node `fs.promises` | Engenharia | **Alta** |
| CMP-004 | `SimulatorService` | Geração e avanço de lotes pelas regras de negócio | TypeScript | Engenharia | Média |
| CMP-005 | `resolveTenant` | Resolução e validação do tenant | Express middleware | Engenharia | **Alta** |
| CMP-006 | `apiRouter` | 11 endpoints + tradução central de erro | Express Router | Engenharia | Média |
| CMP-007 | `seed.ts` | Base de demonstração determinística (destrutiva) | tsx | Engenharia | Média |
| CMP-008 | SPA — `AppContext` | Contexto global de tenant/posto/operador | React Context | Engenharia | Média |
| CMP-009 | SPA — `Operador` | Fila, apontamento, insumos, nova OP, feedback | React | Engenharia | Média |
| CMP-010 | SPA — `Andon` | Kanban de WIP, finalizados, refugos, modal | React | Engenharia | Média |
| CMP-011 | SPA — `DetalheProduto` | Resumo, linha de tempo e genealogia (reutilizado) | React | Engenharia | Média |
| CMP-012 | SPA — `usePolling` | *Refetch* periódico de 2 s | React Hook | Engenharia | Média |
| CMP-013 | `data/` | Coleções JSON por tenant | Sistema de arquivos | Engenharia | **Alta** |

## A.2 Matriz de integrações

| Origem | Destino | Interface | Protocolo | Autenticação | SLA/Timeout | Observações |
| --- | --- | --- | --- | --- | --- | --- |
| SPA (`web:5173`) | API (`:3001`) | REST `/api/*` | HTTP/1.1 + JSON | **Nenhuma** (header `x-tenant-id` como identificador) | Padrão da plataforma | Proxy do Vite em desenvolvimento; CORS aberto |
| `apiRouter` | `TrackingService` | Chamada de método | In-process | — | — | Síncrona |
| `apiRouter` | `SimulatorService` | `iniciarLote` / `rodando` | In-process | — | — | `202`; execução em *background* |
| `SimulatorService` | `TrackingService` | `criarOrdem` / `apontar` | In-process | — | 300 ms entre passos | Sujeito às mesmas regras |
| `*Service` | `ITrackingRepository` | 13 métodos com `tenantId` | In-process | — | — | Ponto de troca de persistência |
| `JsonTrackingRepository` | `./data` | `readFile` / `rename` | POSIX fs | Permissões do SO | — | Escrita atômica; *lock* por arquivo |
| `seed.ts` | `./data` | Escrita direta | POSIX fs | Permissões do SO | — | **Destrutivo** |
| Sistema | **Terceiros** | — | — | — | — | **Nenhuma integração externa no MVP** |

## A.3 Matriz de ASRs

| ID | Requisito | Fonte | Prioridade | Impacto arquitetural | Evidência |
| --- | --- | --- | --- | --- | --- |
| ASR-001 | Regras independentes da persistência | `dev.md` §5.3 | Alta | Inversão de dependência de todo o backend | ADR-002 · `ITrackingRepository` |
| ASR-002 | Poka-Yoke de sequência | `dev.md` §5.1 | Alta | Consulta ao histórico antes de cada escrita | CT-002 |
| ASR-003 | Bloqueio por refugo | `dev.md` §5.2 | Alta | Campo de bloqueio na projeção | CT-005 |
| ASR-004 | Trilha imutável | `dev.md` §4.D | Alta | Contrato sem mutação de evento | `ITrackingRepository` |
| ASR-005 | Isolamento por tenant | `dev.md` §1.3 | Alta | Particionamento físico | CT-006 · ADR-010 |
| ASR-006 | Anti *path traversal* | Segurança | Alta | *Allowlist* antes de compor caminho | CT-008 |
| ASR-007 | Apenas tenant ATIVO opera | Negócio | Média | Middleware obrigatório | `resolveTenant` |
| ASR-008 | Sem perda sob concorrência | Integridade | Alta | *Lock* por arquivo + escrita atômica | CT-007 · ADR-007 |
| ASR-009 | Número de série único por tenant | `dev.md` §4.C | Alta | Verificação dupla (regra + persistência) | CT-001 |
| ASR-010 | Andon com atraso ≤ 2 s | `dev.md` §6 | Média | *Polling* + endpoint agregado | `usePolling` · ADR-005 |
| ASR-011 | Simulador sujeito às regras | `PLANO.md` | Média | Simulador não escreve evento direto | ADR-009 |
| ASR-012 | Genealogia obrigatória onde aplicável | `dev.md` §4.E | Média | Genealogia na mesma operação do apontamento | CT-003 |
| ASR-013 | Dados inspecionáveis | `dev.md` §1.2 | Baixa | JSON indentado | `JSON.stringify(docs, null, 2)` |

## A.4 Registro de ADR

| ADR | Decisão | Status | Data | Motivação | Consequência |
| --- | --- | --- | --- | --- | --- |
| ADR-001 | Persistência em arquivos JSON | Aceita | 15/10/2026 | PoC sem infraestrutura, preservando modelo documental | Sem transações nem índices; concorrência de um processo |
| ADR-002 | Repository Pattern | Aceita | 15/10/2026 | Migração a NoSQL sem tocar regras | Migração localizada; interface sem transação |
| ADR-003 | Eventos append-only + projeção | Aceita | 15/10/2026 | Auditoria imutável com leitura rápida | Duas escritas a manter coerentes |
| ADR-004 | Tenant via header | Aceita | 15/10/2026 | Rotas limpas e troca instantânea | Identificador não é credencial |
| ADR-005 | *Polling* de 2 s | Aceita | 15/10/2026 | "Tempo real" sem estado de conexão | Atraso de 2 s; custo de leitura |
| ADR-006 | Sem autenticação | Aceita (temporária) | 15/10/2026 | Foco no fluxo fabril | **Bloqueante para produção** |
| ADR-007 | *Lock* em memória + escrita atômica | Aceita | 15/10/2026 | Evitar perda em *read-modify-write* | Limita a API a uma instância |
| ADR-008 | Monólito modular | Aceita | 15/10/2026 | Domínio coeso, fluxo atômico | Escala em bloco |
| ADR-009 | Simulador via `TrackingService` | Aceita | 19/10/2026 | Garantir dados válidos na demonstração | Concorre com o operador pelos arquivos |
| ADR-010 | Isolamento por diretório + validação | Aceita | 15/10/2026 | Isolamento verificável, não por filtro | Consulta agregada exige varredura |

## A.5 Matriz de riscos

| ID | Risco | Probabilidade | Impacto | Mitigação | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- |
| RSK-001 | *Lock* não coordena processos | Média | Crítico | Uma única instância de API | Engenharia | **Aberto (aceito)** |
| RSK-002 | Sem autenticação | Alta | Crítico | Uso restrito a `localhost` | Arquitetura | **Aberto (bloqueante)** |
| RSK-003 | Leitura integral O(n) | Alta | Alto | Volumetria controlada; gatilhos de migração | Engenharia | Aberto (aceito) |
| RSK-004 | Estado do simulador em memória | Média | Baixo | Endpoint de status | Engenharia | Aberto (aceito) |
| RSK-005 | Refugo terminal, sem retrabalho | Alta | Médio | Fora de escopo declarado | Produto | Aberto |
| RSK-006 | Sem *rate limit*; CORS aberto | Média | Médio | Ambiente local | Engenharia | Aberto |
| RSK-007 | Sem CI/CD e sem Git | Alta | Alto | Scripts e testes documentados | Engenharia | **Aberto — ação imediata** |
| RSK-008 | Corrida devolve 500 em vez de 409 | Baixa | Baixo | Verificação na persistência | Engenharia | Aberto (DEB-008) |
| RSK-009 | Sem *backup*; RPO infinito | Média | Crítico com dado real | Apenas dados sintéticos | Operações | Aberto |
| RSK-010 | `seed` destrutivo sem trava | Média | Alto | Aviso documentado | Engenharia | Aberto (DEB-006) |
| RSK-011 | Divergência evento ↔ projeção | Baixa | Médio | Evento gravado primeiro | Engenharia | Aberto (aceito) |
| RSK-012 | Colisão de `_id` truncado | Muito baixa | Médio | Volumetria pequena | Engenharia | Aberto (DEB-005) |

## A.6 NFRs e metas técnicas

| Categoria | Métrica | Meta | Método de validação |
| --- | --- | --- | --- |
| Desempenho | `POST /api/apontamentos` (p95) | < 300 ms (local) / < 500 ms (alvo) | Medição manual; teste de carga na fase 4 |
| Desempenho | `GET /api/andon` (p95) | < 200 ms | Medição manual |
| Desempenho | Atraso de atualização do Andon | ≤ 2 s + latência | Intervalo de `usePolling` |
| Integridade | Perda de documentos em 30 escritas simultâneas | 0 | **CT-007** |
| Integridade | Mutação de evento existente | 0 (impossível pelo contrato) | Inspeção de `ITrackingRepository` |
| Isolamento | Vazamento entre tenants | 0 | **CT-006**, **CT-008** |
| Conformidade | Tentativas de salto de etapa aceitas | 0 | **CT-002** |
| Conformidade | Apontamentos aceitos em item bloqueado | 0 | **CT-005** |
| Portabilidade | Linhas de regra alteradas ao trocar a persistência | 0 | Suíte executada contra o novo repositório |
| Manutenibilidade | Erros de TypeScript | 0 | `tsc --noEmit` nos dois *workspaces* |
| Manutenibilidade | Cobertura de `TrackingService` | ≥ 80 % (proposto) | `vitest --coverage` (**não configurado** — DEB-014) |
| Disponibilidade | Disponibilidade mensal | **Não aplicável na PoC** / 99,5 % (alvo) | Monitoramento na fase 5 |
| Recuperação | RPO | **∞ hoje** / < 15 min (alvo) | Teste de restauração na fase 4 |
| Recuperação | RTO | Minutos (manual) / < 4 h (alvo, desastre) | Exercício de DR na fase 4 |
| Segurança | Vulnerabilidades altas/críticas em dependências | 0 | `npm audit` (**não executado em CI** — RSK-007) |
| Segurança | Endpoints autenticados | **0 % hoje** / 100 % (alvo) | Revisão na fase 2 |
| Capacidade | Tamanho de arquivo de coleção | < 5 MB (gatilho de migração) | Inspeção de `data/` |

## A.7 Checklist de aprovação arquitetural

| Item | Evidência | Responsável | Status |
| --- | --- | --- | --- |
| Escopo e premissas acordados | §1, §5 deste DAS | Owner do sistema | **Concluído** |
| Visão lógica e de dados documentadas | §9, §10 | Arquitetura | **Concluído** |
| ASRs identificados e verificáveis | §7, A.3 | Arquitetura | **Concluído** |
| Decisões registradas em ADR | §19, A.4 | Arquitetura | **Concluído** |
| Riscos e débitos explícitos com owner | §20, A.5 | Arquitetura | **Concluído** |
| Regras críticas cobertas por teste | `server/test/tracking.test.ts` (8/8) | Engenharia | **Concluído** |
| Isolamento multi-tenant verificado | CT-006, CT-008 | Engenharia | **Concluído** |
| Segurança revisada | §12 | Segurança | **Reprovado para produção** — RSK-002 aberto por decisão (ADR-006) |
| RTO/RPO definidos | §17.5 | Operações | **Pendente** — RPO infinito; aceitável só com dados sintéticos |
| Observabilidade definida | §15 | Operações | **Pendente** — apenas `console.*` |
| *Rollback* validado | §14 | Engenharia | **Pendente** — não há Git nem *pipeline* (DEB-010) |
| Contrato de API publicado | — | Arquitetura | **Pendente** — DEB-012 |
| Testes de integração das rotas | — | Engenharia | **Pendente** — DEB-003 |
| *Backup* e restauração testados | §10.8 | Operações | **Pendente** — não existem |

> **Veredito de aprovação.** Este DAS está **aprovado para a fase de protótipo** e **expressamente reprovado para ambiente compartilhado ou produtivo**. As condições de liberação são as fases 0 a 4 do roadmap (§23.3), com fechamento obrigatório de RSK-002 (autenticação), RSK-001 (persistência), RSK-007 (versionamento e CI/CD) e RSK-009 (*backup*).

---

## Glossário

| Termo | Definição |
| --- | --- |
| **ADR** | *Architecture Decision Record* — registro de decisão arquitetural com contexto, alternativas e consequências. |
| **Andon** | Painel de sinalização visual do estado da produção; origem no Sistema Toyota de Produção. Aqui, a tela Kanban com WIP por estação. |
| **Apontamento** | Registro da passagem de um item por uma estação, com resultado aprovado ou reprovado. |
| **Append-only** | Coleção em que documentos são apenas acrescentados, nunca alterados ou removidos. |
| **ASR** | *Architecturally Significant Requirement* — requisito que condiciona ou altera a arquitetura. |
| **C4** | Modelo de diagramas em quatro níveis: contexto, contêineres, componentes e código. |
| **CQRS** | *Command Query Responsibility Segregation* — separação entre o modelo de escrita e o de leitura. |
| **Control plane** | Camada de gestão do SaaS: cadastro de tenants e catálogo de usuários. |
| **DAS** | Documento de Arquitetura de Sistemas — este documento. |
| **DLQ** | *Dead Letter Queue* — fila de mensagens não processáveis. Não aplicável a este sistema. |
| **Event Sourcing** | Padrão em que a fonte da verdade é a sequência de eventos, não o estado atual. |
| **Genealogia** | Vínculo rastreável entre um produto e os insumos (lotes ou séries) nele consumidos. |
| **Guard clause** | Verificação no início de uma função que interrompe a execução quando a condição não é satisfeita. |
| **IaC** | *Infrastructure as Code* — infraestrutura declarada em código versionado. |
| **IdP** | *Identity Provider* — provedor de identidade (autenticação). |
| **MES** | *Manufacturing Execution System* — sistema de execução da manufatura, entre o ERP e o piso de fábrica. |
| **Multi-tenant** | Arquitetura em que uma instância atende múltiplos clientes com dados isolados. |
| **NFR** | *Non-Functional Requirement* — requisito não funcional (desempenho, segurança, disponibilidade). |
| **OIDC** | *OpenID Connect* — camada de identidade sobre OAuth 2.0. |
| **OP** | Ordem de Produção — neste sistema, representa **um item unitário** identificado por número de série. |
| **Poka-Yoke** | Dispositivo à prova de erro; aqui, a validação que impede apontar a etapa N sem aprovação na etapa N−1. |
| **Polling** | Consulta periódica do cliente ao servidor em substituição a notificação ativa (*push*). |
| **Projeção** | Visão materializada derivada de eventos, mantida para leitura rápida (`ordens_producao`). |
| **Refugo** | Item reprovado e descartado do fluxo normal; neste sistema, bloqueado para novos apontamentos. |
| **Repository Pattern** | Padrão que abstrai a persistência atrás de uma interface, isolando o domínio da tecnologia de dados. |
| **RFS** | Requisitos Funcionais do Sistema — documento complementar a este. |
| **RPO** | *Recovery Point Objective* — perda máxima de dados tolerada, medida em tempo. |
| **RTO** | *Recovery Time Objective* — tempo máximo tolerado para restabelecer o serviço. |
| **SCA** | *Software Composition Analysis* — análise de vulnerabilidades em dependências. |
| **SAST / DAST** | Análise estática / dinâmica de segurança da aplicação. |
| **SLI / SLO / SLA** | Indicador / objetivo / acordo de nível de serviço. |
| **SPA** | *Single Page Application* — aplicação web de página única. |
| **SPOF** | *Single Point of Failure* — ponto único de falha. |
| **STRIDE** | Taxonomia de ameaças: *Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege*. |
| **Tenant** | Cliente/empresa que utiliza a plataforma de forma isolada. |
| **WIP** | *Work in Process* — itens em processamento na linha, ainda não finalizados nem refugados. |

---

*Documento gerado com base nos templates da Jornada de Aprendizagem DevOps (`Template_DAS_Completo.pdf`) e alinhado ao código implementado em `server/`, `web/` e `data/` em 29/10/2026.*
