# RFS — Requisitos Funcionais do Sistema

**Sistema SaaS de Rastreamento de Linha de Produção (MES / WIP / Genealogia)**

| Campo | Conteúdo |
| --- | --- |
| **Projeto** | Rastreamento de Linha de Produção — plataforma SaaS multi-tenant (MES / WIP / Genealogia) |
| **Versão** | 1.0 |
| **Status** | Aprovado para a fase de protótipo (PoC/MVP) |
| **Responsável** | Gustavo — Produto e Engenharia |
| **Data** | 29/10/2026 |

---

## Controle do documento

| Versão | Data | Autor | Alteração | Aprovador |
| --- | --- | --- | --- | --- |
| 0.1 | 15/10/2026 | Gustavo | Criação do documento a partir da especificação técnica `dev.md` | — |
| 0.2 | 19/10/2026 | Gustavo | Catálogo de RF-001 a RF-031 e regras RN-001 a RN-019 | — |
| 1.0 | 29/10/2026 | Gustavo | Alinhamento integral ao comportamento implementado, incluindo mensagens e códigos HTTP reais; matriz de rastreabilidade ligada aos testes automatizados; versão aprovada | Gustavo |

### Distribuição e classificação

- **Classificação:** Interno
- **Público-alvo:** Produto, Engenharia, Qualidade, Arquitetura, Operações de linha
- **Repositório oficial:** `rastreamento/RFS.md` (versionado junto ao código-fonte)
- **Periodicidade de revisão:** por release — e sempre que uma regra de negócio for alterada em `TrackingService`

---

## Sumário

1. Objetivo do documento
2. Visão geral do produto/sistema
3. Escopo funcional
4. Atores, perfis e permissões
5. Premissas, restrições e dependências
6. Jornadas e fluxos funcionais
7. Catálogo de requisitos funcionais
8. Regras de negócio
9. Validações e mensagens
10. Integrações funcionais
11. Notificações e comunicações
12. Relatórios, consultas e dashboards
13. Auditoria e histórico funcional
14. Requisitos de usabilidade e acessibilidade funcional
15. Requisitos não funcionais relacionados
16. Critérios gerais de aceite e Definition of Done
17. Matriz de rastreabilidade
18. Pendências, dúvidas e decisões funcionais
- Modelo detalhado de requisito funcional (fichas de RF)
- Exemplos completos
- Tabelas reutilizáveis
- Checklist de qualidade do RFS
- Glossário

---

## 1. Objetivo do documento

### 1.1 Finalidade

Este RFS especifica **o que** o Sistema de Rastreamento de Linha de Produção deve fazer, em linguagem verificável, para que desenvolvimento, teste, homologação e manutenção trabalhem sobre o mesmo entendimento. Cada requisito é escrito para ser **testável**: há critério de aceite objetivo, mensagem de erro exata quando aplicável e vínculo com a regra de negócio que o governa.

### 1.2 Como este documento é utilizado

| Fase | Uso |
| --- | --- |
| Desenvolvimento | Fonte das regras a implementar em `TrackingService` e das telas da SPA |
| Teste | Base dos casos CT-001 a CT-008 (automatizados) e do roteiro manual (§16.3) |
| Homologação | Checklist de aceite funcional por requisito |
| Manutenção | Referência para avaliar impacto de qualquer alteração de comportamento |
| Suporte | Catálogo de mensagens (§9) para interpretar o que o operador relatou |

### 1.3 Escopo do RFS

**Coberto:** comportamento funcional da API e das quatro telas do protótipo; regras de negócio do motor de rastreamento; validações e mensagens; consultas e painéis; auditoria funcional.

**Não coberto:** arquitetura, modelo de dados físico, infraestrutura, estratégia de testes e decisões técnicas — todos registrados no `DAS.md`; projeto visual e guia de estilo; contrato formal da API em OpenAPI (pendência **DEC-005**).

### 1.4 Público-alvo

Produto (prioriza), Engenharia (implementa), Qualidade (verifica), Arquitetura (avalia impacto arquitetural) e Operações de linha (valida aderência ao processo fabril real).

### 1.5 Relação com outros documentos

| Documento | Relação |
| --- | --- |
| `dev.md` | Especificação técnica de origem: premissas, schemas e regras de negócio primárias |
| `PLANO.md` | Plano de implementação; define escopo do MVP e roteiro de verificação manual |
| `DAS.md` | Arquitetura, ASRs, ADRs, riscos e NFRs. Os ASRs do DAS referenciam as regras deste RFS |
| `README.md` | Instruções de execução |
| `openapi.yaml` | Contrato de API — **a produzir** (DEC-005) |

### 1.6 Regra para alterações e versionamento dos requisitos

1. Identificadores (`RF-NNN`, `RN-NNN`, `MSG-NNN`) são **estáveis e nunca reutilizados**. Um requisito removido tem o status alterado para `Removido`, preservando o histórico.
2. Alteração de comportamento exige: atualização do RF e da RN correspondentes, atualização ou criação do caso de teste e registro no controle de versões deste documento.
3. Mudança em mensagem exibida ao usuário exige atualização da §9 — as mensagens são **parte do contrato funcional**, pois dois testes automatizados verificam o texto exato.
4. Novo requisito nasce com `Status = Em análise` e só vai a `Aprovado` com critério de aceite objetivo.
5. Versão `menor` para inclusão de requisito; versão `maior` para alteração incompatível de comportamento.

---

## 2. Visão geral do produto/sistema

### 2.1 Problema resolvido

Linhas de montagem de pequeno e médio porte controlam a execução em papel ou planilhas. Daí decorrem quatro problemas concretos que este sistema atende:

| Problema | Consequência atual | O que o sistema faz |
| --- | --- | --- |
| Não há garantia de que o produto cumpriu todas as etapas | Produto embalado sem teste funcional | Recusa o apontamento fora de ordem (RN-003) |
| Peça defeituosa continua avançando | Retrabalho caro, ou pior, entrega de produto defeituoso | Bloqueia o item na reprovação (RN-004) |
| WIP invisível | Gargalos descobertos no fim do turno | Painel Andon atualizado a cada 2 s (RF-019) |
| Rastreabilidade de insumo inexistente | Recall abrange a produção inteira | Genealogia pai→insumo por estação (RF-012, RF-025) |

### 2.2 Usuários e perfis

Operador de produção, gestor/supervisor de linha, analista de qualidade e administrador SaaS — detalhados na §4. **Nenhum é autenticado no MVP** (RES-05): tenant, posto e operador são escolhidos em seletores no cabeçalho da aplicação.

### 2.3 Capacidades principais

1. Abrir ordem de produção para um item identificado por número de série.
2. Apontar passagem (aprovação/reprovação) por estação, com operador e parâmetros de processo.
3. Validar automaticamente a sequência do roteiro (Poka-Yoke).
4. Bloquear itens refugados.
5. Registrar a genealogia de insumos consumidos.
6. Exibir WIP por estação em painel de controle.
7. Consultar a linha de tempo completa de um item.
8. Simular a linha em funcionamento com lotes automáticos.

### 2.4 Canais

| Canal | Descrição |
| --- | --- |
| **Web (SPA)** | Canal primário e único para pessoas: `http://localhost:5173` — quatro superfícies (Posto do Operador, Andon, Rastreabilidade, Simulador) |
| **API REST** | `http://localhost:3001/api` — consumida pela SPA; utilizável diretamente para integração ou teste |
| **Linha de comando** | `npm run seed` para preparar a base de demonstração |

Não há aplicativo móvel, desktop nem coletor de dados — a premissa do projeto é a ausência de periféricos físicos (PRE-01).

### 2.5 Sistemas externos relevantes

**Nenhum.** O MVP não integra ERP, MRP, WMS, PLM, provedor de identidade ou serviço de mensageria (§10).

---

## 3. Escopo funcional

### 3.1 Funcionalidades incluídas (MVP)

| Grupo | Funcionalidades | RFs |
| --- | --- | --- |
| Contexto multi-tenant | Listar tenants, selecionar tenant ativo, resolver e validar tenant em toda operação | RF-001 a RF-003 |
| Configuração de linha | Listar operadores, listar roteiro, selecionar posto ativo, selecionar operador ativo | RF-004 a RF-007 |
| Execução | Criar OP, consultar fila do posto, processar próximo, aprovar, reprovar/refugar | RF-008 a RF-012 |
| Regras de proteção | Poka-Yoke, bloqueio por refugo, apontamento duplicado, item finalizado | RF-013 a RF-016 |
| Registro | Genealogia de insumos, evento imutável, tempo de ciclo | RF-017 a RF-019 |
| Monitoramento | Andon com WIP, finalizados e refugos, atualização automática, abrir detalhe | RF-020 a RF-023 |
| Rastreabilidade | Buscar por série, linha de tempo, genealogia vinculada, sugestões de busca | RF-024 a RF-027 |
| Simulação | Disparar lote, consultar status, impedir simulações concorrentes | RF-028 a RF-030 |
| Suporte | Feedback visual de sucesso e erro, carga inicial de dados | RF-031 a RF-032 |

### 3.2 Funcionalidades explicitamente fora de escopo

| Item fora de escopo | Justificativa | Pendência |
| --- | --- | --- |
| **Autenticação e login** | O objetivo do MVP é demonstrar o fluxo fabril; a identidade é declarativa | **DEC-001** |
| **Desbloqueio e retrabalho de item refugado** | Exige decisão de processo e auditoria de quem autorizou; sem identidade real, criaria furo de auditoria | **DEC-002** |
| **Autorização por papel** | `OPERADOR`/`GESTOR` existe como dado, mas não restringe operação | DEC-001 |
| **Cadastro e edição de roteiro pela interface** | Estações são configuradas via `seed`; a UI é somente leitura | **DEC-004** |
| **Cadastro de tenants e usuários pela interface** | Control plane atendido pelo `seed` | DEC-004 |
| **Atualização por WebSocket** | *Polling* de 2 s atende o requisito de percepção de tempo real | **DEC-003** |
| **Relatórios exportáveis (CSV/PDF)** | Nenhuma exportação implementada | **DEC-006** |
| **Notificações (e-mail, SMS, push)** | Nenhum canal assíncrono no MVP (§11) | — |
| **Roteiros não lineares** (desvio, paralelismo, retorno) | O modelo suporta apenas sequência linear (PRE-04) | DEC-004 |
| **Reabertura ou cancelamento de OP** | Uma vez criada, a OP só avança, finaliza ou é refugada | DEC-002 |
| **Múltiplos itens por OP (quantidade)** | Uma OP representa **um item unitário** | — |
| **Banco de dados real** | Persistência em arquivos JSON por decisão de projeto | DAS §23 fase 3 |
| **Periféricos físicos** (leitor, RFID, sensor) | Premissa fundamental do projeto (PRE-01) | — |

### 3.3 Fases e releases cobertos

Este documento cobre integralmente o **MVP (release 1.0)**. Todos os requisitos catalogados na §7 estão **implementados e verificados**. A evolução funcional prevista está na §18 (pendências DEC-001 a DEC-007) e no roadmap do `DAS.md` §23.

### 3.4 Dependências funcionais

| Dependência | Natureza | Impacto se ausente |
| --- | --- | --- |
| Base de dados semeada (`npm run seed`) | Pré-requisito de uso | Sem tenants, a SPA não carrega contexto: exibe "Carregando… (a API está rodando?)" |
| Tenant com roteiro de estações configurado | Pré-requisito de operação | `POST /api/ordens` responde `422 Tenant sem roteiro de estações configurado.` |
| Tenant com `status = ATIVO` | Pré-requisito de operação | Toda rota operacional responde `403` |
| API em execução na porta 3001 | Pré-requisito técnico | A SPA exibe a mensagem de erro sem perder o conteúdo já carregado (RF-031) |

---

## 4. Atores, perfis e permissões

### 4.1 Atores humanos

| Ator | Descrição e responsabilidade | Autenticação | Permissões principais | Restrições |
| --- | --- | --- | --- | --- |
| **AT-01 — Operador de Produção** | Executa o trabalho no posto e registra o resultado de cada item | **Nenhuma.** Selecionado em lista; `operador_id` enviado no corpo da requisição | Consultar a fila do seu posto; criar OP (apenas na primeira estação); aprovar; reprovar/refugar; registrar insumos | Não pode desbloquear item refugado (ninguém pode — DEC-002); não pode alterar roteiro |
| **AT-02 — Gestor / Supervisor de Linha** | Monitora o andamento, identifica gargalos e acompanha refugo | Nenhuma | Visualizar o Andon; abrir o detalhe de qualquer item; consultar rastreabilidade; disparar simulação | Não altera roteiro nem desbloqueia itens |
| **AT-03 — Analista de Qualidade** | Investiga não conformidades e responde a recall | Nenhuma | Consultar rastreabilidade e genealogia de qualquer item do tenant | Não aponta nem altera dados |
| **AT-04 — Administrador SaaS** | Cadastra tenants, usuários e roteiros | Nenhuma | Operar o `seed`; editar os arquivos de `data/` | **Não há interface:** atua por linha de comando e arquivos (DEC-004) |

> **Declaração explícita.** Como não há autenticação (RES-05, DEC-001), os perfis acima são **funcionais e organizacionais, não impostos tecnicamente**. Qualquer usuário com acesso à aplicação executa qualquer operação do tenant selecionado. A matriz da §4.4 descreve a intenção de projeto e a especificação da futura autorização, não um controle vigente.

### 4.2 Ator sistêmico

| Ator | Descrição | Acionamento | Comportamento |
| --- | --- | --- | --- |
| **AT-05 — Simulador de Linha** | Substitui coletores e sensores físicos, gerando movimento real na linha | `POST /api/simulador/lote` (botão no cabeçalho) | Cria N peças e as avança **pelas mesmas regras de negócio** do operador humano, com ~10 % de reprovação e paradas em estações variadas (RN-018) |

### 4.3 Relacionamento entre perfis

```
   AT-04 Administrador SaaS
      │ cadastra tenant, usuários e roteiro (via seed)
      ▼
   Tenant ATIVO ──► habilita o trabalho de:
      │
      ├── AT-01 Operador .......... produz eventos de passagem
      │        │
      │        ▼
      ├── AT-02 Gestor ............ consome WIP e refugo no Andon
      ├── AT-03 Qualidade ......... consome a trilha e a genealogia
      └── AT-05 Simulador ......... produz eventos como se fosse um operador
```

Todos os atores operam **sempre dentro de um único tenant por vez**: o tenant selecionado no cabeçalho determina integralmente o conjunto de dados visível (RN-013).

### 4.4 Matriz de permissões (intenção de projeto)

| Funcionalidade | AT-01 Operador | AT-02 Gestor | AT-03 Qualidade | AT-04 Admin |
| --- | --- | --- | --- | --- |
| Selecionar tenant ativo | Sim | Sim | Sim | Sim |
| Listar roteiro e operadores | Sim | Sim | Sim | Sim |
| Consultar fila do posto | Sim | Sim | Não | Sim |
| Criar OP | Sim (1ª estação) | Não | Não | Sim |
| Aprovar apontamento | Sim | Não | Não | Sim |
| Reprovar / refugar | Sim | Não | Não | Sim |
| Registrar insumos | Sim | Não | Não | Sim |
| Visualizar Andon | Sim | Sim | Sim | Sim |
| Consultar rastreabilidade | Sim | Sim | Sim | Sim |
| Disparar simulação | Não | Sim | Não | Sim |
| Alterar roteiro | Não | Não | Não | Sim (via arquivo) |
| Desbloquear refugo | **Não** | **Não** | **Não** | **Não** (DEC-002) |

> **Estado atual da matriz:** não implementada. Hoje, todas as células são efetivamente "Sim" para qualquer usuário. Esta matriz é o requisito de entrada da implementação de autorização (DEC-001).

---

## 5. Premissas, restrições e dependências

### 5.1 Premissas de negócio

