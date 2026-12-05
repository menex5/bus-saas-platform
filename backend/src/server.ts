import express, { type Request, type Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import {
  authenticate,
  authorizeRole,
  verifyCompanyOwnership,
  type AuthRequest,
} from './middlewares/auth';
import { isValidCPF, isValidCNPJ, isValidEmail } from './utils/validators';

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'chave_secreta_portfolio_onibus_2026';

app.use(cors());
app.use(express.json());

// ==================== ROTAS PÚBLICAS ====================

// 1. Login Unificado: gera o Token JWT assinado com id, role e companyId
app.post('/api/auth/login', async (req: Request, res: Response) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { email: email?.toLowerCase().trim() },
    include: { company: true },
  });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'E-mail ou senha inválidos' });
  }

  const token = jwt.sign(
    { userId: user.id, role: user.role, companyId: user.companyId },
    JWT_SECRET,
    { expiresIn: '1d' }
  );

  return res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      company: user.company,
    },
  });
});

// 1.1 Cadastro público completo de novos passageiros (Role CLIENT)
app.post('/api/auth/register', async (req: Request, res: Response) => {
  const {
    name,
    cpf,
    phone,
    email,
    password,
    zipCode,
    street,
    number,
    neighborhood,
    city,
    state,
  } = req.body;

  if (
    !name ||
    !cpf ||
    !phone ||
    !email ||
    !password ||
    !zipCode ||
    !street ||
    !number ||
    !neighborhood ||
    !city ||
    !state
  ) {
    return res.status(400).json({ error: 'Preencha todos os campos obrigatórios.' });
  }

  if (!isValidCPF(cpf)) {
    return res.status(400).json({ error: 'CPF inválido. Verifique os números digitados.' });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Formato de e-mail inválido.' });
  }

  if (password.length < 8) {
    return res.status(400).json({ error: 'A senha deve ter no mínimo 8 caracteres.' });
  }

  const cleanCPF = cpf.replace(/\D/g, '');
  const cleanEmail = email.toLowerCase().trim();

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [{ email: cleanEmail }, { cpf: cleanCPF }],
    },
  });

  if (existingUser) {
    if (existingUser.email === cleanEmail) {
      return res.status(400).json({ error: 'Este e-mail já está cadastrado.' });
    }
    return res.status(400).json({ error: 'Este CPF já possui uma conta cadastrada.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      cpf: cleanCPF,
      phone: phone.replace(/\D/g, ''),
      email: cleanEmail,
      passwordHash,
      role: 'CLIENT',
      zipCode: zipCode.replace(/\D/g, ''),
      street: street.trim(),
      number: number.trim(),
      neighborhood: neighborhood.trim(),
      city: city.trim(),
      state: state.toUpperCase().trim(),
    },
  });

  const token = jwt.sign(
    { userId: user.id, role: user.role, companyId: null },
    JWT_SECRET,
    { expiresIn: '1d' }
  );

  return res.status(201).json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});

// 2. Vitrine de viagens: exibe apenas viagens futuras para compra
app.get('/api/trips', async (_req: Request, res: Response) => {
  const now = new Date();

  const trips = await prisma.trip.findMany({
    where: {
      departureTime: {
        gt: now,
      },
    },
    include: {
      route: { include: { company: true } },
      bus: true,
      tickets: { select: { seatNumber: true } },
    },
    orderBy: { departureTime: 'asc' },
  });

  return res.json(trips);
});

// ==================== ROTAS DO CLIENTE ====================

// 3. Comprar passagem: bloqueia se o assento estiver ocupado ou se a viagem já partiu
app.post(
  '/api/tickets',
  authenticate,
  authorizeRole('CLIENT'),
  async (req: AuthRequest, res: Response) => {
    const { tripId, seatNumber } = req.body;
    const userId = req.user!.userId;

    try {
      const trip = await prisma.trip.findUnique({ where: { id: tripId } });

      if (!trip) {
        return res.status(404).json({ error: 'Viagem não encontrada.' });
      }

      if (new Date(trip.departureTime) <= new Date()) {
        return res.status(400).json({
          error: 'O prazo de compra encerrou. Esta viagem já partiu.',
        });
      }

      const ticket = await prisma.ticket.create({
        data: {
          tripId,
          userId,
          seatNumber: Number(seatNumber),
          qrCode: `BUS-${tripId.slice(0, 6).toUpperCase()}-S${seatNumber}-${Date.now()}`,
        },
        include: {
          trip: { include: { route: true, bus: true } },
        },
      });

      return res.status(201).json(ticket);
    } catch {
      return res.status(400).json({ error: 'Assento já ocupado ou dados inválidos.' });
    }
  }
);

