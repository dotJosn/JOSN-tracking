/**
 * Especificação OpenAPI 3.0.3 da API de Rastreamento de Linha.
 * Servida em /docs (Swagger UI) e /docs/openapi.json (documento cru).
 */

const TENANT_EXEMPLO = "tenant_alfa";

const erro = (descricao: string, exemplo: string) => ({
  description: descricao,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Erro" },
      example: { erro: exemplo },
    },
  },
});

export const openapiDocument = {
  openapi: "3.0.3",
  info: {
    title: "API de Rastreamento de Linha de Produção",
    version: "1.0.0",
    contact: { name: "Equipe de Rastreamento" },
    license: { name: "Uso interno" },
  },
  servers: [
    { url: "http://localhost:3001", description: "Ambiente local de desenvolvimento" },
    { url: "/", description: "Mesma origem (atrás de proxy reverso)" },
  ],
  tags: [
    { name: "Control Plane", description: "Administração de tenants (não exige header de tenant)" },
    { name: "Cadastros", description: "Usuários e roteiro de estações do tenant" },
    { name: "Ordens de Produção", description: "Criação e consulta das peças rastreadas" },
    { name: "Apontamentos", description: "Registro de passagem das peças pelas estações" },
    { name: "Monitoramento", description: "Painel Andon e filas por estação" },
    { name: "Rastreabilidade", description: "Histórico completo e genealogia de uma peça" },
    { name: "Simulador", description: "Geração de carga sintética na linha" },
  ],
  security: [{ TenantHeader: [] }],
  paths: {
    "/api/tenants": {
      get: {
        tags: ["Control Plane"],
        summary: "Lista os tenants cadastrados",
        description: "Rota de *control plane*: não exige o header `x-tenant-id`.",
        operationId: "listTenants",
        security: [],
        responses: {
          200: {
            description: "Lista de tenants",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/Tenant" } },
              },
            },
          },
        },
      },
    },

    "/api/usuarios": {
      get: {
        tags: ["Cadastros"],
        summary: "Lista os usuários do tenant",
        operationId: "listUsuarios",
        responses: {
          200: {
            description: "Operadores e gestores do tenant",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/Usuario" } },
              },
            },
          },
          400: { $ref: "#/components/responses/TenantAusente" },
          403: { $ref: "#/components/responses/TenantInativo" },
          404: { $ref: "#/components/responses/TenantNaoEncontrado" },
        },
      },
    },

    "/api/estacoes": {
      get: {
        tags: ["Cadastros"],
        summary: "Lista o roteiro de estações",
        description: "Retorna as estações na ordem do roteiro (`ordem_sequencial`).",
        operationId: "listEstacoes",
        responses: {
          200: {
            description: "Roteiro de estações",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/Estacao" } },
              },
            },
          },
          400: { $ref: "#/components/responses/TenantAusente" },
          403: { $ref: "#/components/responses/TenantInativo" },
          404: { $ref: "#/components/responses/TenantNaoEncontrado" },
        },
      },
    },

    "/api/estacoes/{id}/fila": {
      get: {
        tags: ["Monitoramento"],
        summary: "Fila de peças aguardando em uma estação",
        description:
          "Peças cuja `estacao_atual_id` é a estação informada, não bloqueadas e não finalizadas, " +
          "ordenadas da mais antiga para a mais recente (FIFO por `ultima_atualizacao`).",
        operationId: "filaEstacao",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Identificador da estação",
            schema: { type: "string" },
            example: "EST_02",
          },
        ],
        responses: {
          200: {
            description: "Peças na fila (array vazio se não houver WIP na estação)",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/OrdemProducao" } },
              },
            },
          },
          400: { $ref: "#/components/responses/TenantAusente" },
          403: { $ref: "#/components/responses/TenantInativo" },
          404: { $ref: "#/components/responses/TenantNaoEncontrado" },
        },
      },
    },

    "/api/ordens": {
      get: {
        tags: ["Ordens de Produção"],
        summary: "Lista todas as ordens de produção do tenant",
        operationId: "listOrdens",
        responses: {
          200: {
            description: "Ordens de produção",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/OrdemProducao" } },
              },
            },
          },
          400: { $ref: "#/components/responses/TenantAusente" },
          403: { $ref: "#/components/responses/TenantInativo" },
          404: { $ref: "#/components/responses/TenantNaoEncontrado" },
        },
      },
      post: {
        tags: ["Ordens de Produção"],
        summary: "Cria uma ordem de produção",
        description:
          "A peça nasce com `status_atual: AGUARDANDO` posicionada na primeira estação do roteiro.",
        operationId: "criarOrdem",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/NovaOrdemInput" },
              example: {
                numero_serie: "SN-2026-0001",
                modelo: "PLACA_CONTROLADORA_V2",
                lote: "LOTE-2026-11",
              },
            },
          },
        },
        responses: {
          201: {
            description: "Ordem criada",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/OrdemProducao" } },
            },
          },
          400: erro("Campos obrigatórios ausentes ou header de tenant ausente", "Informe número de série, modelo e lote."),
          403: { $ref: "#/components/responses/TenantInativo" },
          404: { $ref: "#/components/responses/TenantNaoEncontrado" },
          409: erro("Número de série já cadastrado neste tenant", "Número de série já cadastrado: SN-2026-0001"),
          422: erro("Tenant sem roteiro de estações configurado", "Tenant sem roteiro de estações configurado."),
        },
      },
    },

    "/api/apontamentos": {
      post: {
        tags: ["Apontamentos"],
        summary: "Registra a passagem de uma peça por uma estação",
        description: [
          "Grava um evento *append-only*, atualiza a ordem de produção e, quando houver insumos,",
          "registra a genealogia.",
          "",
          "Em caso de `APROVADO`, a peça avança para `proxima_estacao_padrao`; se não houver próxima,",
          "a ordem é marcada como `FINALIZADO`. Em caso de `REPROVADO`, a peça vira `REFUGO`,",
          "fica `bloqueado: true` e não aceita novos apontamentos.",
        ].join("\n"),
        operationId: "criarApontamento",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ApontamentoInput" },
              examples: {
                aprovado: {
                  summary: "Aprovação simples",
                  value: {
                    numero_serie: "SN-2026-0001",
                    estacao_id: "EST_01",
                    operador_id: "OP_VIRTUAL_01",
                    resultado: "APROVADO",
                    parametros: { torque_nm: "12.5" },
                  },
                },
                aprovadoComInsumos: {
                  summary: "Aprovação em estação que exige insumos (genealogia)",
                  value: {
                    numero_serie: "SN-2026-0001",
                    estacao_id: "EST_02",
                    operador_id: "OP_VIRTUAL_02",
                    resultado: "APROVADO",
                    insumos: [
                      { componente_tipo: "CHIP_PROCESSADOR", numero_serie_ou_lote_filho: "LOTE-4821" },
                      { componente_tipo: "MODULO_MEMORIA", numero_serie_ou_lote_filho: "SN-MEM-77301" },
                    ],
                  },
                },
                reprovado: {
                  summary: "Reprovação (motivo obrigatório)",
                  value: {
                    numero_serie: "SN-2026-0001",
                    estacao_id: "EST_03",
                    operador_id: "OP_VIRTUAL_03",
                    resultado: "REPROVADO",
                    motivo: "Falha no teste elétrico",
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: "Apontamento registrado",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApontamentoResultado" } },
            },
          },
          400: erro(
            "Validação: resultado inválido, operador ausente, motivo ausente na reprovação, " +
              "insumo ausente em estação que o exige, ou header de tenant ausente",
            "Informe o motivo da reprovação.",
          ),
          403: { $ref: "#/components/responses/TenantInativo" },
          404: erro("Número de série ou estação não encontrados", "Número de série não encontrado: SN-2026-0001"),
          409: erro(
            "Peça bloqueada (refugo), já finalizada, ou já aprovada nesta estação",
            "Item SN-2026-0001 já aprovado em EST_01.",
          ),
          422: erro("Etapa obrigatória anterior pendente (Poka-Yoke de sequência)", "Etapa obrigatória pendente: EST_01"),
        },
      },
    },

    "/api/andon": {
      get: {
        tags: ["Monitoramento"],
        summary: "Painel Andon da linha",
        description:
          "Visão consolidada: WIP por estação, total em processo e os 20 itens mais recentes " +
          "finalizados e refugados. O frontend consome esta rota em *polling* de 2 s.",
        operationId: "andon",
        responses: {
          200: {
            description: "Snapshot do painel",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/AndonResposta" } },
            },
          },
          400: { $ref: "#/components/responses/TenantAusente" },
          403: { $ref: "#/components/responses/TenantInativo" },
          404: { $ref: "#/components/responses/TenantNaoEncontrado" },
        },
      },
    },

    "/api/rastreabilidade/{numeroSerie}": {
      get: {
        tags: ["Rastreabilidade"],
        summary: "Histórico completo de uma peça",
        description:
          "Retorna a ordem de produção, a linha do tempo de eventos (com nomes de estação e operador " +
          "resolvidos) e os registros de genealogia dos insumos consumidos.",
        operationId: "rastreabilidade",
        parameters: [
          {
            name: "numeroSerie",
            in: "path",
            required: true,
            description: "Número de série da peça",
            schema: { type: "string" },
            example: "SN-2026-0001",
          },
        ],
        responses: {
          200: {
            description: "Dossiê de rastreabilidade",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/RastreabilidadeResposta" } },
            },
          },
          400: { $ref: "#/components/responses/TenantAusente" },
          403: { $ref: "#/components/responses/TenantInativo" },
          404: erro("Número de série não encontrado no tenant", "Número de série não encontrado: SN-2026-0001"),
        },
      },
    },

    "/api/simulador/status": {
      get: {
        tags: ["Simulador"],
        summary: "Indica se há simulação em execução para o tenant",
        operationId: "simuladorStatus",
        responses: {
          200: {
            description: "Status do simulador",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["rodando"],
                  properties: { rodando: { type: "boolean", example: false } },
                },
              },
            },
          },
          400: { $ref: "#/components/responses/TenantAusente" },
          403: { $ref: "#/components/responses/TenantInativo" },
          404: { $ref: "#/components/responses/TenantNaoEncontrado" },
        },
      },
    },

    "/api/simulador/lote": {
      post: {
        tags: ["Simulador"],
        summary: "Dispara um lote simulado na linha",
        description:
          "Cria N peças e as avança em background pelo próprio motor de regras " +
          "(~10% de refugo; parte das peças para no meio do roteiro para manter o Andon vivo). " +
          "Responde `202` imediatamente, antes do término do avanço.",
        operationId: "simuladorLote",
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  quantidade: {
                    type: "integer",
                    minimum: 1,
                    default: 20,
                    description: "Quantidade de peças a criar (padrão 20 se ausente ou inválida).",
                  },
                },
              },
              example: { quantidade: 20 },
            },
          },
        },
        responses: {
          202: {
            description: "Lote aceito e em execução",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["lote", "pecas"],
                  properties: {
                    lote: { type: "string", example: "LOTE-SIM-M3K9F2A" },
                    pecas: { type: "integer", example: 20 },
                  },
                },
              },
            },
          },
          400: { $ref: "#/components/responses/TenantAusente" },
          403: { $ref: "#/components/responses/TenantInativo" },
          404: { $ref: "#/components/responses/TenantNaoEncontrado" },
          409: erro("Já existe simulação em execução para este tenant", "Simulação já em execução para este tenant."),
        },
      },
    },
  },

  components: {
    securitySchemes: {
      TenantHeader: {
        type: "apiKey",
        in: "header",
        name: "x-tenant-id",
        description:
          "Identificador do tenant (ex.: `tenant_alfa`). Alternativamente pode ser enviado " +
          "como query string `?tenant=tenant_alfa`. Obrigatório em todas as rotas operacionais.",
      },
    },
    responses: {
      TenantAusente: erro("Header `x-tenant-id` não informado", "Header x-tenant-id obrigatório."),
      TenantNaoEncontrado: erro("Tenant inexistente", `Tenant não encontrado: ${TENANT_EXEMPLO}`),
      TenantInativo: erro("Tenant suspenso", `Tenant ${TENANT_EXEMPLO} não está ativo.`),
    },
    schemas: {
      Erro: {
        type: "object",
        required: ["erro"],
        properties: {
          erro: { type: "string", description: "Mensagem legível da falha." },
        },
      },

      Tenant: {
        type: "object",
        required: ["_id", "razao_social", "slug", "plano", "status", "criado_em"],
        properties: {
          _id: { type: "string", example: "tenant_alfa" },
          razao_social: { type: "string", example: "Indústria Metalúrgica Alfa S/A" },
          slug: { type: "string", example: "alfa" },
          plano: { type: "string", enum: ["STARTER", "PRO", "ENTERPRISE"], example: "ENTERPRISE" },
          status: { type: "string", enum: ["ATIVO", "SUSPENSO"], example: "ATIVO" },
          criado_em: { type: "string", format: "date-time", example: "2026-10-15T18:00:00Z" },
        },
      },

      Usuario: {
        type: "object",
        required: ["_id", "tenant_id", "nome", "papel"],
        properties: {
          _id: { type: "string", example: "OP_VIRTUAL_01" },
          tenant_id: { type: "string", example: "tenant_alfa" },
          nome: { type: "string", example: "Ana Souza" },
          papel: { type: "string", enum: ["OPERADOR", "GESTOR"], example: "OPERADOR" },
        },
      },

      Estacao: {
        type: "object",
        required: ["_id", "nome", "ordem_sequencial", "obrigatorio", "proxima_estacao_padrao"],
        properties: {
          _id: { type: "string", example: "EST_02" },
          nome: { type: "string", example: "Montagem de Componentes" },
          ordem_sequencial: { type: "integer", example: 2 },
          obrigatorio: {
            type: "boolean",
            description: "Se true, a etapa seguinte exige aprovação nesta estação.",
            example: true,
          },
          proxima_estacao_padrao: {
            type: "string",
            nullable: true,
            description: "Próxima estação do roteiro; `null` encerra o roteiro (peça finalizada).",
            example: "EST_03",
          },
          registra_insumos: {
            type: "boolean",
            description: "Se true, a aprovação exige o registro de ao menos um insumo (genealogia).",
            example: true,
          },
        },
      },

      StatusOrdem: {
        type: "string",
        enum: ["AGUARDANDO", "EM_PRODUCAO", "FINALIZADO", "REFUGO"],
        description:
          "`AGUARDANDO`: criada, sem apontamento. `EM_PRODUCAO`: em trânsito no roteiro. " +
          "`FINALIZADO`: concluiu a última estação. `REFUGO`: reprovada e bloqueada.",
      },

      OrdemProducao: {
        type: "object",
        description: "Peça rastreada unitariamente.",
        required: [
          "_id", "tenant_id", "numero_serie", "modelo", "lote", "status_atual",
          "estacao_atual_id", "estacao_atual_nome", "ultima_atualizacao", "bloqueado", "motivo_bloqueio",
        ],
        properties: {
          _id: { type: "string", example: "op_3f8a12c4" },
          tenant_id: { type: "string", example: "tenant_alfa" },
          numero_serie: { type: "string", description: "Único por tenant.", example: "SN-2026-0001" },
          modelo: { type: "string", example: "PLACA_CONTROLADORA_V2" },
          lote: { type: "string", example: "LOTE-2026-11" },
          status_atual: { $ref: "#/components/schemas/StatusOrdem" },
          estacao_atual_id: { type: "string", nullable: true, example: "EST_02" },
          estacao_atual_nome: { type: "string", nullable: true, example: "Montagem de Componentes" },
          ultima_atualizacao: { type: "string", format: "date-time", example: "2026-11-12T13:40:55.120Z" },
          bloqueado: {
            type: "boolean",
            description: "Peça bloqueada não aceita novos apontamentos.",
            example: false,
          },
          motivo_bloqueio: {
            type: "string",
            nullable: true,
            description: "Estação e motivo que causaram o bloqueio.",
            example: null,
          },
        },
      },

      EventoPassagem: {
        type: "object",
        description: "Registro append-only de um apontamento.",
        required: [
          "_id", "tenant_id", "numero_serie", "estacao_id", "operador_id",
          "resultado", "tempo_ciclo_segundos", "parametros", "timestamp",
        ],
        properties: {
          _id: { type: "string", example: "evt_7b2c90de" },
          tenant_id: { type: "string", example: "tenant_alfa" },
          numero_serie: { type: "string", example: "SN-2026-0001" },
          estacao_id: { type: "string", example: "EST_02" },
          operador_id: { type: "string", example: "OP_VIRTUAL_02" },
          resultado: { type: "string", enum: ["APROVADO", "REPROVADO"], example: "APROVADO" },
          tempo_ciclo_segundos: {
            type: "integer",
            description: "Tempo desde o evento anterior (ou desde a criação da ordem).",
            example: 47,
          },
          parametros: {
            type: "object",
            additionalProperties: { type: "string" },
            description: "Parâmetros de processo. Em reprovações recebe também a chave `motivo`.",
            example: { torque_nm: "12.5" },
          },
          timestamp: { type: "string", format: "date-time", example: "2026-11-12T13:40:55.120Z" },
        },
      },

      TimelineEvento: {
        allOf: [
          { $ref: "#/components/schemas/EventoPassagem" },
          {
            type: "object",
            required: ["estacao_nome", "operador_nome"],
            properties: {
              estacao_nome: { type: "string", example: "Montagem de Componentes" },
              operador_nome: { type: "string", example: "Bruno Lima" },
            },
          },
        ],
      },

      Genealogia: {
        type: "object",
        description: "Vínculo entre a peça (pai) e um insumo consumido (filho).",
        required: [
          "_id", "tenant_id", "numero_serie_pai", "componente_tipo",
          "numero_serie_ou_lote_filho", "estacao_id", "registrado_em",
        ],
        properties: {
          _id: { type: "string", example: "gen_19ab4d02" },
          tenant_id: { type: "string", example: "tenant_alfa" },
          numero_serie_pai: { type: "string", example: "SN-2026-0001" },
          componente_tipo: { type: "string", example: "CHIP_PROCESSADOR" },
          numero_serie_ou_lote_filho: { type: "string", example: "LOTE-4821" },
          estacao_id: { type: "string", example: "EST_02" },
          registrado_em: { type: "string", format: "date-time", example: "2026-11-12T13:40:55.120Z" },
        },
      },

      NovaOrdemInput: {
        type: "object",
        required: ["numero_serie", "modelo", "lote"],
        properties: {
          numero_serie: {
            type: "string",
            minLength: 1,
            description: "Identificador único da peça no tenant.",
            example: "SN-2026-0001",
          },
          modelo: { type: "string", minLength: 1, example: "PLACA_CONTROLADORA_V2" },
          lote: { type: "string", minLength: 1, example: "LOTE-2026-11" },
        },
      },

      InsumoInput: {
        type: "object",
        required: ["componente_tipo", "numero_serie_ou_lote_filho"],
        properties: {
          componente_tipo: { type: "string", example: "CHIP_PROCESSADOR" },
          numero_serie_ou_lote_filho: { type: "string", example: "LOTE-4821" },
        },
      },

      ApontamentoInput: {
        type: "object",
        required: ["numero_serie", "estacao_id", "operador_id", "resultado"],
        properties: {
          numero_serie: { type: "string", example: "SN-2026-0001" },
          estacao_id: { type: "string", example: "EST_02" },
          operador_id: { type: "string", example: "OP_VIRTUAL_02" },
          resultado: { type: "string", enum: ["APROVADO", "REPROVADO"], example: "APROVADO" },
          motivo: {
            type: "string",
            description: "Obrigatório quando `resultado` é `REPROVADO`.",
            example: "Falha no teste elétrico",
          },
          parametros: {
            type: "object",
            additionalProperties: { type: "string" },
            description: "Parâmetros de processo coletados na estação.",
            example: { torque_nm: "12.5" },
          },
          insumos: {
            type: "array",
            items: { $ref: "#/components/schemas/InsumoInput" },
            description:
              "Insumos consumidos. Obrigatório (ao menos um) na aprovação de estações com " +
              "`registra_insumos: true`. Itens com campos vazios são descartados.",
          },
          tempo_ciclo_segundos: {
            type: "integer",
            minimum: 0,
            description:
              "Sobrepõe o tempo de ciclo calculado automaticamente. Usado pelo simulador.",
            example: 47,
          },
        },
      },

      ApontamentoResultado: {
        type: "object",
        required: ["evento", "ordem", "genealogia"],
        properties: {
          evento: { $ref: "#/components/schemas/EventoPassagem" },
          ordem: {
            allOf: [{ $ref: "#/components/schemas/OrdemProducao" }],
            description: "Ordem já com o estado resultante do apontamento.",
          },
          genealogia: {
            type: "array",
            items: { $ref: "#/components/schemas/Genealogia" },
            description: "Registros de genealogia criados neste apontamento (vazio se não houver insumos).",
          },
        },
      },

      AndonColuna: {
        type: "object",
        required: ["estacao", "wip", "itens"],
        properties: {
          estacao: { $ref: "#/components/schemas/Estacao" },
          wip: { type: "integer", description: "Quantidade de peças na estação.", example: 3 },
          itens: { type: "array", items: { $ref: "#/components/schemas/OrdemProducao" } },
        },
      },

      AndonResumo: {
        type: "object",
        required: ["total", "itens"],
        properties: {
          total: { type: "integer", example: 42 },
          itens: {
            type: "array",
            items: { $ref: "#/components/schemas/OrdemProducao" },
            description: "Até 20 itens, do mais recente para o mais antigo.",
          },
        },
      },

      AndonResposta: {
        type: "object",
        required: ["colunas", "finalizados", "refugos", "wip_total", "atualizado_em"],
        properties: {
          colunas: {
            type: "array",
            items: { $ref: "#/components/schemas/AndonColuna" },
            description: "Uma coluna por estação, na ordem do roteiro.",
          },
          finalizados: { $ref: "#/components/schemas/AndonResumo" },
          refugos: { $ref: "#/components/schemas/AndonResumo" },
          wip_total: { type: "integer", example: 11 },
          atualizado_em: { type: "string", format: "date-time", example: "2026-11-12T13:40:55.120Z" },
        },
      },

      RastreabilidadeResposta: {
        type: "object",
        required: ["ordem", "timeline", "genealogia"],
        properties: {
          ordem: { $ref: "#/components/schemas/OrdemProducao" },
          timeline: {
            type: "array",
            items: { $ref: "#/components/schemas/TimelineEvento" },
            description: "Eventos em ordem cronológica de registro.",
          },
          genealogia: { type: "array", items: { $ref: "#/components/schemas/Genealogia" } },
        },
      },
    },
  },
};