| ID | Premissa | Impacto na especificação |
| --- | --- | --- |
| PRE-01 | **Não há periféricos físicos.** Toda entrada vem de tela ou do simulador | Nenhum RF trata leitura de código de barras, RFID ou sensor; o número de série é **digitado ou selecionado na fila** |
| PRE-02 | Uma **OP representa um item unitário**, identificado por número de série | Não existe campo de quantidade; não há apontamento parcial de lote |
| PRE-03 | O **roteiro é linear**: estação N → N+1, sem desvio nem paralelismo | RN-003 compara apenas `ordem_sequencial − 1`; `proxima_estacao_padrao` aponta para uma única estação |
| PRE-04 | O roteiro é **estável durante a vida do item** | Não há tratamento para item em curso quando o roteiro muda |
| PRE-05 | O operador conhece o número de série do item em mãos | O campo de série é digitação livre, com apoio da fila e do botão "Processar Próximo" |
| PRE-06 | A decisão de retrabalho é **humana e externa ao sistema** | O sistema apenas bloqueia; não há fluxo de disposição de refugo |
| PRE-07 | Os dados do protótipo são **sintéticos** | Nomes de operadores são fictícios |

### 5.2 Restrições

| ID | Restrição | Origem | Efeito funcional |
| --- | --- | --- | --- |
| RES-01 | Eventos de passagem são **imutáveis**: nunca editados nem removidos | `dev.md` §4.D | Não existe RF de correção de apontamento. Um erro de apontamento permanece na trilha |
| RES-02 | Mensagem de erro de sequência padronizada: `Etapa obrigatória pendente: EST_XX` | `dev.md` §5.1 | Texto literal verificado por teste automatizado (CT-002) |
| RES-03 | Isolamento total entre tenants, em dados e visualização | `dev.md` §1.3 | Nenhuma consulta retorna dado de outro tenant; não há relatório consolidado entre tenants |
| RES-04 | Toda rota operacional exige o header `x-tenant-id` | `PLANO.md` | Chamada sem o header falha com `400`, antes de qualquer validação funcional |
| RES-05 | Sem autenticação no MVP | `PLANO.md` | `operador_id` é declarativo; a atribuição de um apontamento **não é prova de autoria** |
| RES-06 | Atualização por *polling* de 2 s | `PLANO.md` | O Andon pode exibir estado com até 2 s de atraso — comportamento esperado, não defeito |
| RES-07 | Número de série **único por tenant** | `dev.md` §4.C | A mesma série pode existir em tenants diferentes sem conflito |
| RES-08 | A primeira estação do roteiro é a de menor `ordem_sequencial` | Implementação | A OP nasce sempre nessa estação; não há escolha de ponto de entrada |

### 5.3 Dependências funcionais e cadastros prévios

| Dependência | Deve existir antes de | Consequência se ausente |
| --- | --- | --- |
| `data/_system/tenants.json` com ≥ 1 tenant `ATIVO` | Qualquer uso da aplicação | A SPA não carrega o contexto e exibe "Carregando… (a API está rodando?)" |
| `data/tenants/{id}/estacoes.json` com ≥ 1 estação | Criar OP e apontar | `422 Tenant sem roteiro de estações configurado.` |
| `data/_system/usuarios.json` com ≥ 1 operador do tenant | Apontar pela interface | O seletor de operador fica vazio; o simulador usa `OP_SIMULADOR` como *fallback* |
| Estação com `registra_insumos: true` | Exigir genealogia | Sem a marcação, o formulário de insumos não é exibido e a genealogia é opcional |
| API em execução | Qualquer tela | Mensagem de erro exibida, preservando o conteúdo já carregado |

### 5.4 Limitações conhecidas da versão

1. **Refugo é terminal.** Não há como reverter, retrabalhar ou desbloquear (DEC-002).
2. **Apontamento não pode ser corrigido.** A imutabilidade (RES-01) impede estorno; um erro humano fica registrado.
3. **Sem autorização.** Qualquer usuário faz qualquer operação (DEC-001).
4. **Andon limita a exibição a 20 itens** nas colunas Finalizados e Refugo, embora o **total** exibido seja completo (RN-019).
5. **Roteiro somente leitura** pela interface (DEC-004).
6. **Sem exportação de dados** (DEC-006).
7. **`npm run seed` apaga todos os dados** sem confirmação.
8. **Uma simulação por tenant por vez** (RN-017).

---

## 6. Jornadas e fluxos funcionais

### J1 — Produção normal, ponta a ponta (caminho feliz)

- **Gatilho:** chega um item novo para produzir.
- **Ator principal:** AT-01 Operador.
- **Pré-condições:** tenant `ATIVO` selecionado; roteiro configurado; operador selecionado.

**Passos:**

1. O operador do posto `EST_01` seleciona seu tenant, posto e nome no cabeçalho.
2. Em "Nova OP", informa número de série, modelo e lote, e confirma.
3. O sistema cria a OP com `status = AGUARDANDO` em `EST_01` e exibe `OP criada: <série> na fila de <estação>`.
4. O item aparece na fila do posto (atualizada a cada 2 s).
5. O operador clica em "Processar Próximo" (ou no item da fila) e a série é preenchida no campo.
6. Clica em **✔ Aprovar**.
7. O sistema valida as regras, grava o evento imutável, avança o item para `EST_02` e exibe `<série> aprovado → Montagem de Componentes` em faixa verde.
8. O operador de `EST_02` seleciona seu posto, informa a série, preenche **tipo do componente** e **série/lote do insumo**, e aprova.
9. O sistema registra a genealogia junto ao evento e avança para `EST_03`.
10. Os operadores de `EST_03` e `EST_04` repetem o apontamento.
11. Na aprovação em `EST_04` (cujo `proxima_estacao_padrao` é `null`), o sistema define `status = FINALIZADO`, zera a estação atual e exibe `<série> aprovado → FINALIZADO`.

- **Resultado esperado:** item finalizado, com quatro eventos aprovados na trilha e os insumos vinculados.
- **Variações:** a OP pode ser criada pelo simulador (J6) em vez de manualmente.
- **Exceções:** qualquer violação de regra interrompe o passo correspondente e devolve a mensagem da §9, sem gravar nada.

### J2 — Tentativa de salto de etapa (Poka-Yoke)

- **Gatilho:** o item chega fisicamente a um posto sem ter passado pelo anterior.
- **Ator principal:** AT-01 Operador.

**Passos:**

1. O operador de `EST_03` informa a série de um item que só foi aprovado em `EST_01`.
2. Clica em **✔ Aprovar**.
3. O sistema verifica que não há evento `APROVADO` em `EST_02`, que é obrigatória.
4. **Recusa** com `422` e `Etapa obrigatória pendente: EST_02`.
5. A tela exibe a mensagem em faixa vermelha; **nenhum evento é gravado** e o item permanece onde estava.

- **Resultado esperado:** o avanço indevido é impedido e o operador sabe exatamente qual etapa falta.
- **Encerramento alternativo:** o operador devolve o item ao posto anterior (ação física, fora do sistema).

### J3 — Detecção de defeito e refugo

- **Gatilho:** o operador identifica não conformidade durante o processamento.
- **Ator principal:** AT-01 Operador.

**Passos:**

1. O operador informa a série e preenche o campo **Motivo**.
2. Clica em **✖ Reprovar / Refugo**.
3. O sistema exige o motivo; se estiver vazio, recusa com `400 Informe o motivo da reprovação.`
4. Com o motivo preenchido, grava um evento `REPROVADO` (com o motivo em `parametros.motivo`), define `status = REFUGO`, `bloqueado = true` e `motivo_bloqueio = "EST_XX: <motivo>"`.
5. A tela exibe `<série> reprovado e BLOQUEADO (refugo)` em faixa vermelha.
6. O item **desaparece da fila** de todos os postos e passa a figurar na coluna **Refugo** do Andon, exibindo o motivo no cartão.
7. Qualquer novo apontamento sobre o item é recusado com `409 Item bloqueado: EST_XX: <motivo>`.

- **Resultado esperado:** o item defeituoso é contido na estação onde o defeito foi detectado e não pode mais avançar.
- **Encerramento alternativo:** **não há.** O refugo é terminal nesta versão (DEC-002).

### J4 — Investigação de qualidade e recall

- **Gatilho:** reclamação de cliente ou suspeita sobre um lote de componente.
- **Ator principal:** AT-03 Analista de Qualidade.

**Passos:**

1. O analista abre a tela **Rastreabilidade**.
2. Digita o número de série (com apoio das sugestões em `datalist`) e confirma.
3. O sistema exibe: resumo (modelo, lote, status, estação atual, bloqueio quando houver); linha de tempo com estação, resultado, data/hora, operador, tempo de ciclo e parâmetros; e a tabela de genealogia.
4. O analista identifica, por exemplo, que o item recebeu `CHIP_PROCESSADOR` do lote `LOTE-CHIP-X100` na `EST_02`.
5. Com o lote do insumo em mãos, abre a investigação dos demais itens afetados.

- **Resultado esperado:** histórico completo e auditável de um item em uma única tela.
- **Exceção:** série inexistente no tenant → `404 Número de série não encontrado: <série>`.
- **Limitação conhecida:** a **busca reversa** (de um lote de insumo para todos os produtos que o consumiram) **não está implementada** — hoje a investigação é item a item. É a lacuna funcional mais relevante para um cenário real de recall (**DEC-006**).

### J5 — Verificação do isolamento multi-tenant

- **Gatilho:** validar que um cliente não vê os dados de outro.
- **Ator principal:** AT-04 Administrador / avaliador.

**Passos:**

1. Com `Indústria Metalúrgica Alfa S/A` selecionado, o avaliador anota uma série do Andon (ex.: `SN-BR-10007`).
2. Troca o seletor para `Beta Eletrônicos Ltda`.
3. O sistema recarrega o roteiro (3 estações, nomes diferentes) e a lista de operadores daquele tenant, e **remonta a tela** (o `key={tenantId}` descarta o estado anterior).
4. O avaliador busca a série do tenant Alfa na Rastreabilidade.
5. O sistema responde `404 Número de série não encontrado: SN-BR-10007`.

- **Resultado esperado:** nenhum dado de um tenant é visível ou acessível no outro, nem mesmo por consulta direta à API.

### J6 — Simulação da linha em funcionamento

- **Gatilho:** demonstrar o sistema ou gerar movimento para avaliar o Andon.
- **Ator principal:** AT-02 Gestor; executor: AT-05 Simulador.

**Passos:**

1. O gestor clica em **⚡ Simular lote (20)** no cabeçalho.
2. O sistema verifica que não há simulação em andamento no tenant; se houver, exibe `Simulação já em execução para este tenant.`
3. Cria 20 OPs com lote `LOTE-SIM-<carimbo>` e responde imediatamente (`202`), exibindo `20 peças em LOTE-SIM-<carimbo>` por 4 segundos.
4. Em *background*, a cada ~300 ms, sorteia uma peça pendente e a aponta na próxima estação: ~10 % de reprovação (com motivo sorteado), insumos gerados automaticamente nas estações que os exigem, e tempo de ciclo sintético entre 20 e 80 s.
5. Cerca de 60 % das peças percorrem o roteiro completo; as demais param em estações variadas, deixando WIP distribuído.
6. O gestor observa o Andon se atualizar sozinho a cada 2 s, com cartões mudando de coluna, WIP variando e refugos aparecendo.

- **Resultado esperado:** linha "viva", com dados necessariamente válidos — o simulador passa pelas mesmas validações do operador humano.
- **Exceção:** se um apontamento do simulador for recusado inesperadamente, a peça é abandonada e o erro é registrado em log no servidor; o lote prossegue.

---

## 7. Catálogo de requisitos funcionais

> **Convenção.** Prioridade: Alta (essencial ao MVP), Média (importante), Baixa (conveniência). Release: `MVP` para todos. **Status: todos `Implementado`** — o protótipo está concluído. "Verificação" indica o caso de teste automatizado (CT) ou `Manual` quando a validação é por roteiro (§16.3).

### 7.1 Contexto multi-tenant

| ID | Título | Descrição | Ator | Pré-condição | Regras | Critério de aceite | Prior. | Verif. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **RF-001** | Listar tenants | O sistema deve listar os tenants cadastrados, sem exigir contexto de tenant | Todos | Base semeada | — | `GET /api/tenants` retorna a lista completa com `_id`, `razao_social`, `slug`, `plano` e `status`, **sem** o header `x-tenant-id` | Alta | Manual |
| **RF-002** | Selecionar tenant ativo | O sistema deve permitir selecionar o tenant ativo e, na troca, recarregar roteiro e operadores daquele tenant, descartando o estado anterior | Todos | RF-001 | RN-013 | Ao trocar o tenant, o seletor de posto passa a listar as estações do novo tenant, o seletor de operador seus operadores, e a tela é remontada sem resíduo de dados | Alta | Manual (J5) |
| **RF-003** | Resolver e validar o tenant em toda operação | Toda rota operacional deve resolver o tenant pelo header `x-tenant-id` (ou `?tenant=`), recusando ausência, inexistência ou tenant não ativo | Sistema | — | RN-013, RN-014 | Sem header → `400`; tenant inexistente → `404`; tenant `SUSPENSO` → `403`; tenant `ATIVO` → operação segue | Alta | Manual |

### 7.2 Configuração de linha e contexto de trabalho

| ID | Título | Descrição | Ator | Pré-condição | Regras | Critério de aceite | Prior. | Verif. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **RF-004** | Listar operadores do tenant | O sistema deve listar os usuários do tenant ativo, com nome e papel | Todos | Tenant ativo | RN-013 | `GET /api/usuarios` retorna **somente** usuários cujo `tenant_id` é o do contexto | Média | CT-006 (indireto) |
| **RF-005** | Listar o roteiro de estações | O sistema deve listar as estações do tenant ordenadas por `ordem_sequencial` crescente | Todos | Tenant ativo | RN-002 | `GET /api/estacoes` devolve as estações em ordem sequencial, com `obrigatorio`, `proxima_estacao_padrao` e `registra_insumos` | Alta | Manual |
| **RF-006** | Selecionar posto de trabalho ativo | O sistema deve permitir escolher o posto, condicionando a fila exibida e a estação do apontamento | AT-01 | RF-005 | — | Ao trocar o posto, a fila exibida passa a ser a do novo posto e o apontamento é registrado nessa estação | Alta | Manual |
| **RF-007** | Selecionar operador ativo | O sistema deve permitir escolher o operador responsável, pré-selecionando o primeiro com papel `OPERADOR` | AT-01 | RF-004 | — | O `operador_id` do apontamento corresponde ao operador selecionado e aparece na linha de tempo | Média | Manual |

### 7.3 Execução da produção

| ID | Título | Descrição | Ator | Pré-condição | Regras | Critério de aceite | Prior. | Verif. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **RF-008** | Criar ordem de produção | O sistema deve permitir criar uma OP informando número de série, modelo e lote, posicionando-a na primeira estação do roteiro com status `AGUARDANDO` | AT-01 | Roteiro configurado | RN-001, RN-002 | `POST /api/ordens` responde `201` com a OP em `AGUARDANDO` e `estacao_atual_id` igual à primeira estação; campo vazio → `400`; série duplicada no tenant → `409` | Alta | **CT-001** |
| **RF-009** | Consultar a fila do posto | O sistema deve listar os itens aguardando no posto: não bloqueados, não finalizados, cuja estação atual é a do posto, dos mais antigos para os mais recentes | AT-01 | Posto selecionado | RN-015 | `GET /api/estacoes/:id/fila` retorna apenas itens elegíveis, ordenados por `ultima_atualizacao` crescente; item refugado **não** aparece | Alta | CT-005 (indireto) |
| **RF-010** | Processar próximo item | O sistema deve permitir preencher o campo de série com o primeiro item da fila por um único comando, e também ao clicar em um item da lista | AT-01 | Fila não vazia | RN-015 | "Processar Próximo" preenche a série do primeiro item; com fila vazia, o botão fica desabilitado | Baixa | Manual |
| **RF-011** | Apontar aprovação | O sistema deve registrar a aprovação de um item na estação, gravar o evento imutável e avançar o item para a próxima estação — ou finalizá-lo se não houver próxima | AT-01, AT-05 | Item na estação, não bloqueado, etapa anterior cumprida | RN-003 a RN-006, RN-008, RN-009, RN-011, RN-012 | `POST /api/apontamentos` com `resultado: "APROVADO"` responde `200` com `{evento, ordem, genealogia}`; a OP passa a `EM_PRODUCAO` na estação seguinte, ou a `FINALIZADO` com `estacao_atual_id = null` na última | Alta | **CT-003** |
| **RF-012** | Apontar reprovação / refugo | O sistema deve registrar a reprovação com motivo obrigatório, marcar o item como `REFUGO` e bloqueá-lo para novos apontamentos | AT-01, AT-05 | Item na estação, não bloqueado | RN-004, RN-007, RN-010, RN-012 | Sem motivo → `400`; com motivo → `200`, `status = REFUGO`, `bloqueado = true`, `motivo_bloqueio = "EST_XX: <motivo>"`, e o motivo gravado em `parametros.motivo` do evento | Alta | **CT-005** |