// 3.1 Listar todas as passagens compradas pelo passageiro autenticado
app.get(
  '/api/tickets/my',
  authenticate,
  authorizeRole('CLIENT'),
  async (req: AuthRequest, res: Response) => {
    const userId = req.user!.userId;

    const tickets = await prisma.ticket.findMany({
      where: { userId },
      include: {
        trip: {
          include: {
            route: {
              include: { company: true },
            },
            bus: true,
          },
        },
      },
      orderBy: {
        trip: { departureTime: 'desc' },
      },
    });

    return res.json(tickets);
  }
);

// 3.2 Buscar dados cadastrais completos do usuário logado
app.get(
  '/api/users/me',
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const userId = req.user!.userId;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        cpf: true,
        phone: true,
        zipCode: true,
        street: true,
        number: true,
        neighborhood: true,
        city: true,
        state: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado.' });
    }

    return res.json(user);
  }
);

// 3.3 Atualizar telefone e endereço do passageiro logado
app.put(
  '/api/users/me',
  authenticate,
  authorizeRole('CLIENT'),
  async (req: AuthRequest, res: Response) => {
    const userId = req.user!.userId;
    const { name, phone, zipCode, street, number, neighborhood, city, state } = req.body;

    if (!name || !phone || !zipCode || !street || !number || !neighborhood || !city || !state) {
      return res.status(400).json({ error: 'Preencha todos os campos obrigatórios.' });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        name: name.trim(),
        phone: phone.replace(/\D/g, ''),
        zipCode: zipCode.replace(/\D/g, ''),
        street: street.trim(),
        number: number.trim(),
        neighborhood: neighborhood.trim(),
        city: city.trim(),
        state: state.toUpperCase().trim(),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        cpf: true,
        phone: true,
        zipCode: true,
        street: true,
        number: true,
        neighborhood: true,
        city: true,
        state: true,
      },
    });

    return res.json(updated);
  }
);

// ==================== ROTAS DO DONO DA EMPRESA ====================

// 4. Dashboard financeiro e operacional (inclui viagens passadas para histórico e auditoria)
app.get(
  '/api/company/:companyId/dashboard',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response) => {
    const { companyId } = req.params;

    const company = await prisma.company.findUnique({
      where: { id: companyId },
      include: {
        buses: true,
        routes: {
          include: {
            trips: {
              include: { tickets: true, bus: true },
              orderBy: { departureTime: 'asc' },
            },
          },
        },
      },
    });

    if (!company) {
      return res.status(404).json({ error: 'Empresa não encontrada' });
    }

    let grossRevenue = 0;
    let totalTicketsSold = 0;

    company.routes.forEach((route) => {
      route.trips.forEach((trip) => {
        const count = trip.tickets.length;
        totalTicketsSold += count;
        grossRevenue += count * trip.price;
      });
    });

    const platformFee = grossRevenue * company.commissionRate;
    const netRevenue = grossRevenue - platformFee;

    return res.json({
      company,
      metrics: {
        totalBuses: company.buses.length,
        totalRoutes: company.routes.length,
        totalTicketsSold,
        grossRevenue,
        platformFee,
        netRevenue,
      },
    });
  }
);

// 4.1 Cadastrar novo ônibus na frota
app.post(
  '/api/company/:companyId/buses',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response) => {
    const { companyId } = req.params;
    const { plate, model, seatType, totalSeats } = req.body;

    if (!plate || !model || !seatType || !totalSeats) {
      return res.status(400).json({ error: 'Preencha todos os campos do ônibus.' });
    }

    try {
      const bus = await prisma.bus.create({
        data: {
          plate: plate.toUpperCase().trim(),
          model: model.trim(),
          seatType,
          totalSeats: Number(totalSeats),
          companyId,
        },
      });
      return res.status(201).json(bus);
    } catch {
      return res.status(400).json({ error: 'Placa já cadastrada ou dados inválidos.' });
    }
  }
);

// 4.2 Cadastrar nova rota
app.post(
  '/api/company/:companyId/routes',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response) => {
    const { companyId } = req.params;
    const { origin, destination, distanceKm } = req.body;

    if (!origin || !destination || !distanceKm) {
      return res.status(400).json({ error: 'Preencha origem, destino e distância.' });
    }

    try {
      const route = await prisma.route.create({
        data: {
          origin: origin.trim(),
          destination: destination.trim(),
          distanceKm: Number(distanceKm),
          companyId,
        },
      });
      return res.status(201).json(route);
    } catch {
      return res.status(400).json({ error: 'Erro ao cadastrar rota.' });
    }
  }
);

