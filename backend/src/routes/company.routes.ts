import { Router, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import {
  authenticate,
  authorizeRole,
  verifyCompanyOwnership,
  type AuthRequest,
} from '../middlewares/auth.js';
import { isValidEmail } from '../utils/validators.js';

const router = Router();

// GET /api/company/trips/:tripId/manifest — Manifesto completo de passageiros da viagem
router.get(
  '/trips/:tripId/manifest',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  async (req: AuthRequest, res: Response) => {
    const { tripId } = req.params;
    const companyId = req.user?.companyId;

    if (!companyId) {
      return res.status(403).json({ error: 'Usuário não vinculado a nenhuma viação.' });
    }

    try {
      const trip = await prisma.trip.findUnique({
        where: { id: tripId },
        include: {
          route: {
            include: {
              company: {
                select: { id: true, name: true, cnpj: true },
              },
            },
          },
          bus: true,
          tickets: {
            orderBy: { seatNumber: 'asc' },
            include: {
              user: {
                select: {
                  name: true,
                  email: true,
                  cpf: true,
                  phone: true,
                },
              },
            },
          },
        },
      });

      if (!trip) {
        return res.status(404).json({ error: 'Viagem não encontrada.' });
      }

      // Isolamento Multi-Tenant: bloqueia acesso a viagens de outra viação
      if (trip.route.companyId !== companyId) {
        return res.status(403).json({
          error: 'Você não tem permissão para acessar o manifesto de outra viação.',
        });
      }

      const passengers = trip.tickets.map((ticket) => ({
        ticketId: ticket.id,
        seatNumber: ticket.seatNumber,
        passengerName: ticket.passengerName || ticket.user.name,
        passengerCpf: ticket.passengerCpf || ticket.user.cpf || '',
        buyerName: ticket.user.name,
        buyerEmail: ticket.user.email,
        buyerPhone: ticket.user.phone || '',
        qrCode: ticket.qrCode,
        checkedInAt: ticket.checkedInAt,
        purchasedAt: ticket.createdAt,
      }));

      const totalSeats = trip.bus.totalSeats;
      const soldCount = passengers.length;
      const checkedInCount = passengers.filter((p) => Boolean(p.checkedInAt)).length;
      const pendingCount = soldCount - checkedInCount;
      const occupancyRate =
        totalSeats > 0 ? Number(((soldCount / totalSeats) * 100).toFixed(1)) : 0;

      return res.json({
        trip: {
          id: trip.id,
          origin: trip.route.origin,
          destination: trip.route.destination,
          departureTime: trip.departureTime,
          arrivalTime: trip.arrivalTime,
          price: trip.price,
          companyName: trip.route.company.name,
          companyCnpj: trip.route.company.cnpj,
          busModel: trip.bus.model,
          busPlate: trip.bus.plate,
          seatType: trip.bus.seatType,
          totalSeats,
        },
        summary: {
          totalSeats,
          soldCount,
          checkedInCount,
          pendingCount,
          occupancyRate,
        },
        passengers,
      });
    } catch {
      return res.status(500).json({ error: 'Erro ao carregar o manifesto de passageiros.' });
    }
  }
);

// GET /api/company/:companyId/dashboard
router.get(
  '/:companyId/dashboard',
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

// POST /api/company/:companyId/buses
router.post(
  '/:companyId/buses',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response) => {
    const { companyId } = req.params;
    if (!companyId) {
      return res.status(400).json({ error: 'Empresa não informada.' });
    }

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

// POST /api/company/:companyId/routes
router.post(
  '/:companyId/routes',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response) => {
    const { companyId } = req.params;
    if (!companyId) {
      return res.status(400).json({ error: 'Empresa não informada.' });
    }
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

// POST /api/company/:companyId/trips
router.post(
  '/:companyId/trips',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response) => {
    const { companyId } = req.params;
    const { routeId, busId, departureTime, arrivalTime, price } = req.body;

    if (!routeId || !busId || !departureTime || !arrivalTime || !price) {
      return res.status(400).json({ error: 'Preencha todos os campos da viagem.' });
    }

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company || company.status !== 'ACTIVE') {
      return res.status(403).json({
        error: 'Sua empresa está bloqueada na plataforma. Não é possível publicar novas viagens.',
      });
    }

    const departure = new Date(departureTime);
    const arrival = new Date(arrivalTime);

    if (departure <= new Date()) {
      return res.status(400).json({ error: 'A data e hora de saída devem ser no futuro.' });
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

// DELETE /api/company/:companyId/trips/:tripId
router.delete(
  '/:companyId/trips/:tripId',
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

// DELETE /api/company/:companyId/buses/:busId
router.delete(
  '/:companyId/buses/:busId',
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

// DELETE /api/company/:companyId/routes/:routeId
router.delete(
  '/:companyId/routes/:routeId',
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

// GET /api/company/:companyId/operators
router.get(
  '/:companyId/operators',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response) => {
    const { companyId } = req.params;

    const operators = await prisma.user.findMany({
      where: { companyId, role: 'CHECKIN_AGENT' },
      select: { id: true, name: true, email: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });

    return res.json(operators);
  }
);

// POST /api/company/:companyId/operators
router.post(
  '/:companyId/operators',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response) => {
    const { companyId } = req.params;
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Preencha nome, e-mail e senha do operador.' });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Formato de e-mail inválido.' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'A senha do operador deve ter no mínimo 8 caracteres.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return res.status(400).json({ error: 'Este e-mail já está cadastrado na plataforma.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const operator = await prisma.user.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        passwordHash,
        role: 'CHECKIN_AGENT',
        companyId,
      },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });

    return res.status(201).json(operator);
  }
);

// DELETE /api/company/:companyId/operators/:operatorId
router.delete(
  '/:companyId/operators/:operatorId',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response) => {
    const { companyId, operatorId } = req.params;

    const operator = await prisma.user.findFirst({
      where: { id: operatorId, companyId, role: 'CHECKIN_AGENT' },
    });

    if (!operator) {
      return res.status(404).json({ error: 'Operador não encontrado nesta empresa.' });
    }

    await prisma.user.delete({ where: { id: operatorId } });
    return res.json({ message: 'Acesso do operador removido com sucesso.' });
  }
);

export default router;