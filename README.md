# BusSaaS — Plataforma Multi-Tenant de Passagens Rodoviárias

Sistema SaaS (*Software as a Service*) full-stack para gestão de frotas, rotas, viagens e venda de passagens rodoviárias com vitrine pública, mapa de assentos interativo, cálculo automático de comissões e controle de acesso baseado em papéis (**RBAC**).

---

## Arquitetura e Diferenciais Técnicos

Este projeto foi desenvolvido com foco em regras de negócio reais de plataformas B2B2C:

* **Vitrine Aberta com Checkout Protegido:** Visitantes podem consultar viagens, preços e visualizar assentos livres sem autenticação prévia. O login ou cadastro completo é exigido no momento da compra.
* **Cadastro Completo com Validação:** Validação matemática de CPF (algoritmo oficial de dígitos verificadores), validação de e-mail, senha mínima de 8 caracteres e preenchimento automático de endereço via integração com a API pública **ViaCEP**.
* **Arquitetura Multi-Tenant (Isolamento de Dados):** Múltiplas viações operam na mesma infraestrutura e banco de dados. Um middleware dedicado (`verifyCompanyOwnership`) valida a posse da empresa a partir do payload do token JWT, prevenindo falhas de **IDOR** (*Insecure Direct Object Reference*).
* **Autenticação Stateless & RBAC:** Controle de acesso granular via **JSON Web Tokens (JWT)** dividido em três níveis (`CLIENT`, `COMPANY_OWNER` e `MASTER`).
* **Integridade na Reserva de Assentos:** Restrição composta no banco de dados (`@@unique([tripId, seatNumber])` no Prisma) que impede a venda duplicada do mesmo assento mesmo em requisições simultâneas.
* **Split Financeiro Automatizado:** Cálculo dinâmico de faturamento bruto, taxa de comissão da plataforma (configurável por viação) e lucro líquido do operador.

---

## Perfis de Acesso (Roles)

| Perfil | Papel (`Role`) | Funcionalidades Principais |
| :--- | :--- | :--- |
| **Passageiro** | `CLIENT` | Consulta viagens disponíveis, visualiza assentos livres/ocupados em tempo real, realiza compras e recebe código QR de embarque. |
| **Dono de Viação** | `COMPANY_OWNER` | Acompanha métricas financeiras (bruto, taxa SaaS, líquido), cadastra ônibus na frota, cria rotas e publica novas viagens. |
| **Administrador SaaS** | `MASTER` | Visão global do ecossistema (GMV total e receita de comissões), gestão de status das viações (`ACTIVE` / `BLOCKED`) e taxas. |

---

## Stack Tecnológica

**Backend**
* **Node.js** + **TypeScript**
* **Express** (API REST + Middlewares customizados)
* **Prisma ORM** (Modelagem relacional, migrations e seed)
* **PostgreSQL** (Banco de dados relacional)
* **JWT (`jsonwebtoken`)** & **Bcrypt (`bcryptjs`)** (Autenticação e hash de senhas)

**Frontend**
* **React** + **TypeScript** (Vite)
* **CSS3 Modular** (Estilos isolados por página/componente em tema escuro)
* **Integração ViaCEP** (Consulta automática de endereço por CEP)

---

## Estrutura do Projeto