### 7.4 Regras de proteção do processo

| ID | Título | Descrição | Ator | Pré-condição | Regras | Critério de aceite | Prior. | Verif. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **RF-013** | Validar a sequência do roteiro (Poka-Yoke) | O sistema deve recusar apontamento na estação de ordem N quando não houver evento `APROVADO` na estação de ordem N−1, se esta for obrigatória | Sistema | Item existente | **RN-003** | A recusa usa `422` e o texto **exato** `Etapa obrigatória pendente: EST_XX`, e **nada** é gravado | Alta | **CT-002** |
| **RF-014** | Bloquear item refugado | O sistema deve recusar qualquer apontamento em item com `bloqueado = true`, informando o motivo do bloqueio | Sistema | Item bloqueado | **RN-004** | `409 Item bloqueado: <motivo_bloqueio>`; nenhum evento é gravado | Alta | **CT-005** |
| **RF-015** | Impedir apontamento duplicado na mesma estação | O sistema deve recusar um segundo apontamento aprovado do mesmo item na mesma estação | Sistema | Item já aprovado na estação | **RN-006** | `409 Item <série> já aprovado em <EST>.` | Alta | **CT-004** |
| **RF-016** | Impedir apontamento em item finalizado | O sistema deve recusar apontamento em item com `status = FINALIZADO` | Sistema | Item finalizado | **RN-005** | `409 Item <série> já finalizado.` | Alta | **CT-003** |
| **RF-017** | Exigir genealogia nas estações que a requerem | Em estação marcada com `registra_insumos`, o sistema deve recusar a **aprovação** sem ao menos um insumo válido (tipo e série/lote preenchidos) | Sistema | Estação com `registra_insumos: true` | **RN-008**, RN-016 | Aprovação sem insumo → `400 A estação <EST> exige o registro de ao menos um insumo.`; a **reprovação** não exige insumo | Média | **CT-003** |

### 7.5 Registro e auditoria

| ID | Título | Descrição | Ator | Pré-condição | Regras | Critério de aceite | Prior. | Verif. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **RF-018** | Registrar evento de passagem imutável | O sistema deve gravar, em cada apontamento, um evento com série, estação, operador, resultado, tempo de ciclo, parâmetros e data/hora, acrescentado à trilha e **nunca alterado** | Sistema | Apontamento válido | **RN-012** | Após N apontamentos há N eventos na ordem cronológica; não existe operação de alteração ou exclusão de evento em nenhuma interface | Alta | **CT-003** |
| **RF-019** | Calcular o tempo de ciclo | O sistema deve calcular o tempo de ciclo como a diferença entre o instante do apontamento e o evento anterior do item (ou a última atualização da OP, quando for o primeiro), nunca negativo | Sistema | Apontamento válido | **RN-011** | `tempo_ciclo_segundos` é inteiro ≥ 0; quando informado explicitamente (uso do simulador), o valor informado prevalece | Média | Manual |
| **RF-020** | Registrar genealogia de insumos | O sistema deve vincular, na aprovação, cada insumo informado ao produto-pai, com tipo do componente, série/lote do insumo, estação e data/hora | AT-01, AT-05 | Aprovação com insumos | RN-016 | Cada insumo válido gera um registro de genealogia; insumos com campo vazio são descartados silenciosamente; a reprovação **não** gera genealogia | Média | **CT-003** |

### 7.6 Monitoramento (Andon)

| ID | Título | Descrição | Ator | Pré-condição | Regras | Critério de aceite | Prior. | Verif. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **RF-021** | Exibir WIP por estação | O sistema deve apresentar uma coluna por estação, na ordem do roteiro, com a contagem de itens em processamento e os cartões dos itens | AT-02 | Tenant ativo | RN-015 | `GET /api/andon` devolve uma coluna por estação com `wip` e `itens`; o WIP de uma estação conta apenas itens não bloqueados e não finalizados cuja estação atual é ela | Alta | **CT-006** (WIP total) |
| **RF-022** | Exibir finalizados e refugos | O sistema deve apresentar colunas dedicadas a Finalizados e Refugo, com o total e os itens mais recentes | AT-02 | Tenant ativo | RN-019 | O total reflete **todos** os itens em cada condição; a lista exibe os **20 mais recentes** por `ultima_atualizacao` | Alta | **CT-005** |
| **RF-023** | Exibir WIP total e horário da apuração | O sistema deve apresentar o WIP total, o total de finalizados, o total de refugos e o horário da agregação | AT-02 | Tenant ativo | — | O WIP total é a soma dos WIP das colunas; o horário exibido é o da geração da resposta | Média | CT-006 |
| **RF-024** | Atualizar automaticamente | O sistema deve atualizar o Andon, a fila do posto e o detalhe do produto a cada 2 segundos, sem ação do usuário | Todos | Tela aberta | RES-06 | O conteúdo muda sozinho em até 2 s após um apontamento; em caso de falha, a mensagem de erro é exibida sem descartar o conteúdo já carregado | Alta | Manual |
| **RF-025** | Abrir o detalhe de um item a partir do Andon | O sistema deve permitir abrir a rastreabilidade completa de um item ao selecionar seu cartão, em janela sobreposta fechável por botão, clique fora ou tecla `Esc` | AT-02 | Andon com itens | — | O detalhe exibido é o mesmo da tela de Rastreabilidade (resumo, linha de tempo e genealogia) | Média | Manual |

### 7.7 Rastreabilidade e genealogia

| ID | Título | Descrição | Ator | Pré-condição | Regras | Critério de aceite | Prior. | Verif. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **RF-026** | Consultar rastreabilidade por número de série | O sistema deve retornar, para uma série do tenant, o estado consolidado do item, a trilha de eventos em ordem cronológica e a genealogia vinculada | AT-03 | Item existente no tenant | RN-013 | `GET /api/rastreabilidade/:serie` responde `200` com `{ordem, timeline, genealogia}`; série inexistente → `404 Número de série não encontrado: <série>` | Alta | **CT-003**, **CT-006** |
| **RF-027** | Exibir a linha de tempo enriquecida | A linha de tempo deve apresentar, por passagem: identificador e **nome** da estação, resultado, data/hora, **nome** do operador, tempo de ciclo, parâmetros de processo e os insumos registrados naquela estação | AT-03 | RF-026 | — | Identificadores de estação e operador são resolvidos para nomes legíveis; quando não houver correspondência, o identificador é exibido como *fallback*; aprovações e reprovações são distinguíveis visualmente | Alta | Manual |
| **RF-028** | Exibir a genealogia vinculada | O sistema deve apresentar os insumos consumidos pelo item em tabela, com componente, série/lote, estação e data/hora do registro | AT-03 | RF-026 | — | Todos os registros de genealogia do item são listados; sem registros, exibe-se "Nenhum insumo vinculado." | Média | **CT-003** |
| **RF-029** | Sugerir números de série na busca | O sistema deve oferecer as séries existentes no tenant como sugestão de preenchimento do campo de busca | AT-03 | Tenant ativo | RN-013 | `GET /api/ordens` alimenta a lista de sugestões; apenas séries do tenant ativo são oferecidas | Baixa | Manual |

### 7.8 Simulação de linha

| ID | Título | Descrição | Ator | Pré-condição | Regras | Critério de aceite | Prior. | Verif. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **RF-030** | Disparar simulação de lote | O sistema deve permitir gerar um lote (20 peças por padrão) e avançá-lo automaticamente pela linha, respeitando **todas** as regras de negócio aplicáveis a um operador humano | AT-02 | Roteiro configurado | RN-017, RN-018 | `POST /api/simulador/lote` responde `202` com `{lote, pecas}`; as peças aparecem no Andon e avançam sozinhas; ~10 % são reprovadas com motivo; estações que exigem insumo recebem genealogia gerada | Média | Manual (J6) |
| **RF-031** | Consultar o status da simulação | O sistema deve informar se há simulação em andamento no tenant | AT-02 | Tenant ativo | RN-017 | `GET /api/simulador/status` responde `{rodando: true\|false}` | Baixa | Manual |
| **RF-032** | Impedir simulações concorrentes | O sistema deve recusar o início de uma simulação quando já houver outra em andamento no mesmo tenant | Sistema | Simulação em curso | **RN-017** | `409 Simulação já em execução para este tenant.`; tenants distintos podem simular simultaneamente | Média | Manual |

### 7.9 Suporte e operação

| ID | Título | Descrição | Ator | Pré-condição | Regras | Critério de aceite | Prior. | Verif. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **RF-033** | Fornecer feedback imediato de sucesso ou erro | O sistema deve informar o resultado de cada ação em faixa **verde** (sucesso) ou **vermelha** (erro ou bloqueio), exibindo a mensagem da API sem tradução | AT-01 | Ação executada | §9 | Toda ação produz feedback visível; a mensagem exibida é exatamente a devolvida pela API; a fila é atualizada após a ação | Alta | Manual |
| **RF-034** | Gerar a base inicial de dados | O sistema deve oferecer um comando que recria a base de demonstração de forma **determinística**, com dois tenants de roteiros distintos | AT-04 | — | — | `npm run seed` produz sempre a mesma base: 2 tenants, 6 usuários, roteiros de 4 e 3 estações, e ordens, eventos e genealogias de exemplo. **A operação apaga todos os dados existentes** | Média | Manual |

---

## 8. Regras de negócio

| ID | Regra | Condição de aplicação | Resultado | Exceções | Fonte | RFs impactados |
| --- | --- | --- | --- | --- | --- | --- |
| **RN-001** | O número de série é **único por tenant** | Ao criar OP | A criação é recusada se a série já existir no tenant | A mesma série pode existir em outro tenant (RES-07) | `dev.md` §4.C | RF-008 |
| **RN-002** | A OP nasce na estação de **menor `ordem_sequencial`** do roteiro, com status `AGUARDANDO` | Ao criar OP | `estacao_atual_id` e `estacao_atual_nome` recebem a primeira estação | Tenant sem roteiro → recusa com `422` | Implementação / `dev.md` §4.B | RF-008 |
| **RN-003** | **Poka-Yoke de sequência:** o apontamento na estação de ordem N exige evento `APROVADO` na estação de ordem N−1 | Todo apontamento, aprovação **ou** reprovação | Recusa com `422` e `Etapa obrigatória pendente: EST_XX` | Não se aplica à primeira estação (não há anterior), nem quando a estação anterior tem `obrigatorio: false` | `dev.md` §5.1 | RF-011, RF-012, RF-013 |
| **RN-004** | **Bloqueio por refugo:** item com `bloqueado = true` não aceita nenhum apontamento | Todo apontamento | Recusa com `409 Item bloqueado: <motivo_bloqueio>` | **Nenhuma.** Não há desbloqueio nesta versão (DEC-002) | `dev.md` §5.2 | RF-011, RF-012, RF-014 |
| **RN-005** | Item com `status = FINALIZADO` não aceita novos apontamentos | Todo apontamento | Recusa com `409 Item <série> já finalizado.` | Nenhuma | Implementação | RF-016 |
| **RN-006** | **Aprovação única por estação:** um item não pode ter dois eventos `APROVADO` na mesma estação | Todo apontamento | Recusa com `409 Item <série> já aprovado em <EST>.` | Uma estação que já registrou **reprovação** não é alcançada por esta regra, pois o item fica bloqueado por RN-004 | `PLANO.md` | RF-015 |
| **RN-007** | A reprovação exige **motivo** não vazio | Apontamento `REPROVADO` | Recusa com `400 Informe o motivo da reprovação.` | Nenhuma | `PLANO.md` | RF-012 |
| **RN-008** | Estação marcada com `registra_insumos` exige **ao menos um insumo válido** na aprovação | Aprovação em estação com a marcação | Recusa com `400 A estação <EST> exige o registro de ao menos um insumo.` | Não se aplica à reprovação; insumo é **válido** quando tipo e série/lote estão ambos preenchidos | `dev.md` §4.E | RF-017 |
| **RN-009** | **Transição na aprovação:** o item avança para `proxima_estacao_padrao`; se esta for `null`, é finalizado | Apontamento `APROVADO` aceito | Com próxima estação: `status = EM_PRODUCAO`, estação atual atualizada. Sem próxima: `status = FINALIZADO`, `estacao_atual_id = null`, `estacao_atual_nome = null` | Nenhuma | `dev.md` §4.C | RF-011 |
| **RN-010** | **Transição na reprovação:** o item é refugado e bloqueado | Apontamento `REPROVADO` aceito | `status = REFUGO`, `bloqueado = true`, `motivo_bloqueio = "<EST>: <motivo>"`; a estação atual **permanece** a da reprovação | Nenhuma | `dev.md` §5.2 | RF-012 |
| **RN-011** | **Tempo de ciclo** = instante do apontamento − instante do evento anterior do item; na primeira passagem, usa-se a última atualização da OP. Nunca negativo | Todo apontamento | `tempo_ciclo_segundos` inteiro ≥ 0 | Se o chamador informar `tempo_ciclo_segundos`, o valor informado prevalece (uso previsto: simulador) | `dev.md` §4.D / `PLANO.md` | RF-019 |
| **RN-012** | **Imutabilidade da trilha:** eventos são apenas acrescentados, nunca alterados nem removidos | Sempre | A trilha é append-only; não há operação de correção | **Nenhuma.** Um apontamento equivocado permanece registrado (RES-01) | `dev.md` §4.D | RF-018 |
| **RN-013** | **Isolamento multi-tenant:** toda operação atua exclusivamente nos dados do tenant do contexto | Toda rota operacional | Dados de outros tenants são inacessíveis, inclusive por consulta direta à API | Apenas `GET /api/tenants` opera sem contexto de tenant | `dev.md` §1.3 | Todos |
| **RN-014** | Somente tenant com `status = ATIVO` pode operar | Toda rota operacional | Tenant inexistente → `404`; tenant não ativo → `403` | Nenhuma | Negócio (SaaS) | RF-003 |
| **RN-015** | **Composição da fila e do WIP:** integram a fila de uma estação os itens cuja `estacao_atual_id` é a estação, com `bloqueado = false` e `status ≠ FINALIZADO`; a ordenação da fila é por `ultima_atualizacao` crescente (mais antigo primeiro) | Fila do posto e colunas do Andon | Itens refugados e finalizados ficam fora das colunas de estação | Nenhuma | Implementação | RF-009, RF-021 |
| **RN-016** | A genealogia é registrada **somente em aprovação** e vinculada à estação do apontamento | Aprovação com insumos | Um registro por insumo válido | Insumos com campo vazio são descartados silenciosamente; reprovação não gera genealogia | `dev.md` §4.E | RF-020 |
| **RN-017** | **Uma simulação por tenant por vez** | Ao disparar simulação | Recusa com `409 Simulação já em execução para este tenant.` | Tenants distintos simulam em paralelo. O controle é mantido em memória: reiniciar a API libera a trava | `PLANO.md` | RF-030, RF-032 |
| **RN-018** | **Perfil do lote simulado:** ~10 % de reprovação; ~60 % das peças percorrem o roteiro completo e as demais param em estações variadas; um passo a cada ~300 ms; tempo de ciclo sintético entre 20 e 80 s | Durante a simulação | WIP distribuído e Andon com movimento contínuo | A peça cujo apontamento falhe inesperadamente é abandonada, com registro em log | `PLANO.md` | RF-030 |
| **RN-019** | As colunas Finalizados e Refugo exibem os **20 itens mais recentes**, embora o **total** apresentado seja completo | Consulta ao Andon | Lista limitada, total exato | Nenhuma | Implementação | RF-022 |