// 4.3 Agendar nova viagem (apenas com data/hora futura)
app.post(
  '/api/company/:companyId/trips',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response) => {
    const { companyId } = req.params;
    const { routeId, busId, departureTime, arrivalTime, price } = req.body;

    if (!routeId || !busId || !departureTime || !arrivalTime || !price) {
      return res.status(400).json({ error: 'Preencha todos os campos da viagem.' });
    }

    const departure = new Date(departureTime);
    const arrival = new Date(arrivalTime);

    if (departure <= new Date()) {
      return res.status(400).json({
        error: 'A data e hora de saída devem ser no futuro.',
      });
    }

    if (arrival <= departure) {
      return res.status(400).json({
        error: 'A previsão de chegada deve ser posterior ao horário de saída.',
      });
    }

    try {
      const route = await prisma.route.findFirst({ where: { id: routeId, companyId } });
      const bus = await prisma.bus.findFirst({ where: { id: busId, companyId } });

      if (!route || !bus) {
        return res.status(403).json({ error: 'Rota ou ônibus não pertence a esta empresa.' });
      }

      const trip = await prisma.trip.create({
        data: {
          routeId,
          busId,
          departureTime: departure,
          arrivalTime: arrival,
          price: Number(price),
        },
      });

      return res.status(201).json(trip);
    } catch {
      return res.status(400).json({ error: 'Erro ao agendar viagem. Confira datas e valores.' });
    }
  }
);

// 4.4 Excluir viagem agendada (bloqueada se já partiu ou se possui passagens vendidas)
app.delete(
  '/api/company/:companyId/trips/:tripId',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response) => {
    const { companyId, tripId } = req.params;

    try {
      const trip = await prisma.trip.findUnique({
        where: { id: tripId },
        include: { route: true, tickets: true },
      });

      if (!trip || trip.route.companyId !== companyId) {
        return res.status(404).json({ error: 'Viagem não encontrada nesta empresa.' });
      }

      if (new Date(trip.departureTime) <= new Date()) {
        return res.status(400).json({
          error: 'Viagens já realizadas ficam bloqueadas para auditoria e não podem ser excluídas.',
        });
      }

      if (trip.tickets.length > 0) {
        return res.status(400).json({
          error: `Não é possível excluir: esta viagem já possui ${trip.tickets.length} passagem(ns) vendida(s).`,
        });
      }

      await prisma.trip.delete({ where: { id: tripId } });
      return res.json({ message: 'Viagem excluída com sucesso.' });
    } catch {
      return res.status(400).json({ error: 'Erro ao excluir viagem.' });
    }
  }
);

// 4.5 Excluir ônibus da frota (somente se não estiver vinculado a viagens)
app.delete(
  '/api/company/:companyId/buses/:busId',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response) => {
    const { companyId, busId } = req.params;

    try {
      const bus = await prisma.bus.findFirst({
        where: { id: busId, companyId },
        include: { trips: true },
      });

      if (!bus) {
        return res.status(404).json({ error: 'Ônibus não encontrado nesta empresa.' });
      }

      if (bus.trips.length > 0) {
        return res.status(400).json({
          error: 'Não é possível excluir este ônibus pois existem viagens vinculadas a ele.',
        });
      }

      await prisma.bus.delete({ where: { id: busId } });
      return res.json({ message: 'Ônibus removido da frota.' });
    } catch {
      return res.status(400).json({ error: 'Erro ao excluir ônibus.' });
    }
  }
);

// 4.6 Excluir rota (somente se não possuir viagens vinculadas)
app.delete(
  '/api/company/:companyId/routes/:routeId',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response) => {
    const { companyId, routeId } = req.params;

    try {
      const route = await prisma.route.findFirst({
        where: { id: routeId, companyId },
        include: { trips: true },
      });

      if (!route) {
        return res.status(404).json({ error: 'Rota não encontrada nesta empresa.' });
      }

      if (route.trips.length > 0) {
        return res.status(400).json({
          error: 'Não é possível excluir esta rota pois existem viagens vinculadas a ela.',
        });
      }

      await prisma.route.delete({ where: { id: routeId } });
      return res.json({ message: 'Rota excluída com sucesso.' });
    } catch {
      return res.status(400).json({ error: 'Erro ao excluir rota.' });
    }
  }
);

// ==================== ROTAS DO PROGRAMADOR MASTER ====================