```text
bus-saas-platform/
├── backend/
│   ├── prisma/
│   │   ├── migrations/          # Histórico de versionamento do banco de dados
│   │   ├── schema.prisma        # Modelagem das tabelas e relacionamentos
│   │   └── seed.ts              # População inicial com perfis e dados de teste
│   └── src/
│       ├── middlewares/
│       │   └── auth.ts          # Autenticação JWT, RBAC e isolamento Multi-Tenant
│       ├── utils/
│       │   └── validators.ts    # Validação de CPF (Módulo 11) e e-mail no servidor
│       └── server.ts            # Rotas da API e regras de negócio
├── frontend/
│   └── src/
│       ├── pages/
│       │   ├── Client/          # Vitrine de viagens e mapa de assentos
│       │   ├── Company/         # Dashboard da viação e cadastros operacionais
│       │   ├── Login/           # Tela de autenticação
│       │   ├── Master/          # Painel global SaaS e gestão de tenants
│       │   └── Register/        # Cadastro de passageiros com validação de CPF e CEP
│       ├── services/
│       │   └── api.ts           # Configuração da URL base da API
│       ├── types/
│       │   └── index.ts         # Interfaces TypeScript compartilhadas
│       ├── utils/
│       │   └── validators.ts    # Máscaras (CPF, telefone, CEP) e validações
│       ├── App.tsx              # Orquestrador de navegação e sessão
│       └── App.css              # Estilos globais compartilhados
└── README.md
```

---

## Como Rodar o Projeto Localmente

### Pré-requisitos
* **Node.js** (v18 ou superior)
* **PostgreSQL** rodando localmente

### 1. Configurar e iniciar o Backend

```bash
# Entre na pasta do backend
cd backend

# Instale as dependências
npm install

# Crie um arquivo .env na raiz de /backend com as variáveis abaixo:
# DATABASE_URL="postgresql://USUARIO:SENHA@localhost:5432/bus_platform?schema=public"
# JWT_SECRET="sua_chave_secreta_jwt"

# Execute as migrations para criar as tabelas no PostgreSQL
npx prisma migrate dev

# Popule o banco com os usuários, empresa e viagem inicial
npx tsx prisma/seed.ts

# Inicie o servidor em modo de desenvolvimento
npx tsx watch src/server.ts
```
A API estará disponível em `http://localhost:3333`.

### 2. Iniciar o Frontend

Em um novo terminal, a partir da raiz do projeto:

```bash
# Entre na pasta do frontend
cd frontend

# Instale as dependências
npm install

# Inicie o servidor de desenvolvimento Vite
npm run dev
```
Acesse `http://localhost:5173` no navegador.

---

## Credenciais de Teste (Seed)

Ao executar o comando `npx tsx prisma/seed.ts`, o banco de dados é populado automaticamente com os seguintes usuários para testar todos os níveis de acesso da plataforma:

| Perfil | Papel (`Role`) | E-mail | Senha |
| :--- | :--- | :--- | :--- |
| **Passageiro** | `CLIENT` | `cliente@email.com` | `123456` |
| **Dono da Empresa (Viação Serra)** | `COMPANY_OWNER` | `empresa@viacaoserra.com` | `123456` |
| **Programador Master** | `MASTER` | `master@busplatform.com` | `123456` |

*Observação: Novos passageiros também podem criar suas próprias contas diretamente pela tela de cadastro da aplicação.*

---

## Principais Endpoints da API

| Método | Rota | Acesso | Descrição |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Público | Autentica o usuário e retorna o token JWT. |
| `POST` | `/api/auth/register` | Público | Cadastra novo passageiro (`CLIENT`) com validação de CPF e endereço. |
| `GET` | `/api/trips` | Público | Lista viagens disponíveis e assentos ocupados. |
| `POST` | `/api/tickets` | `CLIENT` | Compra passagem e gera código de embarque. |
| `GET` | `/api/company/:companyId/dashboard` | `COMPANY_OWNER` | Retorna métricas financeiras, frota, rotas e viagens. |
| `POST` | `/api/company/:companyId/buses` | `COMPANY_OWNER` | Cadastra novo veículo na frota da empresa. |
| `POST` | `/api/company/:companyId/routes` | `COMPANY_OWNER` | Cadastra nova rota intermunicipal/interestadual. |
| `POST` | `/api/company/:companyId/trips` | `COMPANY_OWNER` | Publica uma viagem vinculando rota e ônibus. |
| `GET` | `/api/master/overview` | `MASTER` | Retorna GMV global, comissões e lista de viações. |
| `PATCH` | `/api/master/companies/:id` | `MASTER` | Ativa, bloqueia ou altera a taxa de comissão de uma empresa. |