import { Router, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorizeRole, type AuthRequest } from '../middlewares/auth.js';
import { isValidCNPJ, isValidEmail } from '../utils/validators.js';

const router = Router();

// GET /api/master/overview
router.get(
  '/overview',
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

// POST /api/master/companies
router.post(
  '/companies',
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

    if (
      !companyName ||
      !cnpj ||
      commissionPercent === undefined ||
      !ownerName ||
      !ownerEmail ||
      !ownerPassword
    ) {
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

// PATCH /api/master/companies/:id
router.patch(
  '/companies/:id',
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

export default router;