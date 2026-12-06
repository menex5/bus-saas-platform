export const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'BusSaaS API — Plataforma Rodoviária Multi-Tenant',
    version: '1.0.0',
    description:
      'API RESTful multi-tenant para gestão de viações, frota, rotas, venda de passagens com mapa de assentos, manifesto de embarque e validação via QR Code.',
  },
  servers: [
    {
      url: 'http://localhost:3333',
      description: 'Servidor Local de Desenvolvimento',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Insira o token JWT obtido em /api/auth/login',
      },
    },
  },
  tags: [
    { name: 'Auth', description: 'Autenticação e perfil do usuário' },
    { name: 'Vitrine Pública', description: 'Consulta pública de viagens disponíveis' },
    { name: 'Passageiro', description: 'Compra e cancelamento de bilhetes nominais' },
    { name: 'Viação (Multi-Tenant)', description: 'Operação isolada por empresa (COMPANY_OWNER)' },
    { name: 'Check-in', description: 'Validação de embarque por QR Code (CHECKIN_AGENT)' },
    { name: 'Master Admin', description: 'Governança global da plataforma (MASTER)' },
  ],
  paths: {
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Autenticar usuário e gerar token JWT',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'carlos@serracatarinense.com' },
                  password: { type: 'string', example: '12345678' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Login realizado com sucesso (retorna token e dados do usuário)' },
          401: { description: 'Credenciais inválidas' },
        },
      },
    },
    '/api/trips': {
      get: {
        tags: ['Vitrine Pública'],
        summary: 'Listar viagens futuras de viações ativas (ACTIVE)',
        responses: {
          200: { description: 'Lista de viagens com assentos ocupados e dados da frota' },
        },
      },
    },
    '/api/tickets': {
      post: {
        tags: ['Passageiro'],
        summary: 'Comprar até 4 poltronas nominais em transação atômica',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['tripId', 'passengers'],
                properties: {
                  tripId: { type: 'string', format: 'uuid' },
                  passengers: {
                    type: 'array',
                    maxItems: 4,
                    items: {
                      type: 'object',
                      required: ['seatNumber', 'passengerName', 'passengerCpf'],
                      properties: {
                        seatNumber: { type: 'integer', example: 12 },
                        passengerName: { type: 'string', example: 'Maria Oliveira Silva' },
                        passengerCpf: { type: 'string', example: '123.456.789-00' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Passagens emitidas com códigos QR únicos' },
          400: { description: 'Poltrona já ocupada, CPF inválido ou viagem expirada' },
          401: { description: 'Token ausente ou inválido' },
        },
      },
    },
    '/api/tickets/{ticketId}/cancel': {
      delete: {
        tags: ['Passageiro'],
        summary: 'Cancelar passagem (permitido até 3 horas antes da partida)',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'ticketId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: { description: 'Passagem cancelada e assento liberado' },
          400: { description: 'Prazo inferior a 3 horas ou embarque já realizado' },
        },
      },
    },
    '/api/company/{companyId}/dashboard': {
      get: {
        tags: ['Viação (Multi-Tenant)'],
        summary: 'Obter métricas financeiras, frota, rotas e viagens da viação',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'companyId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: { description: 'Dados completos da viação' },
          403: { description: 'Acesso negado (pertence a outra viação ou perfil inválido)' },
        },
      },
    },
    '/api/company/{companyId}/buses': {
      post: {
        tags: ['Viação (Multi-Tenant)'],
        summary: 'Cadastrar novo ônibus na frota (validado via Zod)',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'companyId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['plate', 'model', 'seatType', 'totalSeats'],
                properties: {
                  plate: { type: 'string', example: 'ABC-1D23' },
                  model: { type: 'string', example: 'Marcopolo Paradiso G8' },
                  seatType: {
                    type: 'string',
                    enum: ['Convencional', 'Executivo', 'Semi-Leito', 'Leito Cama'],
                  },
                  totalSeats: { type: 'integer', example: 42 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Ônibus cadastrado com sucesso' },
          400: { description: 'Erro de validação Zod' },
          409: { description: 'Placa já cadastrada' },
        },
      },
    },
    '/api/company/trips/{tripId}/manifest': {
      get: {
        tags: ['Viação (Multi-Tenant)'],
        summary: 'Obter manifesto de passageiros e ocupação de uma viagem',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'tripId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: { description: 'Lista ordenada de passageiros e resumo de embarque' },
          403: { description: 'Viagem pertence a outra viação' },
        },
      },
    },
    '/api/checkin/validate': {
      post: {
        tags: ['Check-in'],
        summary: 'Validar embarque de passageiro via código QR',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['qrCode'],
                properties: {
                  qrCode: { type: 'string', example: 'BUS-9F8A7B6C' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Embarque confirmado com sucesso' },
          400: { description: 'Bilhete já utilizado ou inválido' },
          403: { description: 'Bilhete pertence a outra viação' },
        },
      },
    },
    '/api/master/companies': {
      get: {
        tags: ['Master Admin'],
        summary: 'Listar todas as viações cadastradas e métricas globais',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Lista de viações com status e comissões' },
          403: { description: 'Exclusivo para perfil MASTER' },
        },
      },
    },
  },
};