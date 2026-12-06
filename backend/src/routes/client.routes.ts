import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorizeRole, type AuthRequest } from '../middlewares/auth.js';
import { isValidCPF } from '../utils/validators.js';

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

// POST /api/tickets — Comprar múltiplos assentos com passageiro nominal (até 4 por pedido)
router.post(
  '/tickets',
  authenticate,
  authorizeRole('CLIENT'),
  async (req: AuthRequest, res: Response) => {
    const { tripId, passengers, seatNumber } = req.body;
    const userId = req.user!.userId;

    let purchasePassengers = passengers;

    if (!Array.isArray(purchasePassengers) || purchasePassengers.length === 0) {
      if (!seatNumber) {
        return res.status(400).json({
          error: 'Selecione ao menos uma poltrona e informe os dados do passageiro.',
        });
      }

      const account = await prisma.user.findUnique({
        where: { id: userId },
        select: { name: true, cpf: true },
      });

      if (!account) {
        return res.status(404).json({ error: 'Passageiro não encontrado.' });
      }

      purchasePassengers = [
        {
          seatNumber,
          passengerName: account.name,
          passengerCpf: account.cpf,
        },
      ];
    }

    if (!tripId) {
      return res.status(400).json({
        error: 'Selecione ao menos uma poltrona e informe os dados do passageiro.',
      });
    }

    if (purchasePassengers.length > 4) {
      return res.status(400).json({
        error: 'É permitido comprar no máximo 4 poltronas por pedido.',
      });
    }

    const seenSeats = new Set<number>();

    for (const item of purchasePassengers) {
      const seat = Number(item.seatNumber);
      if (!Number.isInteger(seat) || seat <= 0) {
        return res.status(400).json({ error: 'Número de poltrona inválido.' });
      }
      if (seenSeats.has(seat)) {
        return res.status(400).json({ error: `Poltrona ${seat} duplicada no pedido.` });
      }
      seenSeats.add(seat);

      if (!item.passengerName || item.passengerName.trim().length < 3) {
        return res.status(400).json({
          error: `Informe o nome completo do passageiro da poltrona ${String(seat).padStart(2, '0')}.`,
        });
      }

      if (!item.passengerCpf || !isValidCPF(item.passengerCpf)) {
        return res.status(400).json({
          error: `CPF inválido para o passageiro da poltrona ${String(seat).padStart(2, '0')}.`,
        });
      }
    }

    try {
      const trip = await prisma.trip.findUnique({
        where: { id: tripId },
        include: {
          route: { include: { company: true } },
          bus: true,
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

      const outOfBoundsSeat = passengers.find(
        (p: { seatNumber: number }) => Number(p.seatNumber) > trip.bus.totalSeats
      );
      if (outOfBoundsSeat) {
        return res.status(400).json({
          error: `A poltrona ${outOfBoundsSeat.seatNumber} não existe neste ônibus.`,
        });
      }

      // Gravação atômica: ou emite todas as poltronas do grupo, ou cancela tudo se alguma já estiver ocupada
      const createdTickets = await prisma.$transaction(async (tx) => {
        const results = [];

        for (const item of purchasePassengers) {
          const seat = Number(item.seatNumber);
          const cleanCpf = item.passengerCpf.replace(/\D/g, '');
          const uniqueSuffix = `${Date.now().toString(36).toUpperCase()}-${Math.random()
            .toString(36)
            .substring(2, 5)
            .toUpperCase()}`;

          const ticket = await tx.ticket.create({
            data: {
              tripId,
              userId,
              seatNumber: seat,
              passengerName: item.passengerName.trim(),
              passengerCpf: cleanCpf,
              qrCode: `BUS-${tripId.slice(0, 6).toUpperCase()}-S${String(seat).padStart(
                2,
                '0'
              )}-${uniqueSuffix}`,
            },
            include: {
              trip: { include: { route: true, bus: true } },
            },
          });

          results.push(ticket);
        }

        return results;
      });

      return res.status(201).json({
        tickets: createdTickets,
        ticket: createdTickets[0],
      });
    } catch {
      return res.status(400).json({
        error: 'Uma ou mais poltronas selecionadas acabaram de ser ocupadas. Atualize o mapa.',
      });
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

// DELETE /api/tickets/:ticketId — Cancelar passagem até 3 horas antes da partida
router.delete(
  '/tickets/:ticketId',
  authenticate,
  authorizeRole('CLIENT'),
  async (req: AuthRequest, res: Response) => {
    const { ticketId } = req.params;
    const userId = req.user!.userId;

    try {
      const ticket = await prisma.ticket.findUnique({
        where: { id: ticketId },
      });

      if (!ticket) {
        return res.status(404).json({ error: 'Passagem não encontrada.' });
      }

      // 1. Proteção contra IDOR: garante que o bilhete pertence ao passageiro logado
      if (ticket.userId !== userId) {
        return res.status(403).json({
          error: 'Você não tem permissão para cancelar esta passagem.',
        });
      }

      // 2. Bloqueia cancelamento se o passageiro já embarcou
      if (ticket.checkedInAt) {
        return res.status(400).json({
          error: 'Não é possível cancelar uma passagem que já teve o embarque realizado.',
        });
      }

      // 3. Regra das 3 horas de antecedência
      const now = new Date();
      const trip = await prisma.trip.findUnique({
        where: { id: ticket.tripId },
        select: { departureTime: true },
      });

      if (!trip) {
        return res.status(404).json({ error: 'Viagem não encontrada.' });
      }

      const departure = new Date(trip.departureTime);
      const diffInMs = departure.getTime() - now.getTime();
      const hoursUntilDeparture = diffInMs / (1000 * 60 * 60);

      if (hoursUntilDeparture <= 0) {
        return res.status(400).json({
          error: 'Esta viagem já partiu e não pode mais ser cancelada.',
        });
      }

      if (hoursUntilDeparture < 3) {
        return res.status(400).json({
          error: 'O prazo de cancelamento encerrou. Cancelamentos só são permitidos com no mínimo 3 horas de antecedência.',
        });
      }

      // 4. Exclui o bilhete, liberando a poltrona para nova compra
      await prisma.ticket.delete({
        where: { id: ticketId },
      });

      return res.json({
        message: `Passagem da poltrona ${String(ticket.seatNumber).padStart(2, '0')} cancelada com sucesso. O assento foi liberado.`,
      });
    } catch {
      return res.status(400).json({ error: 'Erro ao processar o cancelamento da passagem.' });
    }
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