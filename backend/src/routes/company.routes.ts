import { Router, type Response, type NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import {
  authenticate,
  authorizeRole,
  verifyCompanyOwnership,
  type AuthRequest,
} from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';
import { AppError } from '../errors/AppError.js';
import {
  createBusSchema,
  createRouteSchema,
  createTripSchema,
  createOperatorSchema,
} from '../schemas/company.schemas.js';

const router = Router();

// GET /api/company/trips/:tripId/manifest
router.get(
  '/trips/:tripId/manifest',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { tripId } = req.params;
      const companyId = req.user?.companyId;

      if (!companyId) {
        throw new AppError('Usuário não vinculado a nenhuma viação.', 403);
      }

      const trip = await prisma.trip.findUnique({
        where: { id: tripId },
        include: {
          route: {
            include: {
              company: { select: { id: true, name: true, cnpj: true } },
            },
          },
          bus: true,
          tickets: {
            orderBy: { seatNumber: 'asc' },
            include: {
              user: { select: { name: true, email: true, cpf: true, phone: true } },
            },
          },
        },
      });

      if (!trip) {
        throw new AppError('Viagem não encontrada.', 404);
      }

      if (trip.route.companyId !== companyId) {
        throw new AppError('Você não tem permissão para acessar o manifesto de outra viação.', 403);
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
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/company/:companyId/dashboard
router.get(
  '/:companyId/dashboard',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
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
        throw new AppError('Empresa não encontrada.', 404);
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
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/company/:companyId/buses
router.post(
  '/:companyId/buses',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  validateBody(createBusSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { companyId } = req.params;
      if (!companyId) throw new AppError('Empresa não informada.', 400);

      const { plate, model, seatType, totalSeats } = req.body;

      const bus = await prisma.bus.create({
        data: {
          plate,
          model,
          seatType,
          totalSeats,
          companyId,
        },
      });

      return res.status(201).json(bus);
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/company/:companyId/routes
router.post(
  '/:companyId/routes',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  validateBody(createRouteSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { companyId } = req.params;
      if (!companyId) throw new AppError('Empresa não informada.', 400);

      const { origin, destination, distanceKm } = req.body;

      const route = await prisma.route.create({
        data: {
          origin,
          destination,
          distanceKm,
          companyId,
        },
      });

      return res.status(201).json(route);
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/company/:companyId/trips
router.post(
  '/:companyId/trips',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  validateBody(createTripSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { companyId } = req.params;
      const { routeId, busId, departureTime, arrivalTime, price } = req.body;

      const company = await prisma.company.findUnique({ where: { id: companyId } });
      if (!company || company.status !== 'ACTIVE') {
        throw new AppError(
          'Sua empresa está bloqueada na plataforma. Não é possível publicar novas viagens.',
          403
        );
      }

      const departure = new Date(departureTime);
      const arrival = new Date(arrivalTime);

      if (Number.isNaN(departure.getTime()) || Number.isNaN(arrival.getTime())) {
        throw new AppError('Datas de saída ou chegada inválidas.', 400);
      }

      if (departure <= new Date()) {
        throw new AppError('A data e hora de saída devem ser no futuro.', 400);
      }

      if (arrival <= departure) {
        throw new AppError('A previsão de chegada deve ser posterior ao horário de saída.', 400);
      }

      const route = await prisma.route.findFirst({ where: { id: routeId, companyId } });
      const bus = await prisma.bus.findFirst({ where: { id: busId, companyId } });

      if (!route || !bus) {
        throw new AppError('Rota ou ônibus não pertence a esta empresa.', 403);
      }

      const trip = await prisma.trip.create({
        data: {
          routeId,
          busId,
          departureTime: departure,
          arrivalTime: arrival,
          price,
        },
      });

      return res.status(201).json(trip);
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/company/:companyId/trips/:tripId
router.delete(
  '/:companyId/trips/:tripId',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { companyId, tripId } = req.params;

      const trip = await prisma.trip.findUnique({
        where: { id: tripId },
        include: { route: true, tickets: true },
      });

      if (!trip || trip.route.companyId !== companyId) {
        throw new AppError('Viagem não encontrada nesta empresa.', 404);
      }

      if (new Date(trip.departureTime) <= new Date()) {
        throw new AppError(
          'Viagens já realizadas ficam bloqueadas para auditoria e não podem ser excluídas.',
          400
        );
      }

      if (trip.tickets.length > 0) {
        throw new AppError(
          `Não é possível excluir: esta viagem já possui ${trip.tickets.length} passagem(ns) vendida(s).`,
          400
        );
      }

      await prisma.trip.delete({ where: { id: tripId } });
      return res.json({ message: 'Viagem excluída com sucesso.' });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/company/:companyId/buses/:busId
router.delete(
  '/:companyId/buses/:busId',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { companyId, busId } = req.params;

      const bus = await prisma.bus.findFirst({
        where: { id: busId, companyId },
        include: { trips: true },
      });

      if (!bus) {
        throw new AppError('Ônibus não encontrado nesta empresa.', 404);
      }

      if (bus.trips.length > 0) {
        throw new AppError(
          'Não é possível excluir este ônibus pois existem viagens vinculadas a ele.',
          400
        );
      }

      await prisma.bus.delete({ where: { id: busId } });
      return res.json({ message: 'Ônibus removido da frota.' });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/company/:companyId/routes/:routeId
router.delete(
  '/:companyId/routes/:routeId',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { companyId, routeId } = req.params;

      const route = await prisma.route.findFirst({
        where: { id: routeId, companyId },
        include: { trips: true },
      });

      if (!route) {
        throw new AppError('Rota não encontrada nesta empresa.', 404);
      }

      if (route.trips.length > 0) {
        throw new AppError(
          'Não é possível excluir esta rota pois existem viagens vinculadas a ela.',
          400
        );
      }

      await prisma.route.delete({ where: { id: routeId } });
      return res.json({ message: 'Rota excluída com sucesso.' });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/company/:companyId/operators
router.get(
  '/:companyId/operators',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { companyId } = req.params;

      const operators = await prisma.user.findMany({
        where: { companyId, role: 'CHECKIN_AGENT' },
        select: { id: true, name: true, email: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      });

      return res.json(operators);
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/company/:companyId/operators
router.post(
  '/:companyId/operators',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  validateBody(createOperatorSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { companyId } = req.params;
      const { name, email, password } = req.body;

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        throw new AppError('Este e-mail já está cadastrado na plataforma.', 409);
      }

      const passwordHash = await bcrypt.hash(password, 10);

      const operator = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: 'CHECKIN_AGENT',
          companyId,
        },
        select: { id: true, name: true, email: true, role: true, createdAt: true },
      });

      return res.status(201).json(operator);
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/company/:companyId/operators/:operatorId
router.delete(
  '/:companyId/operators/:operatorId',
  authenticate,
  authorizeRole('COMPANY_OWNER'),
  verifyCompanyOwnership,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { companyId, operatorId } = req.params;

      const operator = await prisma.user.findFirst({
        where: { id: operatorId, companyId, role: 'CHECKIN_AGENT' },
      });

      if (!operator) {
        throw new AppError('Operador não encontrado nesta empresa.', 404);
      }

      await prisma.user.delete({ where: { id: operatorId } });
      return res.json({ message: 'Acesso do operador removido com sucesso.' });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;