---

## 9. Validações e mensagens

### 9.1 Catálogo de mensagens da API

Todas as respostas de erro usam o mesmo envelope: `{ "erro": "<mensagem>" }`. A SPA exibe a mensagem **sem tradução nem reformulação** (RF-033).

| ID | Contexto | Condição | Mensagem | HTTP | Momento | Ação possível |
| --- | --- | --- | --- | --- | --- | --- |
| MSG-001 | Toda rota operacional | Header `x-tenant-id` ausente (e sem `?tenant=`) | `Header x-tenant-id obrigatório.` | 400 | Middleware, antes da regra | Selecionar um tenant na interface |
| MSG-002 | Toda rota operacional | Tenant não existe em `tenants.json` | `Tenant não encontrado: <id>` | 404 | Middleware | Verificar o identificador do tenant |
| MSG-003 | Toda rota operacional | Tenant com `status ≠ ATIVO` | `Tenant <id> não está ativo.` | 403 | Middleware | Acionar o administrador |
| MSG-004 | Criar OP | Série, modelo ou lote vazio | `Informe número de série, modelo e lote.` | 400 | Antes da persistência | Preencher os três campos |
| MSG-005 | Criar OP | Série já existente no tenant | `Número de série já cadastrado: <série>` | 409 | Antes da persistência | Usar outra série ou consultar o item existente |
| MSG-006 | Criar OP | Tenant sem estações configuradas | `Tenant sem roteiro de estações configurado.` | 422 | Antes da persistência | Configurar o roteiro (DEC-004) |
| MSG-007 | Apontamento | `resultado` diferente de `APROVADO`/`REPROVADO` | `Resultado deve ser APROVADO ou REPROVADO.` | 400 | Primeira validação | Corrigir a requisição |
| MSG-008 | Apontamento | `operador_id` ausente | `Operador não informado.` | 400 | Segunda validação | Selecionar o operador |
| MSG-009 | Apontamento | Série inexistente no tenant | `Número de série não encontrado: <série>` | 404 | Antes das regras | Verificar a série ou criar a OP |
| MSG-010 | Apontamento | `estacao_id` fora do roteiro | `Estação não encontrada: <id>` | 404 | Antes das regras | Selecionar um posto válido |
| MSG-011 | Apontamento | Item bloqueado (refugo) | `Item bloqueado: <motivo_bloqueio>` | 409 | **RN-004** | Separar o item fisicamente; não há desbloqueio |
| MSG-012 | Apontamento | Item já finalizado | `Item <série> já finalizado.` | 409 | **RN-005** | Conferir a série informada |
| MSG-013 | Apontamento | Item já aprovado nesta estação | `Item <série> já aprovado em <EST>.` | 409 | **RN-006** | Avançar para o posto seguinte |
| MSG-014 | Apontamento | Etapa anterior obrigatória pendente | **`Etapa obrigatória pendente: EST_XX`** | 422 | **RN-003** | Encaminhar o item ao posto pendente |
| MSG-015 | Apontamento | Aprovação sem insumo em estação que o exige | `A estação <EST> exige o registro de ao menos um insumo.` | 400 | **RN-008** | Informar componente e série/lote |
| MSG-016 | Apontamento | Reprovação sem motivo | `Informe o motivo da reprovação.` | 400 | **RN-007** | Preencher o motivo |
| MSG-017 | Rastreabilidade | Série inexistente no tenant | `Número de série não encontrado: <série>` | 404 | Na consulta | Verificar a série ou o tenant selecionado |
| MSG-018 | Simulação | Simulação já em curso no tenant | `Simulação já em execução para este tenant.` | 409 | **RN-017** | Aguardar o término |
| MSG-019 | Repositório | `tenant_id` com caracteres inválidos (ex.: `../`) | `tenant_id inválido: <valor>` | 500 | Antes de acessar o disco | Falha de segurança barrada; corrigir o chamador |
| MSG-020 | Qualquer | Erro não previsto | Mensagem da exceção | 500 | Tratador central | Consultar o log do servidor |

> **MSG-014 é contrato literal.** O texto `Etapa obrigatória pendente: EST_XX` é exigido por `dev.md` §5.1 e verificado por igualdade de *string* no teste CT-002. Alterá-lo quebra o teste e o requisito.

### 9.2 Validações na interface

| ID | Campo / operação | Regra | Momento | Mensagem | Comportamento |
| --- | --- | --- | --- | --- | --- |
| MSG-021 | Número de série (apontamento) | Não pode estar vazio | Ao acionar Aprovar/Reprovar | `Informe o número de série.` | Validação local; a requisição não é enviada |
| MSG-022 | Botão "Processar Próximo" | Exige fila não vazia | Contínuo | — | Botão desabilitado |
| MSG-023 | Bloco de insumos | Exibido apenas em estação com `registra_insumos` | Ao renderizar | — | Formulário oculto quando não aplicável |
| MSG-024 | Formulário "Nova OP" | Exibido apenas na primeira estação do roteiro | Ao renderizar | — | Formulário oculto nos demais postos |
| MSG-025 | Qualquer tela em *polling* | Falha de rede ou da API | A cada ciclo | Mensagem do erro | O conteúdo já carregado é preservado; a próxima tentativa ocorre em 2 s |
| MSG-026 | Carga inicial | Contexto de tenant não carregado | Na abertura | `Carregando… (a API está rodando?)` | Orienta o diagnóstico mais provável |
| MSG-027 | Posto não selecionado | Nenhum posto ativo | Ao abrir o Posto do Operador | `Selecione um posto.` | Tela de apontamento não é exibida |
| MSG-028 | Fila vazia | Nenhum item no posto | Contínuo | `Nenhum item aguardando.` | Lista vazia sinalizada |
| MSG-029 | Item sem passagens | Trilha vazia | Na rastreabilidade | `Nenhuma passagem registrada.` | Linha de tempo vazia sinalizada |
| MSG-030 | Item sem insumos | Genealogia vazia | Na rastreabilidade | `Nenhum insumo vinculado.` | Tabela substituída pela mensagem |
| MSG-031 | Simulação disparada | Lote criado com sucesso | Após a resposta | `<N> peças em <lote>` | Exibida por 4 s no cabeçalho |

### 9.3 Mensagens de confirmação (sucesso)

| ID | Contexto | Mensagem | Estilo |
| --- | --- | --- | --- |
| MSG-032 | Aprovação com avanço | `<série> aprovado → <nome da próxima estação>` | Faixa verde |
| MSG-033 | Aprovação final | `<série> aprovado → FINALIZADO` | Faixa verde |
| MSG-034 | Reprovação | `<série> reprovado e BLOQUEADO (refugo)` | **Faixa vermelha** — a operação teve sucesso, mas o desfecho é negativo e deve chamar atenção |
| MSG-035 | OP criada | `OP criada: <série> na fila de <estação>` | Faixa verde |

### 9.4 Ordem de avaliação das validações do apontamento

A ordem é **parte do contrato funcional**, pois determina qual mensagem o operador recebe quando mais de uma condição falha:

```
1. resultado válido ......................... 400  MSG-007
2. operador informado ....................... 400  MSG-008
3. OP existe ................................ 404  MSG-009
4. estação existe no roteiro ................ 404  MSG-010
5. OP não bloqueada ......................... 409  MSG-011
6. OP não finalizada ........................ 409  MSG-012
7. sem aprovação prévia nesta estação ....... 409  MSG-013
8. etapa anterior obrigatória cumprida ...... 422  MSG-014   ← Poka-Yoke
9. insumos presentes quando exigidos ........ 400  MSG-015
10. motivo presente na reprovação ........... 400  MSG-016
    ─── somente aqui ocorre qualquer gravação ───
```

Exemplo prático: um item **bloqueado** cujo apontamento também saltaria etapa recebe `Item bloqueado` (passo 5), não `Etapa obrigatória pendente` (passo 8) — o bloqueio é a informação mais relevante para o operador.

---

## 10. Integrações funcionais

### 10.1 Integrações externas

**Não há integração com sistemas externos no MVP.** Não existe troca de dados com ERP, MRP, WMS, PLM, provedor de identidade, serviço de e-mail ou mensageria. O sistema é funcionalmente autossuficiente e, em tempo de execução, não depende de terceiros.

### 10.2 Integrações internas relevantes ao comportamento funcional

| Integração | Gatilho | Entrada | Saída | Falha / contingência |
| --- | --- | --- | --- | --- |
| **SPA → API** | Ação do usuário ou ciclo de *polling* (2 s) | JSON + header `x-tenant-id` | JSON de dados ou `{erro}` | A mensagem é exibida ao usuário; o conteúdo já carregado é mantido; nova tentativa automática em 2 s nas leituras |
| **Simulador → Motor de regras** | `POST /api/simulador/lote` | Peça sorteada, estação seguinte, operador sorteado, resultado sorteado | Evento + atualização da OP | Apontamento recusado → peça abandonada, erro em log, lote prossegue |
| **Seed → Base de dados** | `npm run seed` | Dados determinísticos embutidos | Arquivos JSON recriados | **Operação destrutiva:** apaga `data/` antes de escrever. Não há confirmação nem *backup* |

### 10.3 Comportamento esperado em indisponibilidade

| Cenário | Comportamento |
| --- | --- |
| API indisponível | A SPA exibe a mensagem de erro; o Andon e as filas congelam no último estado conhecido; **o operador não pode apontar** (não há fila local no cliente) |
| Resposta lenta | O ciclo de *polling* seguinte sobrepõe o anterior; não há cancelamento de requisição em curso |
| Base de dados vazia ou ausente | Leituras retornam listas vazias (arquivo inexistente é tratado como coleção vazia); criar OP falha com `422` se não houver roteiro |
| Falha durante a gravação | O evento imutável é gravado **antes** da atualização do estado consolidado, permitindo reconstruir o estado a partir da trilha |

### 10.4 Idempotência e reprocessamento

| Operação | Idempotente? | Comportamento em repetição |
| --- | --- | --- |
| `GET` (todas) | Sim | Sem efeito colateral |
| `POST /api/ordens` | **Não**, mas protegida | A segunda tentativa com a mesma série falha com `409` (RN-001) |
| `POST /api/apontamentos` | **Não**, mas protegida | A repetição de uma aprovação falha com `409` (RN-006); a repetição de uma reprovação falha com `409` por bloqueio (RN-004) |
| `POST /api/simulador/lote` | **Não** | A segunda chamada durante a execução falha com `409` (RN-017); após o término, gera um **novo** lote |

> Não existe chave de idempotência. A proteção vem das regras de unicidade e de estado, o que é funcionalmente suficiente no MVP: nenhuma repetição produz dado duplicado. Um cliente com *retry* automático receberia `409` em vez de uma confirmação idempotente — comportamento aceitável, registrado como débito no `DAS.md` (DEB-009).

### 10.5 Integrações previstas (fora do MVP)

| Integração | Objetivo | Pendência |
| --- | --- | --- |
| Provedor de identidade (OIDC) | Autenticar operadores e gestores | DEC-001 |
| ERP / MRP | Receber ordens de produção em vez de criá-las manualmente | — |
| Impressão de etiqueta | Gerar etiqueta com número de série | — |
| BI / Data warehouse | Analisar tempo de ciclo, OEE e taxa de refugo | DEC-006 |

---

## 11. Notificações e comunicações

### 11.1 Estado atual

**Não há notificações assíncronas no MVP.** O sistema não envia e-mail, SMS, *push*, mensagem instantânea ou qualquer comunicação para fora da sessão do navegador. Toda comunicação é **sincrônica e visual**, no próprio momento da ação.

| Canal | Situação |
| --- | --- |
| E-mail | Não implementado |
| SMS | Não implementado |
| *Push* | Não implementado |
| Mensageria interna | Não implementada |
| **Feedback na tela** | **Implementado** (único canal) |

### 11.2 Comunicações visuais implementadas

| Evento de disparo | Destinatário | Canal | Conteúdo mínimo | Comportamento em falha |
| --- | --- | --- | --- | --- |
| Apontamento aprovado | Operador da sessão | Faixa verde no posto | Série + destino (próxima estação ou `FINALIZADO`) | Não aplicável (renderização local) |
| Apontamento reprovado | Operador da sessão | Faixa vermelha no posto | Série + indicação de bloqueio | — |
| Erro de regra ou validação | Operador da sessão | Faixa vermelha no posto | Mensagem exata da API (§9.1) | — |
| OP criada | Operador da sessão | Faixa verde no posto | Série + fila de destino | — |
| Simulação iniciada | Gestor da sessão | Aviso no cabeçalho, por 4 s | Quantidade de peças + identificador do lote | Em caso de erro, exibe a mensagem no mesmo espaço |
| Item refugado | Gestor que observa o Andon | Cartão na coluna Refugo | Série + motivo do bloqueio | — |
| Mudança de WIP | Gestor que observa o Andon | Atualização do Kanban em até 2 s | Contagem e cartões por estação | Mensagem de erro, mantendo o último estado |

### 11.3 Preferências, tentativas e auditoria de envio

Não aplicáveis: sem canal assíncrono, não há *opt-in*, política de tentativas nem registro de envio. O que **é** auditado são os **eventos de negócio** que, em uma versão futura, dariam origem a notificações (§13).

### 11.4 Notificações candidatas (fora do MVP)

| Evento | Destinatário | Justificativa |
| --- | --- | --- |
| Taxa de refugo acima do limite em uma estação | Gestor / Qualidade | Intervenção antes de escalar a perda |
| Item parado em WIP além do tempo esperado | Gestor | Detecção de gargalo ou item esquecido |
| Tentativas repetidas de salto de etapa no mesmo posto | Gestor | Indício de problema de processo ou de treinamento |
| Simulação concluída | Quem a disparou | Conveniência de demonstração |

---

## 12. Relatórios, consultas e dashboards

### 12.1 Consultas e painéis implementados

| Nome | Público | Filtros | Campos / indicadores | Ordenação e paginação | Exportação | Atualização | Visibilidade |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Andon Digital** (painel) | AT-02 Gestor | Tenant (implícito pelo contexto) | WIP por estação, WIP total, total de finalizados, total de refugos, horário da apuração, cartões com série, modelo, horário e motivo de bloqueio | Colunas na ordem do roteiro; itens de estação sem limite; Finalizados e Refugo limitados aos 20 mais recentes | Não | **A cada 2 s** | Apenas o tenant ativo |
| **Fila do Posto** (consulta operacional) | AT-01 Operador | Tenant + estação | Série, modelo, lote, contagem total | Mais antigos primeiro (`ultima_atualizacao` crescente); sem paginação | Não | A cada 2 s | Apenas o tenant ativo |
| **Rastreabilidade do Item** (consulta) | AT-03 Qualidade | Número de série | Resumo (modelo, lote, status, estação atual, bloqueio); linha de tempo (estação, nome, resultado, data/hora, operador, tempo de ciclo, parâmetros); genealogia (componente, série/lote, estação, data/hora) | Linha de tempo em ordem cronológica crescente | Não | A cada 2 s enquanto aberta | Apenas o tenant ativo |
| **Catálogo de séries** (apoio à busca) | AT-03 | Tenant | Números de série existentes | Ordem de armazenamento | Não | Ao abrir a tela | Apenas o tenant ativo |
| **Status da simulação** | AT-02 | Tenant | `rodando` (verdadeiro/falso) | — | Não | Sob demanda | Apenas o tenant ativo |

### 12.2 Regras de visibilidade

Todas as consultas são **restritas ao tenant ativo** (RN-013), sem exceção. Não existe consulta consolidada entre tenants — por decisão de arquitetura, o isolamento prevalece sobre a conveniência de relatórios globais do SaaS.

### 12.3 Exportação

**Não implementada em nenhuma consulta** (DEC-006). Os dados são inspecionáveis diretamente nos arquivos JSON de `data/`, o que atende a necessidade de demonstração, mas não substitui exportação para um usuário de negócio.

### 12.4 Lacunas analíticas relevantes

