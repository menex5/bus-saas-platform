import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { isValidCPF, isValidEmail } from '../utils/validators.js';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'chave_secreta_portfolio_onibus_2026';

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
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

// POST /api/auth/register
router.post('/register', async (req: Request, res: Response) => {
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

export default router;