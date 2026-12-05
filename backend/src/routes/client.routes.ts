import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, authorizeRole, type AuthRequest } from '../middlewares/auth';

const router = Router();

// GET /api/trips — Vitrine pública (apenas viagens futuras de empresas ATIVAS)
router.get('/trips', async (_req: Request, res: Response) => {
  const now = new Date();

  const trips = await prisma.trip.findMany({
    where: {
      departureTime: { gt: now },
      route: {
        company: { status: 'ACTIVE' },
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

// POST /api/tickets — Comprar passagem
router.post(
  '/tickets',
  authenticate,
  authorizeRole('CLIENT'),
  async (req: AuthRequest, res: Response) => {
    const { tripId, seatNumber } = req.body;
    const userId = req.user!.userId;

    try {
      const trip = await prisma.trip.findUnique({
        where: { id: tripId },
        include: {
          route: { include: { company: true } },
        },
      });

      if (!trip) {
        return res.status(404).json({ error: 'Viagem não encontrada.' });
      }

      if (trip.route.company.status !== 'ACTIVE') {
        return res.status(403).json({
          error: 'As vendas desta viação estão temporariamente suspensas.',
        });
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

// GET /api/tickets/my — Histórico de passagens do passageiro
router.get(
  '/tickets/my',
  authenticate,
  authorizeRole('CLIENT'),
  async (req: AuthRequest, res: Response) => {
    const userId = req.user!.userId;

    const tickets = await prisma.ticket.findMany({
      where: { userId },
      include: {
        trip: {
          include: {
            route: { include: { company: true } },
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

// GET /api/users/me — Buscar perfil completo do usuário
router.get('/users/me', authenticate, async (req: AuthRequest, res: Response) => {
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
});

// PUT /api/users/me — Atualizar telefone e endereço
router.put(
  '/users/me',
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

export default router;