// 5. Visão global SaaS: apenas perfil MASTER (inclui histórico total para auditoria)
app.get(
  '/api/master/overview',
  authenticate,
  authorizeRole('MASTER'),
  async (_req: AuthRequest, res: Response) => {
    const companies = await prisma.company.findMany({
      include: {
        buses: true,
        routes: {
          include: {
            trips: { include: { tickets: true } },
          },
        },
      },
    });

    let totalGmv = 0;
    let totalPlatformRevenue = 0;

    const companySummaries = companies.map((comp) => {
      let compGross = 0;
      comp.routes.forEach((r) =>
        r.trips.forEach((t) => {
          compGross += t.tickets.length * t.price;
        })
      );
      const fee = compGross * comp.commissionRate;
      totalGmv += compGross;
      totalPlatformRevenue += fee;

      return {
        id: comp.id,
        name: comp.name,
        cnpj: comp.cnpj,
        status: comp.status,
        commissionRate: comp.commissionRate,
        busesCount: comp.buses.length,
        grossRevenue: compGross,
        platformCommission: fee,
      };
    });

    return res.json({
      totalCompanies: companies.length,
      totalGmv,
      totalPlatformRevenue,
      companies: companySummaries,
    });
  }
);

// 5.1 Cadastrar nova viação + usuário Dono da Empresa (Transação Atômica)
app.post(
  '/api/master/companies',
  authenticate,
  authorizeRole('MASTER'),
  async (req: AuthRequest, res: Response) => {
    const {
      companyName,
      cnpj,
      commissionPercent,
      ownerName,
      ownerEmail,
      ownerPassword,
    } = req.body;

    if (!companyName || !cnpj || commissionPercent === undefined || !ownerName || !ownerEmail || !ownerPassword) {
      return res.status(400).json({ error: 'Preencha todos os campos da empresa e do responsável.' });
    }

    if (!isValidCNPJ(cnpj)) {
      return res.status(400).json({ error: 'CNPJ inválido. Verifique os 14 dígitos.' });
    }

    if (!isValidEmail(ownerEmail)) {
      return res.status(400).json({ error: 'E-mail do responsável inválido.' });
    }

    if (ownerPassword.length < 8) {
      return res.status(400).json({ error: 'A senha inicial deve ter no mínimo 8 caracteres.' });
    }

    const percent = Number(commissionPercent);
    if (isNaN(percent) || percent < 0 || percent > 100) {
      return res.status(400).json({ error: 'A comissão deve estar entre 0% e 100%.' });
    }

    const cleanDigits = cnpj.replace(/\D/g, '');
    const formattedCnpj = cleanDigits.replace(
      /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
      '$1.$2.$3/$4-$5'
    );
    const cleanEmail = ownerEmail.toLowerCase().trim();

    const existingCompany = await prisma.company.findUnique({
      where: { cnpj: formattedCnpj },
    });
    if (existingCompany) {
      return res.status(400).json({ error: 'Já existe uma viação cadastrada com este CNPJ.' });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });
    if (existingUser) {
      return res.status(400).json({ error: 'Este e-mail já está em uso por outro usuário.' });
    }

    const passwordHash = await bcrypt.hash(ownerPassword, 10);

    const result = await prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: {
          name: companyName.trim(),
          cnpj: formattedCnpj,
          commissionRate: percent / 100,
          status: 'ACTIVE',
        },
      });

      const owner = await tx.user.create({
        data: {
          name: ownerName.trim(),
          email: cleanEmail,
          passwordHash,
          role: 'COMPANY_OWNER',
          companyId: company.id,
        },
        select: { id: true, name: true, email: true, role: true },
      });

      return { company, owner };
    });

    return res.status(201).json(result);
  }
);

// 6. Alterar status ou comissão da empresa: apenas perfil MASTER
app.patch(
  '/api/master/companies/:id',
  authenticate,
  authorizeRole('MASTER'),
  async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { status, commissionRate } = req.body;

    if (commissionRate !== undefined) {
      const rate = Number(commissionRate);
      if (isNaN(rate) || rate < 0 || rate > 1) {
        return res.status(400).json({ error: 'Taxa de comissão inválida (deve ser entre 0% e 100%).' });
      }
    }

    const updated = await prisma.company.update({
      where: { id },
      data: {
        ...(status && { status }),
        ...(commissionRate !== undefined && { commissionRate: Number(commissionRate) }),
      },
    });

    return res.json(updated);
  }
);

const PORT = 3333;
app.listen(PORT, () => {
  console.log(`API protegida rodando em http://localhost:${PORT}`);
});