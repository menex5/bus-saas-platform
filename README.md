# BusSaaS — Plataforma Multi-Tenant de Passagens Rodoviárias

Sistema full-stack SaaS para gestão e venda de passagens de ônibus intermunicipais e interestaduais, com isolamento de dados por empresa (Multi-Tenant), controle de acesso baseado em papéis (RBAC) e auditoria financeira.

## Tecnologias Utilizadas

### Backend
- **Node.js & TypeScript**
- **Express** (API RESTful)
- **PostgreSQL & Prisma ORM** (Modelagem relacional, migrations e transações atômicas)
- **JWT (JSON Web Token) & Bcryptjs** (Autenticação stateless e hash de senhas)

### Frontend
- **React & TypeScript (Vite)**
- **CSS Modular** (Estilização isolada por componente e página)
- **Integração com APIs Públicas:** IBGE (estados e municípios) e ViaCEP (preenchimento automático de endereço)

---

## Arquitetura e Perfis de Acesso (RBAC)

A plataforma atende três perfis distintos com rotas e permissões isoladas:

1. **Passageiro (`CLIENT`) & Visitante:**
   - Vitrine pública com filtro sob demanda por origem, destino (IBGE) e data.
   - Cadastro com validação matemática de CPF (Módulo 11) e consulta automática de CEP.
   - Mapa interativo de poltronas com bloqueio automático de compras após o horário de partida.
   - Menu de configurações com edição de perfil, histórico de viagens (*Minhas Viagens*), Política de Privacidade, Central de Ajuda e Termos de Uso.

2. **Dono de Viação (`COMPANY_OWNER`):**
   - Isolamento Multi-Tenant garantido pelo middleware `verifyCompanyOwnership` (proteção contra IDOR).
   - Gestão completa de frota (ônibus), rotas e agendamento de viagens.
   - Cálculo automático de faturamento bruto, taxa da plataforma e lucro líquido.
   - Auditoria histórica: viagens encerradas permanecem visíveis em modo **somente leitura**.

3. **Programador Master (`MASTER`):**
   - Visão global de GMV (Volume Bruto de Mercadorias) e receita total de comissões.
   - Onboarding transacional (`prisma.$transaction`) de novas viações e seus respectivos responsáveis com validação de CNPJ (Módulo 11).
   - Edição dinâmica da taxa de comissão e bloqueio/ativação de empresas parceiras.

---

## Como Rodar o Projeto Localmente

### Pré-requisitos
- Node.js (v18 ou superior)
- PostgreSQL rodando localmente

### 1. Clonar o repositório
```bash
git clone [https://github.com/SEU-USUARIO/bus-saas-platform.git](https://github.com/SEU-USUARIO/bus-saas-platform.git)
cd bus-saas-platform


2. Configurar e iniciar o Backend
Bash

cd backend
npm install
cp .env.example .env
# Edite o arquivo .env com a URL do seu PostgreSQL e um JWT_SECRET
npx prisma migrate dev
npx tsx prisma/seed.ts
npx tsx watch src/server.ts

3. Configurar e iniciar o Frontend

Em um novo terminal:
Bash

cd frontend
npm install
npm run dev


Credenciais de Teste (Seed)
Programador Mastermaster@busplatform.com   senha: 123456
Dono de Empresa empresa@viacaoserra.com     senha: 123456
Cliente     cliente@email.com     senha:   123456

*(Lembre-se de trocar `SEU-USUARIO` na URL do `git clone` pelo seu nome de usuário real do GitHub).*

---

## Passo 3: Inicializar o Git e Validar a Segurança Localmente

Abra um terminal na pasta raiz do projeto (**`C:\Users\diego\Desktop\bus-saas-platform`**) e execute os comandos na sequência:

1. **Verifique se o Git está instalado e configure sua identidade** (caso nunca tenha usado Git neste computador):
```powershell
git --version
git config --global user.name "Seu Nome"
git config --global user.email "seu-email-do-github@exemplo.com"