| Consulta ausente | Valor de negócio | Viabilidade com os dados atuais |
| --- | --- | --- |
| **Busca reversa por lote de insumo** (quais produtos receberam o lote X) | **Alto** — é o caso de uso clássico de recall | **Totalmente viável:** `genealogia` já contém `numero_serie_ou_lote_filho`; falta apenas o endpoint e a tela |
| Tempo de ciclo médio e p95 por estação | Alto — identifica o gargalo | Viável: `tempo_ciclo_segundos` está em cada evento |
| Taxa de refugo por estação e por motivo | Alto — direciona ação de qualidade | Viável: resultado e motivo estão nos eventos |
| Produtividade por operador | Médio — e **sensível**: exige base legal e transparência (`DAS.md` §12.9) | Viável tecnicamente; requer decisão de negócio e jurídica |
| Histórico de WIP ao longo do tempo | Médio — mostra tendência, não só o instante | Viável: reconstruível a partir da trilha de eventos |

> Vale registrar que **toda consulta analítica relevante é derivável da trilha de eventos já persistida**. A ausência é de interface, não de dado — consequência direta da decisão de manter eventos imutáveis e completos.

---

## 13. Auditoria e histórico funcional

### 13.1 Eventos auditáveis

| Evento de negócio | Registrado em | Dados registrados | Imutável? |
| --- | --- | --- | --- |
| **Passagem por estação** (aprovação ou reprovação) | `eventos_passagem` | Quem (`operador_id`), quando (`timestamp`), onde (`estacao_id`), o quê (`resultado`), como (`parametros`), quanto (`tempo_ciclo_segundos`), qual item (`numero_serie`) | **Sim** |
| **Consumo de insumo** | `genealogia` | Produto-pai, tipo do componente, série/lote do insumo, estação, data/hora | **Sim** (não há operação de alteração) |
| **Criação de OP** | `ordens_producao` | Série, modelo, lote, estação inicial, data/hora | Não — é a projeção mutável |
| **Mudança de estado do item** | `ordens_producao` (sobrescrito) + `eventos_passagem` (histórico) | O **estado atual** é sobrescrito; o **histórico** da mudança fica no evento correspondente | Projeção: não. Histórico: sim |
| Bloqueio por refugo | `ordens_producao` (`bloqueado`, `motivo_bloqueio`) + evento `REPROVADO` | Motivo, estação, operador, data/hora | Histórico: sim |

### 13.2 Dados registrados: quem, quando, o quê, antes/depois

| Dimensão | Cobertura |
| --- | --- |
| **Quem** | `operador_id` em cada evento, resolvido para o nome na linha de tempo. **Limitação crítica:** sem autenticação (RES-05), esse valor é **declarativo e forjável** — serve para registro operacional, **não como prova de autoria** |
| **Quando** | `timestamp` ISO-8601 UTC em cada evento, mais `registrado_em` na genealogia e `ultima_atualizacao` na projeção |
| **O quê** | Estação, resultado, parâmetros de processo, motivo da reprovação e insumos consumidos |
| **Antes / depois** | **Parcialmente coberto.** Os eventos registram a transição (o que aconteceu), mas não o par explícito "estado anterior → estado posterior" do documento da OP. O estado anterior é **reconstruível** pela sequência de eventos, com esforço |

### 13.3 Quem pode consultar

| Consulta | Quem pode (intenção) | Quem pode (hoje) |
| --- | --- | --- |
| Linha de tempo de um item | AT-01, AT-02, AT-03, AT-04 | Qualquer usuário do tenant |
| Genealogia de um item | AT-02, AT-03, AT-04 | Qualquer usuário do tenant |
| Totais de refugo no Andon | AT-02, AT-03, AT-04 | Qualquer usuário do tenant |
| Dados de outro tenant | **Ninguém** | **Ninguém** (isolamento tecnicamente garantido — RN-013) |

### 13.4 Requisitos de imutabilidade

| Requisito | Situação |
| --- | --- |
| Eventos nunca alterados | **Atendido** — não há operação de atualização de evento em nenhuma interface (RN-012) |
| Eventos nunca removidos | **Atendido** — não há operação de exclusão |
| Correção de apontamento equivocado | **Não existe.** É consequência aceita da imutabilidade: um erro de operador permanece na trilha. Em um cenário real, o padrão adequado é o **evento compensatório** (registrar a correção como novo evento, preservando o original) — não implementado (DEC-002) |
| Proteção contra alteração fora da aplicação | **Não atendida.** Quem tiver acesso ao sistema de arquivos pode editar `data/` diretamente. A imutabilidade é garantida pela aplicação, não pelo armazenamento |

### 13.5 Retenção funcional

Nada é expurgado: a trilha cresce indefinidamente. Não há política de retenção definida pelo negócio. Para rastreabilidade fabril, a referência usual é **5 anos ou mais**, a ser confirmada com as áreas de qualidade e jurídica (`DAS.md` §10.8).

---

## 14. Requisitos de usabilidade e acessibilidade funcional

### 14.1 Comportamentos implementados

| ID | Requisito | Situação |
| --- | --- | --- |
| RFU-01 | **Confirmar por tecla `Enter`:** no campo de número de série do posto, `Enter` aciona a aprovação; na busca da rastreabilidade, `Enter` aciona a busca | **Implementado** — reduz o tempo por item no posto, onde o volume de repetição é alto |
| RFU-02 | **Fechar janela sobreposta por `Esc`**, por clique fora ou pelo botão de fechar | **Implementado** |
| RFU-03 | **Semântica de janela sobreposta:** `role="dialog"` e `aria-modal="true"` | **Implementado** |
| RFU-04 | **Rótulo acessível em botão sem texto:** o botão de fechar expõe `aria-label="Fechar"` | **Implementado** |
| RFU-05 | **Feedback por cor e por texto:** sucesso e erro são distinguidos por cor **e** por mensagem escrita, nunca apenas por cor | **Implementado** — essencial para operadores com deficiência de percepção de cor |
| RFU-06 | **Seleção por clique na fila:** clicar em um item preenche a série, evitando digitação e erro de transcrição | **Implementado** |
| RFU-07 | **Sugestões de preenchimento:** o campo de busca oferece as séries existentes via `datalist` nativo | **Implementado** |
| RFU-08 | **Campos contextuais:** o formulário de insumos aparece apenas onde é exigido, e "Nova OP" apenas na primeira estação | **Implementado** — reduz carga cognitiva e erro |
| RFU-09 | **Mensagens de erro acionáveis:** cada recusa informa a causa específica e, quando aplicável, qual etapa está pendente | **Implementado** |
| RFU-10 | **Estados vazios explicados:** fila vazia, item sem passagens e item sem insumos exibem texto explicativo, não área em branco | **Implementado** |
| RFU-11 | **Degradação sob falha:** erro de rede exibe a mensagem sem descartar o conteúdo já carregado | **Implementado** |
| RFU-12 | **Elementos nativos e navegáveis por teclado:** a interface usa `button`, `input`, `select` e `datalist` nativos, naturalmente alcançáveis por `Tab` e acionáveis por teclado | **Implementado** por construção |
| RFU-13 | **Dica em elemento interativo:** os cartões do Andon expõem `title="Abrir rastreabilidade do produto"` | **Implementado** |

### 14.2 Lacunas de acessibilidade

| Lacuna | Impacto | Encaminhamento |
| --- | --- | --- |
| **Atualizações automáticas não são anunciadas** a leitores de tela (falta `aria-live` nas faixas de feedback e no Andon) | Alto para usuário de leitor de tela: a mensagem de erro aparece visualmente e passa silenciosa | Adicionar `aria-live="polite"` na faixa de feedback e `aria-live="off"` com resumo sob demanda no Andon |
| **Foco não é gerenciado** na abertura e no fechamento da janela sobreposta, sem *focus trap* | Alto: navegação por teclado "escapa" do diálogo | Mover o foco ao abrir, restaurá-lo ao fechar e confinar o `Tab` ao diálogo |
| **Contraste não verificado** formalmente contra a WCAG 2.1 AA | Médio: pode haver reprovação em cores de status | Auditar as cores de `styles.css` |
| **Sem rótulo associado** (`label for` / `aria-label`) em vários campos que usam apenas `placeholder` | Médio: o `placeholder` desaparece ao digitar e não é lido de forma confiável | Associar rótulos explícitos |
| **Preferência de movimento reduzido** não considerada | Baixo: não há animação relevante | Respeitar `prefers-reduced-motion` se animações forem introduzidas |
| **Responsividade não especificada** para telas pequenas | Médio: o Kanban do Andon é horizontalmente extenso | Definir os dispositivos suportados (§14.3) |

### 14.3 Dispositivos e navegadores suportados

| Dimensão | Suporte declarado |
| --- | --- |
| Navegadores | Navegadores modernos com suporte a ES2022 e `datalist` (Chrome, Edge, Firefox, Safari em versões atuais) |
| Resolução de referência | Desktop, a partir de 1366×768 — o Andon pressupõe largura para múltiplas colunas |
| Dispositivos móveis | **Não suportados formalmente.** Não há projeto responsivo específico |
| Dispositivo de referência do posto | Monitor de desktop com teclado — coerente com o fluxo otimizado por `Enter` (RFU-01) |

---

## 15. Requisitos não funcionais relacionados

Os NFRs completos estão no `DAS.md` §6, §16 e §17 e no anexo A.6. Esta seção lista apenas os que **condicionam diretamente a aceitação funcional**.

| ID | NFR | Meta | Por que afeta a aceitação funcional | Referência |
| --- | --- | --- | --- | --- |
| NFR-01 | **Desempenho percebido no apontamento** | p95 < 300 ms em ambiente local | O posto é o gargalo da linha; acima disso o operador percebe espera e o sistema passa a atrapalhar o processo | `DAS.md` §16.3 |
| NFR-02 | **Atraso de atualização do Andon** | ≤ 2 s + latência | É o requisito que define "tempo real" neste produto. Até 2 s é comportamento **esperado**, não defeito (RES-06) | `DAS.md` §16.3 |
| NFR-03 | **Integridade sob concorrência** | Zero documento perdido em 30 escritas simultâneas | Um evento perdido invalida a rastreabilidade — o valor central do produto | CT-007 |
| NFR-04 | **Isolamento multi-tenant** | Zero vazamento | Requisito funcional **e** de segurança; sua violação é falha crítica (RN-013) | CT-006, CT-008 |
| NFR-05 | **Imutabilidade da trilha** | Nenhuma alteração de evento possível | Sustenta a auditabilidade (RN-012); define que não existe RF de correção | `DAS.md` §12.8 |
| NFR-06 | **Disponibilidade para o fluxo crítico** | **Não aplicável na PoC** (ambiente local, sem redundância) | Em produção, API indisponível = linha sem apontamento; alvo de 99,5 % | `DAS.md` §17 |
| NFR-07 | **Segurança e privacidade** | **Não atendido:** sem autenticação, autorização, TLS nem *rate limit* | Determina que o protótipo **não pode** ser exposto; `operador_id` não é prova de autoria (RES-05) | `DAS.md` §12 |
| NFR-08 | **Recuperação de dados** | **RPO infinito:** sem *backup*, a perda do volume é irrecuperável | Qualquer dado inserido no protótipo pode ser perdido definitivamente | `DAS.md` §17.5 |
| NFR-09 | **Capacidade** | Confortável até centenas de ordens por tenant; gatilho de migração a partir de ~5 MB por coleção | Define o limite de uso realista desta versão | `DAS.md` §16.1 |
| NFR-10 | **Compatibilidade** | Navegadores modernos com ES2022; Node.js ≥ 20 | Condiciona o ambiente de homologação | `DAS.md` §5.3 |
| NFR-11 | **Portabilidade da persistência** | Zero linha de regra alterada ao trocar o repositório | Garante que as regras aqui especificadas sobrevivam à migração para banco real | `DAS.md` §18.3 |
| NFR-12 | **Determinismo da base de demonstração** | O `seed` produz sempre o mesmo resultado | Permite que um roteiro de homologação descreva dados específicos e reproduzíveis | `DAS.md` §18.4 |

---

## 16. Critérios gerais de aceite e *Definition of Done*

### 16.1 *Definition of Done* por requisito

Um requisito está **pronto** quando:

1. O comportamento especificado está implementado e exercitável pela interface **ou** pela API.
2. Os critérios de aceite do requisito são satisfeitos, inclusive os fluxos de exceção.
3. As regras de negócio referenciadas estão implementadas **no servidor** (nunca apenas no cliente).
4. As mensagens de erro correspondem exatamente ao catálogo da §9.
5. Há caso de teste automatizado quando o requisito expressa regra de negócio; quando a verificação é manual, há passo correspondente no roteiro da §16.3.
6. Não há defeito bloqueador ou crítico conhecido.
7. Este RFS e, se houver impacto arquitetural, o `DAS.md` estão atualizados.
8. `tsc --noEmit` passa sem erro nos dois *workspaces*.

### 16.2 Critérios gerais de aceite do release

| Critério | Verificação | Situação |
| --- | --- | --- |
| Todos os RFs de prioridade Alta implementados | §7 | **Atendido** |
| Todas as RNs implementadas no servidor | §8 | **Atendido** |
| Testes automatizados verdes | `npm test` → 8/8 | **Atendido** |
| Sem erro de tipagem | `npm run typecheck -w server`; `npm run build -w web` | **Atendido** |
| Mensagens revisadas e alinhadas ao catálogo | §9 | **Atendido** |
| Isolamento multi-tenant verificado | CT-006, CT-008 e roteiro J5 | **Atendido** |
| Roteiro manual executado ponta a ponta | §16.3 | **Atendido** |
| Rastreabilidade atualizada | §17 | **Atendido** |
| Acessibilidade verificada | §14.2 | **Parcialmente atendido** — lacunas declaradas e aceitas na PoC |
| Segurança verificada | `DAS.md` §12 | **Não atendido por decisão** — sem autenticação (DEC-001); **bloqueia produção, não a PoC** |
| Integrações homologadas | §10 | Não aplicável — não há integração externa |

### 16.3 Roteiro de homologação manual

| # | Passo | Resultado esperado |
| --- | --- | --- |
| 1 | `npm install && npm run seed && npm run dev` | API em `:3001` e web em `:5173`; mensagens `✓` por coleção no *seed* |
| 2 | Abrir a aplicação | Cabeçalho carregado com Alfa selecionado, 4 postos e os operadores do tenant |
| 3 | No posto `EST_01`, criar a OP `SN-TESTE-001` | `OP criada: SN-TESTE-001 na fila de Inspeção Inicial`; o item aparece na fila |
| 4 | Trocar para `EST_03` e tentar aprovar `SN-TESTE-001` | Faixa vermelha com **`Etapa obrigatória pendente: EST_02`** |
| 5 | Voltar a `EST_01`, usar "Processar Próximo" e aprovar | `SN-TESTE-001 aprovado → Montagem de Componentes` |
| 6 | Em `EST_02`, aprovar **sem** preencher insumo | `A estação EST_02 exige o registro de ao menos um insumo.` |
| 7 | Preencher componente e lote e aprovar | Aprovação registrada e avanço para `EST_03` |
| 8 | Aprovar em `EST_03` e em `EST_04` | Na última: `SN-TESTE-001 aprovado → FINALIZADO` |
| 9 | Tentar aprovar novamente em `EST_04` | `Item SN-TESTE-001 já finalizado.` |
| 10 | Criar `SN-TESTE-002`, aprovar em `EST_01`, e em `EST_02` reprovar **sem** motivo | `Informe o motivo da reprovação.` |
| 11 | Reprovar com o motivo "Solda fria" | `SN-TESTE-002 reprovado e BLOQUEADO (refugo)`; o item sai da fila |
| 12 | Tentar qualquer apontamento em `SN-TESTE-002` | `Item bloqueado: EST_02: Solda fria` |
| 13 | Abrir o **Andon** | WIP por estação, totais de finalizados e refugos; `SN-TESTE-002` na coluna Refugo com o motivo no cartão |
| 14 | Clicar no cartão de `SN-TESTE-001` | Janela com resumo, linha de tempo de 4 passagens e tabela de genealogia; fecha com `Esc` |
| 15 | Abrir **Rastreabilidade** e buscar `SN-TESTE-001` | Linha de tempo cronológica com nomes de estação e operador, tempo de ciclo, parâmetros e insumos |
| 16 | Clicar em **⚡ Simular lote (20)** | Aviso `20 peças em LOTE-SIM-…`; no Andon, cartões aparecendo e mudando de coluna a cada ciclo |
| 17 | Clicar novamente durante a execução | `Simulação já em execução para este tenant.` |
| 18 | Trocar o tenant para **Beta Eletrônicos** | Roteiro muda para 3 estações com outros nomes; operadores mudam; nenhum dado de Alfa visível |
| 19 | Buscar `SN-TESTE-001` no tenant Beta | `Número de série não encontrado: SN-TESTE-001` |
| 20 | Inspecionar `data/tenants/tenant_alfa/eventos_passagem.json` | Eventos legíveis e indentados, apenas acrescentados ao final do arquivo |
| 21 | `npm test` | 8 testes verdes |

