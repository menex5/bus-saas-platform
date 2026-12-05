import { Router, type Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorizeRole, type AuthRequest } from '../middlewares/auth.js';

const router = Router();

// POST /api/checkin/validate
router.post(
  '/validate',
  authenticate,
  authorizeRole('CHECKIN_AGENT'),
  async (req: AuthRequest, res: Response) => {
    const { qrCode } = req.body;
    const operatorCompanyId = req.user!.companyId;

    if (!operatorCompanyId) {
      return res.status(403).json({ error: 'Operador sem empresa vinculada.' });
    }

    if (!qrCode || !qrCode.trim()) {
      return res.status(400).json({ error: 'Informe ou leia o código de embarque da passagem.' });
    }

    const cleanCode = qrCode.trim().toUpperCase();

    const ticket = await prisma.ticket.findUnique({
      where: { qrCode: cleanCode },
      include: {
        user: { select: { name: true, cpf: true } },
        trip: {
          include: {
            route: { include: { company: true } },
            bus: true,
          },
        },
      },
    });

    if (!ticket) {
      return res.status(404).json({
        error: 'Bilhete não encontrado. Verifique se o código foi digitado corretamente.',
      });
    }

    if (ticket.trip.route.companyId !== operatorCompanyId) {
      return res.status(403).json({
        error: `Este bilhete pertence à viação "${ticket.trip.route.company.name}" e não pode ser embarcado aqui.`,
      });
    }

    if (ticket.trip.route.company.status !== 'ACTIVE') {
      return res.status(403).json({
        error: 'Operação bloqueada: esta viação está suspensa na plataforma.',
      });
    }

    if (ticket.checkedInAt) {
      return res.status(400).json({
        error: `Embarque negado: este bilhete já foi utilizado em ${new Date(ticket.checkedInAt).toLocaleString('pt-BR')}.`,
      });
    }

    const updatedTicket = await prisma.ticket.update({
      where: { id: ticket.id },
      data: { checkedInAt: new Date() },
      include: {
        user: { select: { name: true, cpf: true } },
        trip: {
          include: {
            route: { include: { company: true } },
            bus: true,
          },
        },
      },
    });

    return res.json({
      message: 'Embarque autorizado com sucesso!',
      ticket: updatedTicket,
    });
  }
);

// GET /api/checkin/recent
router.get(
  '/recent',
  authenticate,
  authorizeRole('CHECKIN_AGENT'),
  async (req: AuthRequest, res: Response) => {
    const operatorCompanyId = req.user!.companyId;

    if (!operatorCompanyId) {
      return res.status(403).json({ error: 'Operador sem empresa vinculada.' });
    }

    const recentTickets = await prisma.ticket.findMany({
      where: {
        checkedInAt: { not: null },
        trip: { route: { companyId: operatorCompanyId } },
      },
      include: {
        user: { select: { name: true, cpf: true } },
        trip: { include: { route: true, bus: true } },
      },
      orderBy: { checkedInAt: 'desc' },
      take: 20,
    });

    return res.json(recentTickets);
  }
);

export default router;