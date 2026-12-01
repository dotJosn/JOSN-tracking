Markdown# Especificação Técnica do Projeto: Sistema SaaS de Rastreamento de Linha de Produção (100% Digital)

Este documento é o guia definitivo de arquitetura, dados e implementação para o desenvolvimento do protótipo (PoC/MVP).

---

## 1. Visão Geral e Diretrizes do Projeto

O sistema é uma plataforma **SaaS Multi-tenant** para controle de execução e rastreabilidade fabril (**MES / WIP / Genealogia**).

### Premissas Fundamentais:
1. **100% Digital e Virtual:** Não há periféricos físicos (leitores de código de barras, RFID, sensores de esteira). Todas as entradas de dados ocorrem via telas web (formulários/botões) ou por meio de um script simulador de linha em lote.
2. **Persistência em Arquivos JSON com Padrão NoSQL:** O protótipo armazena seus dados em disco usando arquivos `.json`. Toda a modelagem é orientada a documentos NoSQL (espelhando a futura transição para MongoDB / DynamoDB). O desacoplamento é garantido via **Repository Pattern**.
3. **SaaS Multi-tenant Nativo:** Cada cliente/empresa (tenant) opera de forma isolada, tanto nos dados quanto nas regras de visualização.

---

## 2. Diagrama Conceitual da Arquitetura

+-------------------------------------------------------------------------------+|                      CAMADA DE CONTROLE (CONTROL PLANE)                       ||   - Gestão de Tenants (Empresas)                - Catálogo Global de Usuários |+-------------------------------------------------------------------------------+│▼+-------------------------------------------------------------------------------+|                     API GATEWAY / RESOLUÇÃO DE TENANT                         ||   - Resolução via URL ou Header (x-tenant-id)                               |+-------------------------------------------------------------------------------+│+-------------------------------+-------------------------------+▼                                                               ▼+------------------------------+                       +------------------------------+|     POSTO OPERADOR VIRTUAL   |                       |    ANDON / PAINEL GESTOR     || - Avanço manual de etapas    |                       | - Visão Kanban em tempo real || - Apontamento de falhas      |                       | - Consulta de Genealogia     |+------------------------------+                       +------------------------------+│▼+-------------------------------------------------------------------------------+|                        MOTOR DE RASTREAMENTO & REGRAS                         ||   - Validação de Roteiro (Poka-Yoke de Sequência)                             ||   - Atualização de Ordens de Produção (WIP)                                   ||   - Registro de Eventos Imutáveis (Event Sourcing)                            |+-------------------------------------------------------------------------------+│▼+-------------------------------------------------------------------------------+|                        CAMADA DE DADOS (REPOSITORY)                           ||   PROTÓTIPO: Arquivos JSON em /data/tenants/{tenant_id}/                    ||   PRODUÇÃO: NoSQL (MongoDB / DynamoDB com partição por tenant_id)           |+-------------------------------------------------------------------------------+
---

## 3. Estrutura de Diretórios de Dados (`/data`)

No protótipo, cada arquivo `.json` representa uma coleção NoSQL:

```text
projeto-tracking/
├── data/
│   ├── _system/                           # Coleções globais do SaaS
│   │   ├── tenants.json                   # Cadastro de empresas clientes
│   │   └── usuarios.json                  # Usuários e permissões
│   │
│   └── tenants/                           # Coleções operacionais isoladas por Tenant
│       ├── tenant_alfa/
│       │   ├── estacoes.json              # Roteiro das etapas de produção
│       │   ├── ordens_producao.json       # Estado atual consolidado de cada item
│       │   ├── eventos_passagem.json      # Trilha de auditoria imutável (Event Sourcing)
│       │   └── genealogia.json            # Vínculos entre produtos e insumos/lotes
│       │
│       └── tenant_beta/
│           ├── estacoes.json
│           ├── ordens_producao.json
│           ├── eventos_passagem.json
│           └── genealogia.json
4. Modelagem dos Documentos JSON (Schemas NoSQL)A. Cadastro de Clientes (data/_system/tenants.json)JSON[
  {
    "_id": "tenant_alfa",
    "razao_social": "Indústria Metalúrgica Alfa S/A",
    "slug": "alfa",
    "plano": "ENTERPRISE",
    "status": "ATIVO",
    "criado_em": "2026-10-15T18:00:00Z"
  }
]
B. Estações e Roteiro (data/tenants/{tenant_id}/estacoes.json)Define a ordem sequencial obrigatória da linha:JSON[
  {
    "_id": "EST_01",
    "nome": "Inspeção Inicial",
    "ordem_sequencial": 1,
    "obrigatorio": true,
    "proxima_estacao_padrao": "EST_02"
  },
  {
    "_id": "EST_02",
    "nome": "Montagem de Componentes",
    "ordem_sequencial": 2,
    "obrigatorio": true,
    "proxima_estacao_padrao": "EST_03"
  },
  {
    "_id": "EST_03",
    "nome": "Teste Funcional",
    "ordem_sequencial": 3,
    "obrigatorio": true,
    "proxima_estacao_padrao": "EST_04"
  },
  {
    "_id": "EST_04",
    "nome": "Embalagem & Despacho",
    "ordem_sequencial": 4,
    "obrigatorio": true,
    "proxima_estacao_padrao": null
  }
]
C. Estado Consolidado do Item / WIP (data/tenants/{tenant_id}/ordens_producao.json)JSON[
  {
    "_id": "op_2026_001",
    "tenant_id": "tenant_alfa",
    "numero_serie": "SN-BR-99812",
    "modelo": "PLACA_CONTROLADORA_V2",
    "lote": "LOTE-2026-10",
    "status_atual": "EM_PRODUCAO",
    "estacao_atual_id": "EST_02",
    "estacao_atual_nome": "Montagem de Componentes",
    "ultima_atualizacao": "2026-10-15T19:20:00Z",
    "bloqueado": false,
    "motivo_bloqueio": null
  }
]
D. Trilha Imutável de Eventos (data/tenants/{tenant_id}/eventos_passagem.json)JSON[
  {
    "_id": "evt_1001",
    "tenant_id": "tenant_alfa",
    "numero_serie": "SN-BR-99812",
    "estacao_id": "EST_01",
    "operador_id": "OP_VIRTUAL_01",
    "resultado": "APROVADO",
    "tempo_ciclo_segundos": 45,
    "parametros": {
      "inspecao_visual": "OK"
    },
    "timestamp": "2026-10-15T18:46:12Z"
  }
]
E. Genealogia de Insumos (data/tenants/{tenant_id}/genealogia.json)JSON[
  {
    "_id": "gen_2001",
    "tenant_id": "tenant_alfa",
    "numero_serie_pai": "SN-BR-99812",
    "componente_tipo": "CHIP_PROCESSADOR",
    "numero_serie_ou_lote_filho": "LOTE-CHIP-X100",
    "estacao_id": "EST_02",
    "registrado_em": "2026-10-15T19:15:00Z"
  }
]
5. Regras de Negócio do BackendValidação de Fluxo (Poka-Yoke):Antes de aceitar um apontamento na etapa com ordem_sequencial = N, o sistema deve validar se o item possui um registro de aprovação na etapa $N-1$ em eventos_passagem.json.Caso a etapa anterior não tenha sido cumprida, a API deve rejeitar o pedido com erro: "Etapa obrigatória pendente: EST_XX".Bloqueio por Refugo:Apontamentos com status REPROVADO marcam bloqueado = true no documento de ordens_producao.json.Nenhum novo apontamento pode ser feito para itens bloqueados.Desacoplamento via Repositório:As regras de negócio dependem de interfaces genéricas (ITrackingRepository).A classe JsonTrackingRepository lê e grava nos arquivos locais. No futuro, apenas uma classe MongoTrackingRepository será criada para ir a produção sem alterar as regras de validação.6. Telas a Desenvolver (Frontend Web)Seletor de Contexto (Header Global):Seletor de Tenant ativo (para testar o isolamento multi-tenant).Seletor de Posto de Trabalho ativo.Posto do Operador Virtual:Lista de itens disponíveis na fila do posto.Campo para digitação de número de série ou botão "Processar Próximo".Ações: "Aprovar" e "Reprovar / Refugo".Feedback visual instantâneo: Verde (Sucesso) ou Vermelho (Erro / Bloqueado).Andon Digital (Torre de Controle):Colunas organizadas por posto de trabalho.Contagem de peças em cada estação (Work in Process - WIP).Atualização em tempo real (via polling de 2 segundos ou WebSocket).Consulta de Rastreabilidade e Genealogia:Busca por número de série que renderiza a timeline completa (estações percorridas, timestamps, operadores e insumos vinculados).Simulador de Linha (Botão de Carga):Botão na interface para gerar e avançar 20 peças em lote automaticamente, simulando a linha de produção em funcionamento.