### 16.4 Defeitos bloqueadores (definição)

| Severidade | Definição | Exemplos |
| --- | --- | --- |
| **Bloqueador** | Compromete a integridade dos dados ou o isolamento entre clientes | Perda de evento; apontamento aceito em item bloqueado; dado de um tenant visível em outro; salto de etapa aceito |
| **Crítico** | Impede um fluxo principal sem alternativa | Impossível apontar; Andon não carrega; criação de OP falha com dados válidos |
| **Maior** | Fluxo principal degradado, com alternativa | Mensagem incorreta; fila fora de ordem; genealogia não exibida na linha de tempo |
| **Menor** | Inconveniência | Rótulo impreciso; formatação de data |

Nenhum defeito bloqueador ou crítico conhecido nesta versão. As limitações da §5.4 são **escopo declarado**, não defeitos.

---

## 17. Matriz de rastreabilidade

### 17.1 Objetivo → RF → RN → Caso de teste → Evidência

| Objetivo / Épico | RF | RN | Story | Caso de teste | Evidência | Release |
| --- | --- | --- | --- | --- | --- | --- |
| **OBJ-01** Impedir avanço sem cumprir etapas | RF-013 | RN-003 | US-05 | **CT-002** | `tracking.test.ts` — "Poka-Yoke rejeita pular etapa" | MVP |
| OBJ-01 | RF-015 | RN-006 | US-06 | **CT-004** | "não permite aprovar duas vezes na mesma estação" | MVP |
| OBJ-01 | RF-016 | RN-005 | US-06 | **CT-003** | "percorre o roteiro até FINALIZADO…" (`409` após finalizar) | MVP |
| **OBJ-02** Conter refugo na estação | RF-012, RF-014 | RN-004, RN-007, RN-010 | US-07 | **CT-005** | "refugo bloqueia o item para novos apontamentos" | MVP |
| **OBJ-03** Dar visibilidade do WIP | RF-021, RF-023 | RN-015 | US-08 | **CT-006** | "isola dados entre tenants" (`wip_total`) | MVP |
| OBJ-03 | RF-022 | RN-019 | US-08 | **CT-005** | `refugos.total` verificado no Andon | MVP |
| OBJ-03 | RF-024, RF-025 | RES-06 | US-09 | Manual | Roteiro §16.3 passos 13–14 | MVP |
| **OBJ-04** Responder a recall | RF-020, RF-028 | RN-016 | US-10 | **CT-003** | `genealogia` com 1 registro após aprovação em `EST_02` | MVP |
| OBJ-04 | RF-026, RF-027 | RN-013 | US-11 | **CT-003**, **CT-006** | `timeline` na ordem `EST_01→EST_02→EST_03`; `404` cruzado entre tenants | MVP |
| **OBJ-05** Atender múltiplos clientes | RF-002, RF-003 | RN-013, RN-014 | US-01, US-02 | **CT-006**, **CT-008** | "isola dados entre tenants"; "rejeita tenant_id com path traversal" | MVP |
| OBJ-05 | RF-001, RF-004, RF-005 | RN-013 | US-01 | Manual / CT-006 | Roteiro §16.3 passos 2 e 18 | MVP |
| **OBJ-06** Comprovar conformidade em auditoria | RF-018 | RN-012 | US-12 | **CT-003** | Sequência de eventos verificada na linha de tempo | MVP |
| OBJ-06 | RF-019 | RN-011 | US-12 | Manual | Tempo de ciclo exibido na linha de tempo | MVP |
| **OBJ-01/02** Integridade do registro | RF-008 | RN-001, RN-002 | US-04 | **CT-001** | "cria OP aguardando na primeira estação" (+ `409` em duplicata) | MVP |
| OBJ-01/02 | RF-011 | RN-009 | US-05 | **CT-003** | `FINALIZADO` com `estacao_atual_id = null` | MVP |
| OBJ-01/02 | RF-017 | RN-008 | US-05 | **CT-003** | `400` na aprovação sem insumo em `EST_02` | MVP |
| OBJ-01/02 | RF-009, RF-010 | RN-015 | US-03 | CT-005 (indireto) | Item refugado ausente da fila | MVP |
| **Integridade técnica** | RF-018 | RN-012 | US-13 | **CT-007** | "serializa escritas concorrentes sem perder documentos" (30/30) | MVP |
| **OBJ-03** Dar vida à linha | RF-030, RF-031, RF-032 | RN-017, RN-018 | US-14 | Manual | Roteiro §16.3 passos 16–17 | MVP |
| **Suporte** | RF-033 | §9 | US-15 | Manual | Roteiro §16.3 passos 4, 6, 10, 11, 12 | MVP |
| **Suporte** | RF-034 | — | US-16 | Manual | Roteiro §16.3 passo 1 | MVP |
| **Contexto** | RF-006, RF-007 | — | US-02 | Manual | Roteiro §16.3 passos 2, 5 | MVP |
| **Rastreabilidade** | RF-029 | RN-013 | US-11 | Manual | Sugestões no campo de busca | MVP |

### 17.2 Casos de teste automatizados

| CT | Nome (`it`) no código | RFs cobertos | RNs cobertas |
| --- | --- | --- | --- |
| **CT-001** | cria OP aguardando na primeira estação | RF-008 | RN-001, RN-002 |
| **CT-002** | Poka-Yoke rejeita pular etapa | RF-013 | **RN-003** |
| **CT-003** | percorre o roteiro até FINALIZADO e registra genealogia | RF-011, RF-016, RF-017, RF-018, RF-020, RF-026, RF-028 | RN-005, RN-008, RN-009, RN-012, RN-016 |
| **CT-004** | não permite aprovar duas vezes na mesma estação | RF-015 | RN-006 |
| **CT-005** | refugo bloqueia o item para novos apontamentos | RF-012, RF-014, RF-022 | RN-004, RN-007, RN-010, RN-019 |
| **CT-006** | isola dados entre tenants | RF-002, RF-003, RF-004, RF-021, RF-023, RF-026 | **RN-013** |
| **CT-007** | serializa escritas concorrentes sem perder documentos | RF-008, RF-018 | Integridade (NFR-03) |
| **CT-008** | rejeita `tenant_id` com *path traversal* | RF-003 | RN-013 (segurança) |

### 17.3 Cobertura e lacunas de verificação

| Dimensão | Situação |
| --- | --- |
| RNs cobertas por teste automatizado | 13 de 19 (RN-001 a RN-013, RN-016, RN-019) |
| RNs verificadas apenas manualmente | RN-014 (tenant não ativo), RN-015 (ordenação da fila), RN-017, RN-018 (simulação) |
| RFs cobertos por teste automatizado | 18 de 34 |
| RFs verificados apenas manualmente | 16 — concentrados na interface e no simulador |
| **Lacuna principal** | **Nenhum teste exercita as rotas HTTP nem o middleware de tenant.** Os códigos 400/403/404 de MSG-001 a MSG-003 e a RN-014 são verificados apenas por roteiro manual (`DAS.md` DEB-003) |
| Lacuna secundária | Nenhum teste de interface (E2E); todo o comportamento da SPA é verificado manualmente |

---

## 18. Pendências, dúvidas e decisões funcionais

| ID | Tema | Pergunta / pendência | Impacto | Owner | Prazo | Decisão | Data |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **DEC-001** | Autenticação e autorização | O MVP deve ter login e controle de acesso por papel? | **Alto** — sem isso, `operador_id` é forjável e a trilha não prova autoria; o sistema não pode ser exposto | Produto / Arquitetura | Fase 2 do roadmap | **Decidido: fora do MVP.** Seletores explícitos de tenant, posto e operador no cabeçalho. É **pré-requisito bloqueante** para qualquer ambiente compartilhado | 15/10/2026 |
| **DEC-002** | Retrabalho e desbloqueio de refugo | Um item refugado pode ser desbloqueado, retrabalhado e reinserido na linha? | **Alto** — hoje o refugo é terminal, o que não reflete a prática fabril, em que boa parte do refugo é recuperável | Produto | Fase 6 do roadmap | **Decidido: fora do MVP.** Depende de DEC-001: desbloquear sem identidade autenticada criaria um furo de auditoria pior que a ausência da funcionalidade. A implementação deve usar **evento compensatório**, preservando a trilha original | 15/10/2026 |
| **DEC-003** | Atualização em tempo real | Usar WebSocket/SSE em vez de *polling* de 2 s? | Médio — afeta a latência percebida e o custo de leitura | Arquitetura | Fase 6 | **Decidido: *polling* de 2 s no MVP.** Atende a percepção de tempo real sem estado de conexão. Reavaliar quando o custo de leitura for medido (`DAS.md` §21.2) | 15/10/2026 |
| **DEC-004** | Gestão de cadastros pela interface | Tenants, usuários e roteiros devem ser gerenciados por tela? | Médio — hoje exige edição de arquivo ou execução do `seed` | Produto | A definir | **Decidido: fora do MVP.** Também é pré-requisito para suportar roteiros não lineares (PRE-03) | 15/10/2026 |
| **DEC-005** | Contrato de API | Publicar o contrato em OpenAPI 3.1? | Médio — bloqueia consumidores externos e testes de contrato | Arquitetura | Fase 1 | **Em aberto.** Há um template de referência disponível (`Template_Swagger_OpenAPI_Completo.pdf`). A §11 do `DAS.md` já documenta os 11 endpoints, servindo de insumo direto | — |
| **DEC-006** | Consultas analíticas e exportação | Implementar busca reversa por lote de insumo, indicadores de tempo de ciclo e refugo, e exportação? | **Alto** para a busca reversa: é o caso de uso clássico de recall e **todos os dados necessários já existem** | Produto | A definir | **Em aberto.** Priorizar a busca reversa por `numero_serie_ou_lote_filho`: alto valor e esforço baixo (§12.4) | — |
| **DEC-007** | Privacidade do vínculo operador↔evento | Como conciliar a imutabilidade da trilha com o direito de eliminação de dados pessoais (LGPD)? | Médio — a trilha vincula nominalmente cada apontamento a um operador | Produto / Jurídico | Antes de uso com dados reais | **Em aberto.** Encaminhamento técnico sugerido: **pseudonimizar** o operador na trilha em vez de excluir o evento, preservando a auditabilidade (`DAS.md` §12.9) | — |
| **DEC-008** | Correção de apontamento equivocado | O que fazer quando o operador aponta a série errada? | Médio — hoje o erro é permanente (RN-012) e, se foi reprovação, o item fica bloqueado indevidamente | Produto | Junto com DEC-002 | **Em aberto.** Depende de DEC-001 e DEC-002; o padrão adequado é o evento compensatório | — |
| **DEC-009** | Política de retenção da trilha | Por quanto tempo os eventos devem ser mantidos? | Médio — define volumetria, custo e conformidade | Qualidade / Jurídico | Antes de produção | **Em aberto.** Referência inicial: ≥ 5 anos para rastreabilidade fabril | — |
| **DEC-010** | Suporte a dispositivo móvel | O posto do operador deve funcionar em tablet ou celular? | Baixo/Médio — muda o projeto de interface, especialmente o Andon | Produto | A definir | **Em aberto.** Hoje o suporte declarado é desktop a partir de 1366×768 (§14.3) | — |

---

# Modelo detalhado de requisito funcional

## Ficha de RF — RF-011 · Apontar aprovação

| Campo | Preenchimento |
| --- | --- |
| **ID** | RF-011 |
| **Título** | Apontar aprovação |
| **Objetivo** | Registrar que um item cumpriu com sucesso a etapa da estação e avançá-lo no roteiro, gravando evidência imutável da passagem |
| **Atores** | AT-01 Operador de Produção; AT-05 Simulador de Linha |
| **Prioridade** | Alta |
| **Release** | MVP |
| **Pré-condições** | Tenant `ATIVO` resolvido; item existe no tenant; item não bloqueado; item não finalizado; item sem aprovação prévia nesta estação; etapa anterior obrigatória aprovada; operador informado |
| **Gatilho** | O operador informa a série e aciona **✔ Aprovar** (ou o simulador executa um passo do lote) |
| **Fluxo principal** | 1. Informar ou selecionar o número de série. 2. Preencher os insumos, se a estação os exigir. 3. Acionar Aprovar. 4. O sistema valida as dez condições na ordem da §9.4. 5. Calcula o tempo de ciclo (RN-011). 6. Grava o evento imutável (RN-012). 7. Grava a genealogia, se houver insumos (RN-016). 8. Atualiza o estado do item (RN-009). 9. Exibe faixa verde e atualiza a fila |
| **Fluxos alternativos** | **A1.** Última estação (`proxima_estacao_padrao = null`) → `status = FINALIZADO`, estação atual nula, mensagem `→ FINALIZADO`. **A2.** Série informada pelo clique na fila ou por "Processar Próximo", em vez de digitada. **A3.** Tempo de ciclo informado explicitamente (simulador) prevalece sobre o calculado |
| **Exceções** | **E1.** Etapa anterior pendente → `422` MSG-014, nada gravado. **E2.** Item bloqueado → `409` MSG-011. **E3.** Já aprovado nesta estação → `409` MSG-013. **E4.** Item finalizado → `409` MSG-012. **E5.** Insumo exigido e ausente → `400` MSG-015. **E6.** Série inexistente → `404` MSG-009. **E7.** Estação fora do roteiro → `404` MSG-010. **E8.** Operador ausente → `400` MSG-008. **E9.** Tenant ausente, inexistente ou inativo → `400`/`404`/`403` MSG-001 a MSG-003 |
| **Pós-condições** | Um evento `APROVADO` acrescentado à trilha; item em `EM_PRODUCAO` na estação seguinte **ou** `FINALIZADO`; registros de genealogia criados quando houver insumos; item removido da fila da estação atual e presente na fila da seguinte |
| **Regras associadas** | RN-003, RN-004, RN-005, RN-006, RN-008, RN-009, RN-011, RN-012, RN-013, RN-016 |
| **Dados de entrada** | `numero_serie`, `estacao_id`, `operador_id`, `resultado = "APROVADO"`, `parametros?`, `insumos?[]`, `tempo_ciclo_segundos?` |
| **Saídas** | `{ evento, ordem, genealogia }` e mensagem de confirmação MSG-032 ou MSG-033 |
| **Dependências** | Roteiro configurado; OP existente; operador cadastrado no tenant |
| **Critérios de aceite** | Ver cenários BDD abaixo |
| **Rastreabilidade** | OBJ-01 / US-05 / **CT-003** |

## Ficha de RF — RF-012 · Apontar reprovação / refugo

| Campo | Preenchimento |
| --- | --- |
| **ID** | RF-012 |
| **Título** | Apontar reprovação / refugo |
| **Objetivo** | Registrar a não conformidade detectada na estação e **conter o item**, impedindo que avance na linha |
| **Atores** | AT-01 Operador de Produção; AT-05 Simulador de Linha |
| **Prioridade** | Alta |
| **Release** | MVP |
| **Pré-condições** | As mesmas de RF-011, **mais** motivo da reprovação preenchido |
| **Gatilho** | O operador informa a série e o motivo, e aciona **✖ Reprovar / Refugo** |
| **Fluxo principal** | 1. Informar a série. 2. Preencher o **Motivo** (obrigatório). 3. Acionar Reprovar. 4. O sistema valida as condições da §9.4. 5. Grava o evento `REPROVADO` com o motivo em `parametros.motivo`. 6. Define `status = REFUGO`, `bloqueado = true` e `motivo_bloqueio = "<EST>: <motivo>"`. 7. Exibe faixa vermelha e atualiza a fila |
| **Fluxos alternativos** | **A1.** Reprovação em estação que exige insumo → **não** exige insumo (RN-008 aplica-se só à aprovação). **A2.** Reprovação na primeira estação → item refugado sem nenhuma aprovação prévia |
| **Exceções** | **E1.** Motivo vazio → `400` MSG-016, nada gravado. **E2.** Item já bloqueado → `409` MSG-011. **E3.** Etapa anterior pendente → `422` MSG-014 (**a validação de sequência também vale para reprovar**). **E4.** Item finalizado → `409` MSG-012 |
| **Pós-condições** | Evento `REPROVADO` na trilha; item em `REFUGO`, bloqueado, **mantido na estação da reprovação**; item fora de todas as filas e presente na coluna Refugo do Andon; qualquer apontamento futuro recusado |
| **Regras associadas** | RN-003, RN-004, RN-007, RN-010, RN-012, RN-013 |
| **Dados de entrada** | `numero_serie`, `estacao_id`, `operador_id`, `resultado = "REPROVADO"`, `motivo` (obrigatório), `parametros?` |
| **Saídas** | `{ evento, ordem, genealogia: [] }` e mensagem MSG-034 |
| **Dependências** | Roteiro configurado; OP existente |
| **Critérios de aceite** | Ver cenários BDD abaixo |
| **Rastreabilidade** | OBJ-02 / US-07 / **CT-005** |

## Exemplos de critérios de aceite em BDD

### RF-011 — Apontar aprovação

```gherkin
Cenário: aprovação em estação intermediária avança o item
  Dado um item aprovado na estação EST_01
  E que o item não está bloqueado nem finalizado
  Quando o operador aprovar o item na estação EST_02 informando um insumo válido
  Então o sistema deve gravar um evento APROVADO para EST_02
  E deve registrar o insumo na genealogia vinculado a EST_02
  E o status do item deve passar a EM_PRODUCAO
  E a estação atual do item deve passar a EST_03
  E a interface deve exibir a confirmação em faixa verde.

Cenário: aprovação na última estação finaliza o item
  Dado um item aprovado em todas as estações anteriores
  E que a estação atual não possui próxima estação padrão
  Quando o operador aprovar o item nessa estação
  Então o status do item deve passar a FINALIZADO
  E a estação atual do item deve ficar vazia
  E o item deve aparecer na coluna Finalizados do Andon.

Cenário: aprovação sem cumprir a etapa anterior é recusada
  Dado um item aprovado apenas na estação EST_01
  Quando o operador tentar aprovar o item na estação EST_03
  Então o sistema não deve gravar nenhum evento
  E deve recusar a operação informando "Etapa obrigatória pendente: EST_02"
  E o item deve permanecer na estação em que estava.

Cenário: aprovação sem insumo em estação que o exige é recusada
  Dado um item aprovado na estação EST_01
  E que a estação EST_02 exige o registro de insumos
  Quando o operador aprovar o item em EST_02 sem informar nenhum insumo
  Então o sistema não deve gravar nenhum evento
  E deve informar que a estação exige o registro de ao menos um insumo.

Cenário: segunda aprovação na mesma estação é recusada
  Dado um item já aprovado na estação EST_01
  Quando o operador tentar aprovar o mesmo item novamente em EST_01
  Então o sistema deve recusar a operação
  E deve informar que o item já foi aprovado naquela estação.

Cenário: insumo com campos incompletos é descartado
  Dado um item aprovado na estação EST_01
  Quando o operador aprovar o item em EST_02 informando dois insumos,
       sendo um completo e um com o lote em branco
  Então o sistema deve registrar apenas o insumo completo na genealogia
  E a aprovação deve ser concluída com sucesso.
```

### RF-012 — Apontar reprovação / refugo

```gherkin
Cenário: reprovação com motivo bloqueia o item
  Dado um item em produção na estação EST_02
  Quando o operador reprovar o item informando o motivo "Solda fria"
  Então o sistema deve gravar um evento REPROVADO para EST_02
  E o motivo deve constar nos parâmetros do evento
  E o status do item deve passar a REFUGO
  E o item deve ficar bloqueado com o motivo "EST_02: Solda fria"
  E o item deve deixar de aparecer na fila de qualquer posto
  E o item deve aparecer na coluna Refugo do Andon.

Cenário: reprovação sem motivo é recusada
  Dado um item em produção na estação EST_02
  Quando o operador tentar reprovar o item sem informar o motivo
  Então o sistema não deve gravar nenhum evento
  E deve informar que o motivo da reprovação é obrigatório
  E o item deve permanecer em produção.

Cenário: item bloqueado não aceita novos apontamentos
  Dado um item reprovado e bloqueado na estação EST_02
  Quando qualquer operador tentar aprovar ou reprovar esse item em qualquer estação
  Então o sistema deve recusar a operação
  E deve informar o bloqueio e o motivo registrado
  E nenhum evento deve ser gravado.
```

### RF-008 — Criar ordem de produção

```gherkin
Cenário: criação com dados válidos
  Dado que não existe item com o número de série informado no tenant
  E que o tenant possui roteiro de estações configurado
  Quando o operador criar a ordem informando número de série, modelo e lote
  Então o sistema deve criar o item com status AGUARDANDO
  E a estação atual deve ser a primeira do roteiro
  E a interface deve confirmar a criação indicando a fila de destino.

Cenário: número de série duplicado no mesmo tenant
  Dado que já existe um item com o número de série informado no tenant
  Quando o operador tentar criar outra ordem com o mesmo número de série
  Então o sistema não deve criar o item
  E deve informar que o número de série já está cadastrado.

Cenário: mesmo número de série em tenant diferente é permitido
  Dado que existe um item com o número de série "SN-1" no tenant Alfa
  Quando o operador criar uma ordem com o número de série "SN-1" no tenant Beta
  Então o sistema deve criar o item normalmente no tenant Beta
  E os dois itens devem permanecer independentes.

Cenário: campos obrigatórios ausentes
  Dado um operador na primeira estação do roteiro
  Quando tentar criar uma ordem sem informar o modelo
  Então o sistema não deve criar o item
  E deve solicitar número de série, modelo e lote.
```

### RF-013 — Validar a sequência do roteiro (Poka-Yoke)

```gherkin
Cenário: etapa anterior não obrigatória não bloqueia
  Dado um roteiro em que a estação EST_02 não é obrigatória
  E um item aprovado apenas na estação EST_01
  Quando o operador aprovar o item na estação EST_03
  Então o sistema deve aceitar o apontamento
  E o item deve avançar normalmente.

Cenário: primeira estação não exige etapa anterior
  Dado um item recém-criado, sem nenhum apontamento
  Quando o operador aprovar o item na primeira estação do roteiro
  Então o sistema deve aceitar o apontamento.

Cenário: a validação de sequência também vale para reprovação
  Dado um item aprovado apenas na estação EST_01
  Quando o operador tentar reprovar o item na estação EST_03 informando um motivo
  Então o sistema deve recusar a operação informando "Etapa obrigatória pendente: EST_02".
```

### RF-003 / RN-013 — Isolamento multi-tenant

```gherkin
Cenário: consulta cruzada entre tenants não retorna dados
  Dado um item existente apenas no tenant Alfa
  Quando um usuário do tenant Beta consultar a rastreabilidade desse número de série
  Então o sistema deve responder que o número de série não foi encontrado
  E nenhum dado do tenant Alfa deve ser exposto.

Cenário: operação sem identificação de tenant é recusada
  Quando uma requisição operacional for enviada sem o cabeçalho de tenant
  Então o sistema deve recusar a operação
  E deve informar que o cabeçalho é obrigatório.

Cenário: tenant suspenso não opera
  Dado um tenant cujo status não é ATIVO
  Quando qualquer operação for solicitada para esse tenant
  Então o sistema deve recusar a operação informando que o tenant não está ativo.

Cenário: identificador de tenant malicioso é barrado
  Quando uma requisição informar um identificador de tenant contendo travessia de diretório
  Então o sistema deve recusar a operação antes de qualquer acesso a dados.
```

### RF-030 — Disparar simulação de lote

```gherkin
Cenário: simulação gera movimento válido na linha
  Dado um tenant com roteiro configurado e nenhuma simulação em andamento
  Quando o gestor disparar uma simulação de 20 peças
  Então o sistema deve aceitar imediatamente a solicitação
  E deve informar a quantidade de peças e o identificador do lote
  E as peças devem avançar progressivamente pelas estações
  E todas as passagens registradas devem respeitar as regras de sequência
  E parte das peças deve ser reprovada, aparecendo na coluna Refugo.

Cenário: simulações concorrentes no mesmo tenant são recusadas
  Dado que existe uma simulação em andamento no tenant
  Quando o gestor disparar outra simulação no mesmo tenant
  Então o sistema deve recusar a solicitação
  E deve informar que já existe simulação em execução.

Cenário: tenants distintos simulam em paralelo
  Dado que existe uma simulação em andamento no tenant Alfa
  Quando o gestor disparar uma simulação no tenant Beta
  Então o sistema deve aceitar a solicitação.
```

---

# Exemplos completos

## E1. RF — Registrar passagem com evidência imutável

Exemplo de requisito escrito para ser diretamente testável, com a imutabilidade como critério central.

- **RF-018** — O sistema deve registrar, para cada apontamento aceito, um evento contendo número de série, estação, operador, resultado, tempo de ciclo, parâmetros de processo e data/hora.
- **Pré-condição:** apontamento aprovado por todas as validações da §9.4.
- **Fluxo:** o evento é **acrescentado** à trilha do tenant antes de qualquer atualização do estado consolidado do item.
- **Exceção:** nenhuma. Se o apontamento é aceito, o evento é gravado; se é recusado, nada é gravado.
- **Critério:** após N apontamentos aceitos, existem exatamente N eventos, em ordem cronológica crescente; nenhum evento anterior foi alterado; **não existe operação, em nenhuma interface, capaz de alterar ou remover um evento**.
- **Exemplo de preenchimento:** `RF-018 | Prioridade: Alta | Release: MVP | Verificação: CT-003`

## E2. RF — Conter item não conforme

Exemplo de requisito cujo valor está em **impedir** uma ação, não em permitir.

- **RF-014** — O sistema deve recusar qualquer apontamento sobre item bloqueado, informando o motivo registrado do bloqueio.
- **Pré-condição:** item com `bloqueado = true`.
- **Fluxo:** a verificação ocorre **antes** da validação de sequência, para que o operador receba a informação mais relevante (o bloqueio) em vez de uma pendência de etapa.
- **Exceção:** **não há exceção nem via de desbloqueio nesta versão** (DEC-002).
- **Critério:** a recusa usa `409` e a mensagem `Item bloqueado: <motivo>`; nenhum evento é gravado; o comportamento é idêntico para aprovação e reprovação, em qualquer estação.
- **Exemplo de preenchimento:** `RF-014 | Prioridade: Alta | Release: MVP | Verificação: CT-005`

## E3. RF — Consultar rastreabilidade e genealogia

Exemplo de requisito de consulta com saída composta.

- **RF-026** — Usuário do tenant pode consultar o histórico completo de um item pelo número de série.
- **Saída:** estado consolidado do item, trilha de passagens em ordem cronológica e lista de insumos vinculados.
- **Enriquecimento:** identificadores de estação e de operador são resolvidos para nomes legíveis; na ausência de correspondência, o identificador é exibido.
- **Visibilidade:** restrita ao tenant ativo; série de outro tenant responde "não encontrado" (RN-013).
- **Formato de exportação:** **nenhum** — não há exportação nesta versão (DEC-006).
- **Critério:** a consulta cobre item sem passagens (trilha vazia com mensagem explicativa), item sem insumos (tabela substituída por mensagem), item finalizado, item refugado (com o bloqueio em destaque) e série inexistente (`404`).
- **Exemplo de preenchimento:** `RF-026 | Prioridade: Alta | Release: MVP | Verificação: CT-003, CT-006`

## E4. RN — Regra de negócio independente de interface

- **RN-003** — Um item somente pode ser apontado na estação de ordem sequencial N quando possuir registro de aprovação na estação de ordem N−1, caso esta seja obrigatória.
- **Fonte:** `dev.md` §5.1 (Validação de Fluxo — Poka-Yoke).
- **Condição de aplicação:** todo apontamento, **aprovação ou reprovação**.
- **Resultado:** recusa com `422` e a mensagem literal `Etapa obrigatória pendente: EST_XX`, onde `EST_XX` é o identificador da estação pendente.
- **Exceções:** não se aplica à primeira estação do roteiro (não há anterior); não se aplica quando a estação anterior tem `obrigatorio: false`.
- **Requisitos impactados:** RF-011, RF-012, RF-013.
- **Observação de projeto:** a regra é avaliada contra a **trilha de eventos**, não contra o campo `estacao_atual_id` da projeção. Essa escolha é deliberada: a trilha é a fonte da verdade e imutável, o que torna a validação resistente a qualquer divergência da projeção.

## E5. RN — Regra derivada do estado consolidado

- **RN-015** — Integram a fila de uma estação, e seu WIP, os itens cuja estação atual é essa estação, que não estejam bloqueados e cujo status não seja `FINALIZADO`; a fila é ordenada da atualização mais antiga para a mais recente.
- **Fonte:** implementação, derivada de `dev.md` §6 (Andon com contagem de WIP).
- **Condição de aplicação:** consulta de fila do posto e composição das colunas do Andon.
- **Resultado:** itens refugados e finalizados ficam fora das colunas de estação, aparecendo em colunas dedicadas.
- **Exceções:** nenhuma.
- **Requisitos impactados:** RF-009, RF-021.
- **Observação de projeto:** a ordenação crescente por última atualização implementa, na prática, uma disciplina **FIFO** no posto — o item que espera há mais tempo é o próximo sugerido por "Processar Próximo", o que reduz o tempo máximo de permanência em WIP.

---

# Tabelas reutilizáveis

## Catálogo resumido de requisitos

| ID | Título | Ator | Prioridade | Release | Status |
| --- | --- | --- | --- | --- | --- |
| RF-001 | Listar tenants | Todos | Alta | MVP | Implementado |
| RF-002 | Selecionar tenant ativo | Todos | Alta | MVP | Implementado |
| RF-003 | Resolver e validar o tenant em toda operação | Sistema | Alta | MVP | Implementado |
| RF-004 | Listar operadores do tenant | Todos | Média | MVP | Implementado |
| RF-005 | Listar o roteiro de estações | Todos | Alta | MVP | Implementado |
| RF-006 | Selecionar posto de trabalho ativo | AT-01 | Alta | MVP | Implementado |
| RF-007 | Selecionar operador ativo | AT-01 | Média | MVP | Implementado |
| RF-008 | Criar ordem de produção | AT-01 | Alta | MVP | Implementado |
| RF-009 | Consultar a fila do posto | AT-01 | Alta | MVP | Implementado |
| RF-010 | Processar próximo item | AT-01 | Baixa | MVP | Implementado |
| RF-011 | Apontar aprovação | AT-01, AT-05 | Alta | MVP | Implementado |
| RF-012 | Apontar reprovação / refugo | AT-01, AT-05 | Alta | MVP | Implementado |
| RF-013 | Validar a sequência do roteiro (Poka-Yoke) | Sistema | Alta | MVP | Implementado |
| RF-014 | Bloquear item refugado | Sistema | Alta | MVP | Implementado |
| RF-015 | Impedir apontamento duplicado na mesma estação | Sistema | Alta | MVP | Implementado |
| RF-016 | Impedir apontamento em item finalizado | Sistema | Alta | MVP | Implementado |
| RF-017 | Exigir genealogia nas estações que a requerem | Sistema | Média | MVP | Implementado |
| RF-018 | Registrar evento de passagem imutável | Sistema | Alta | MVP | Implementado |
| RF-019 | Calcular o tempo de ciclo | Sistema | Média | MVP | Implementado |
| RF-020 | Registrar genealogia de insumos | AT-01, AT-05 | Média | MVP | Implementado |
| RF-021 | Exibir WIP por estação | AT-02 | Alta | MVP | Implementado |
| RF-022 | Exibir finalizados e refugos | AT-02 | Alta | MVP | Implementado |
| RF-023 | Exibir WIP total e horário da apuração | AT-02 | Média | MVP | Implementado |
| RF-024 | Atualizar automaticamente | Todos | Alta | MVP | Implementado |
| RF-025 | Abrir o detalhe de um item a partir do Andon | AT-02 | Média | MVP | Implementado |
| RF-026 | Consultar rastreabilidade por número de série | AT-03 | Alta | MVP | Implementado |
| RF-027 | Exibir a linha de tempo enriquecida | AT-03 | Alta | MVP | Implementado |
| RF-028 | Exibir a genealogia vinculada | AT-03 | Média | MVP | Implementado |
| RF-029 | Sugerir números de série na busca | AT-03 | Baixa | MVP | Implementado |
| RF-030 | Disparar simulação de lote | AT-02 | Média | MVP | Implementado |
| RF-031 | Consultar o status da simulação | AT-02 | Baixa | MVP | Implementado |
| RF-032 | Impedir simulações concorrentes | Sistema | Média | MVP | Implementado |
| RF-033 | Fornecer feedback imediato de sucesso ou erro | AT-01 | Alta | MVP | Implementado |
| RF-034 | Gerar a base inicial de dados | AT-04 | Média | MVP | Implementado |

## Regras de negócio

| ID | Regra | Condição | Exceção | Fonte |
| --- | --- | --- | --- | --- |
| RN-001 | Número de série único por tenant | Ao criar OP | Permitido em tenants distintos | `dev.md` §4.C |
| RN-002 | OP nasce na primeira estação, em `AGUARDANDO` | Ao criar OP | Sem roteiro → `422` | `dev.md` §4.B |
| RN-003 | Poka-Yoke: etapa N exige aprovação em N−1 | Todo apontamento | Primeira estação; estação anterior não obrigatória | `dev.md` §5.1 |
| RN-004 | Item bloqueado não aceita apontamento | Todo apontamento | **Nenhuma** | `dev.md` §5.2 |
| RN-005 | Item finalizado não aceita apontamento | Todo apontamento | Nenhuma | Implementação |
| RN-006 | Aprovação única por estação | Todo apontamento | Nenhuma | `PLANO.md` |
| RN-007 | Reprovação exige motivo | Apontamento `REPROVADO` | Nenhuma | `PLANO.md` |
| RN-008 | Estação com `registra_insumos` exige insumo na aprovação | Aprovação | Não se aplica à reprovação | `dev.md` §4.E |
| RN-009 | Aprovação avança ou finaliza o item | Aprovação aceita | Nenhuma | `dev.md` §4.C |
| RN-010 | Reprovação refuga e bloqueia o item | Reprovação aceita | Nenhuma | `dev.md` §5.2 |
| RN-011 | Tempo de ciclo = agora − evento anterior | Todo apontamento | Valor informado prevalece | `dev.md` §4.D |
| RN-012 | Trilha de eventos imutável | Sempre | **Nenhuma** | `dev.md` §4.D |
| RN-013 | Isolamento multi-tenant | Toda rota operacional | Apenas `GET /api/tenants` | `dev.md` §1.3 |
| RN-014 | Somente tenant `ATIVO` opera | Toda rota operacional | Nenhuma | Negócio (SaaS) |
| RN-015 | Composição e ordenação de fila e WIP | Fila e Andon | Nenhuma | Implementação |
| RN-016 | Genealogia só em aprovação | Aprovação com insumos | Insumo incompleto é descartado | `dev.md` §4.E |
| RN-017 | Uma simulação por tenant | Ao simular | Tenants distintos em paralelo | `PLANO.md` |
| RN-018 | Perfil do lote simulado (~10 % refugo, ~60 % completo) | Durante a simulação | Peça com erro é abandonada | `PLANO.md` |
| RN-019 | Finalizados e Refugo exibem 20 itens; total é completo | Consulta ao Andon | Nenhuma | Implementação |

## Matriz de permissões

| Funcionalidade | AT-01 Operador | AT-02 Gestor | AT-03 Qualidade | AT-04 Admin |
| --- | --- | --- | --- | --- |
| Consultar fila do posto | Sim | Sim | Não | Sim |
| Criar OP | Sim | Não | Não | Sim |
| Aprovar / Reprovar | Sim | Não | Não | Sim |
| Registrar insumos | Sim | Não | Não | Sim |
| Visualizar Andon | Sim | Sim | Sim | Sim |
| Consultar rastreabilidade | Sim | Sim | Sim | Sim |
| Disparar simulação | Não | Sim | Não | Sim |
| Alterar roteiro | Não | Não | Não | Sim (arquivo) |
| Desbloquear refugo | Não | Não | Não | Não |

> **Não implementada.** Intenção de projeto e especificação de entrada para DEC-001 (§4.4).

## Matriz de integrações funcionais

| Integração | Gatilho | Entrada | Saída | Falha / contingência |
| --- | --- | --- | --- | --- |
| SPA → API | Ação do usuário ou ciclo de 2 s | JSON + `x-tenant-id` | Dados ou `{erro}` | Mensagem exibida; conteúdo preservado; nova tentativa em 2 s |
| Simulador → Motor de regras | `POST /api/simulador/lote` | Peça, estação, operador, resultado sorteados | Evento + OP atualizada | Peça abandonada e erro em log; lote prossegue |
| Seed → Base de dados | `npm run seed` | Dados determinísticos | Arquivos JSON recriados | **Destrutivo:** apaga `data/` sem confirmação |
| Sistemas externos | — | — | — | **Nenhuma integração externa no MVP** |

## Mensagens e validações

| ID | Contexto | Condição | Mensagem | Ação possível |
| --- | --- | --- | --- | --- |
| MSG-001 | Rota operacional | Header ausente | `Header x-tenant-id obrigatório.` | Selecionar tenant |
| MSG-002 | Rota operacional | Tenant inexistente | `Tenant não encontrado: <id>` | Verificar o identificador |
| MSG-003 | Rota operacional | Tenant não ativo | `Tenant <id> não está ativo.` | Acionar o administrador |
| MSG-004 | Criar OP | Campo vazio | `Informe número de série, modelo e lote.` | Preencher os campos |
| MSG-005 | Criar OP | Série duplicada | `Número de série já cadastrado: <série>` | Usar outra série |
| MSG-006 | Criar OP | Sem roteiro | `Tenant sem roteiro de estações configurado.` | Configurar o roteiro |
| MSG-011 | Apontamento | Item bloqueado | `Item bloqueado: <motivo>` | Separar o item |
| MSG-013 | Apontamento | Já aprovado | `Item <série> já aprovado em <EST>.` | Avançar de posto |
| MSG-014 | Apontamento | Etapa pendente | **`Etapa obrigatória pendente: EST_XX`** | Encaminhar ao posto pendente |
| MSG-015 | Apontamento | Sem insumo | `A estação <EST> exige o registro de ao menos um insumo.` | Informar o insumo |
| MSG-016 | Apontamento | Sem motivo | `Informe o motivo da reprovação.` | Preencher o motivo |
| MSG-018 | Simulação | Já em execução | `Simulação já em execução para este tenant.` | Aguardar |

> Catálogo completo (MSG-001 a MSG-035) na §9.

## Rastreabilidade

| Objetivo/Épico | RF | RN | Story | Caso de teste | Evidência | Release |
| --- | --- | --- | --- | --- | --- | --- |
| OBJ-01 Conformidade de roteiro | RF-013 | RN-003 | US-05 | CT-002 | `tracking.test.ts` | MVP |
| OBJ-02 Contenção de refugo | RF-012, RF-014 | RN-004, RN-007, RN-010 | US-07 | CT-005 | `tracking.test.ts` | MVP |
| OBJ-03 Visibilidade de WIP | RF-021 a RF-025 | RN-015, RN-019 | US-08, US-09 | CT-005, CT-006 | `tracking.test.ts` + roteiro §16.3 | MVP |
| OBJ-04 Resposta a recall | RF-020, RF-026 a RF-028 | RN-016, RN-013 | US-10, US-11 | CT-003 | `tracking.test.ts` | MVP |
| OBJ-05 Multi-tenancy | RF-001 a RF-003 | RN-013, RN-014 | US-01, US-02 | CT-006, CT-008 | `tracking.test.ts` | MVP |
| OBJ-06 Auditoria | RF-018, RF-019 | RN-011, RN-012 | US-12 | CT-003 | `tracking.test.ts` | MVP |

> Matriz completa na §17.

## Pendências e decisões

| ID | Tema | Pergunta/pendência | Impacto | Owner | Prazo | Decisão |
| --- | --- | --- | --- | --- | --- | --- |
| DEC-001 | Autenticação | Login e autorização por papel? | Alto | Produto/Arquitetura | Fase 2 | Fora do MVP; **bloqueante para produção** |
| DEC-002 | Retrabalho de refugo | Desbloquear e reinserir item? | Alto | Produto | Fase 6 | Fora do MVP; depende de DEC-001 |
| DEC-003 | Tempo real | WebSocket em vez de *polling*? | Médio | Arquitetura | Fase 6 | *Polling* de 2 s no MVP |
| DEC-004 | Cadastros pela UI | Gerenciar tenants, usuários e roteiro por tela? | Médio | Produto | A definir | Fora do MVP |
| DEC-005 | Contrato de API | Publicar OpenAPI 3.1? | Médio | Arquitetura | Fase 1 | **Em aberto** |
| DEC-006 | Analítico e exportação | Busca reversa por lote e indicadores? | Alto | Produto | A definir | **Em aberto** — priorizar busca reversa |
| DEC-007 | Privacidade | Imutabilidade vs. direito de eliminação | Médio | Produto/Jurídico | Antes de dado real | **Em aberto** — pseudonimização |
| DEC-008 | Correção de apontamento | Como corrigir erro de operador? | Médio | Produto | Com DEC-002 | **Em aberto** — evento compensatório |
| DEC-009 | Retenção | Por quanto tempo manter a trilha? | Médio | Qualidade/Jurídico | Antes de produção | **Em aberto** — referência ≥ 5 anos |
| DEC-010 | Dispositivos | Suportar tablet/celular? | Baixo/Médio | Produto | A definir | **Em aberto** — hoje desktop |

---

# Checklist de qualidade do RFS

- ☑ **Todo requisito possui ID único e estável.** RF-001 a RF-034, RN-001 a RN-019, MSG-001 a MSG-035; identificadores nunca são reutilizados (§1.6).
- ☑ **Cada RF descreve uma capacidade verificável, não uma solução técnica desnecessária.** Os RFs expressam comportamento observável; as decisões técnicas estão no `DAS.md`.
- ☑ **Critérios de aceite são objetivos e testáveis.** Cada RF declara código HTTP, mensagem exata e estado resultante; os principais têm cenários BDD.
- ☑ **Fluxos alternativos e erros relevantes foram descritos.** As fichas de RF-011 e RF-012 listam A1–A3 e E1–E9; a §9.4 fixa a **ordem de avaliação** das validações.
- ☑ **Regras de negócio estão separadas e rastreáveis.** As 19 RNs estão na §8, com condição, resultado, exceção e fonte, e são referenciadas por cada RF.
- ☑ **Perfis e permissões foram revisados.** §4, **com a ressalva explícita** de que a matriz é intenção de projeto e não está tecnicamente imposta (DEC-001).
- ☑ **Integrações e comportamento em falha foram especificados.** §10, incluindo a declaração de que não há integração externa e o comportamento sob indisponibilidade.
- ☑ **NFRs críticos estão referenciados.** §15, com vínculo ao `DAS.md` e indicação dos que **não** são atendidos (NFR-06 a NFR-08).
- ☑ **Há rastreabilidade para backlog e testes.** §17 liga objetivo → RF → RN → story → CT → evidência, com as lacunas de cobertura declaradas na §17.3.
- ☑ **Termos ambíguos foram substituídos por critérios verificáveis.** "Tempo real" → ≤ 2 s (RES-06); "rápido" → p95 < 300 ms (NFR-01); "muitos itens" → 20 na lista, total completo (RN-019); "aproximadamente 10 % de refugo" → RN-018.
- ☑ **Pendências abertas possuem owner e prazo.** DEC-001 a DEC-010 na §18.
- ☑ **Versão aprovada possui histórico de revisão e aprovadores.** Controle do documento, versões 0.1 → 1.0.
- ☑ **Mensagens ao usuário estão catalogadas e versionadas.** §9, com a observação de que MSG-014 é contrato literal verificado por teste.
- ☑ **Limitações da versão estão declaradas, não omitidas.** §3.2 (fora de escopo) e §5.4 (limitações conhecidas), com destaque para refugo terminal, ausência de autorização e inexistência de busca reversa por lote.

---

# Glossário

| Termo | Definição |
| --- | --- |
| **Andon** | Painel de sinalização visual do estado da produção, de origem no Sistema Toyota de Produção. Neste sistema, a tela Kanban com WIP por estação, finalizados e refugos. |
| **Apontamento** | Registro da passagem de um item por uma estação, com resultado aprovado ou reprovado. Operação central do sistema. |
| **BDD** | *Behavior-Driven Development* — especificação de comportamento em cenários "Dado / Quando / Então", usada aqui para os critérios de aceite. |
| **Bloqueio** | Estado em que o item não aceita nenhum apontamento, decorrente de reprovação. Terminal nesta versão. |
| **Estação / Posto** | Etapa física e lógica do roteiro de produção (ex.: `EST_02 — Montagem de Componentes`). |
| **Evento de passagem** | Registro imutável de um apontamento; constitui a trilha de auditoria do item. |
| **FIFO** | *First In, First Out* — disciplina de atendimento pela qual o item que espera há mais tempo é o próximo a ser processado (efeito da RN-015). |
| **Finalizado** | Status do item que foi aprovado na última estação do roteiro. |
| **Genealogia** | Vínculo rastreável entre um produto e os insumos (lotes ou séries) nele consumidos. |
| **Insumo** | Componente consumido na montagem, identificado por tipo e por número de série ou lote. |
| **Lote** | Agrupamento de produção informado na criação da OP; também usado para identificar lotes de insumo. |
| **MES** | *Manufacturing Execution System* — sistema de execução da manufatura, situado entre o ERP e o piso de fábrica. |
| **MVP** | *Minimum Viable Product* — a versão 1.0 especificada por este documento. |
| **NFR** | *Non-Functional Requirement* — requisito não funcional (desempenho, segurança, disponibilidade). |
| **OP — Ordem de Produção** | Neste sistema, representa **um item unitário**, identificado por número de série. Não há quantidade. |
| **Operador** | Pessoa que executa o trabalho no posto e registra o resultado. |
| **Poka-Yoke** | Dispositivo à prova de erro. Aqui, a validação que impede apontar a etapa N sem aprovação na etapa N−1 (RN-003). |
| **Polling** | Consulta periódica do cliente ao servidor, em substituição à notificação ativa. Intervalo de 2 s neste sistema. |
| **RF** | Requisito Funcional. |
| **RN** | Regra de Negócio. |
| **Recall** | Recolhimento de produtos já expedidos; é o caso de uso que justifica a genealogia. |
| **Refugo** | Item reprovado e retirado do fluxo normal de produção; neste sistema, fica bloqueado. |
| **Retrabalho** | Correção de um item não conforme para reinserção na linha. **Não implementado** (DEC-002). |
| **Roteiro** | Sequência ordenada de estações que um item deve percorrer. Linear nesta versão. |
| **Tempo de ciclo** | Intervalo, em segundos, entre a passagem anterior do item e a atual. |
| **Tenant** | Cliente/empresa que utiliza a plataforma de forma isolada. |
| **Trilha de auditoria** | Conjunto imutável de eventos de passagem de um item. |
| **WIP** | *Work in Process* — itens em processamento na linha, ainda não finalizados nem refugados. |

---

*Documento gerado com base nos templates da Jornada de Aprendizagem DevOps (`Template_RFS_Completo_Com_Exemplos.pdf`) e alinhado ao comportamento implementado em `server/`, `web/` e `server/test/tracking.test.ts` em 29/10/2026.*
