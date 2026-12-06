import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

async function getAuthToken(email: string, password: string): Promise<string> {
  let res = await request(app).post('/api/auth/login').send({ email, password });
  if (res.status === 404) {
    res = await request(app).post('/api/login').send({ email, password });
  }
  if (!res.body?.token) {
    throw new Error(`Falha ao autenticar usuário de teste (${email}): HTTP ${res.status}`);
  }
  return res.body.token;
}

describe('Segurança Multi-Tenant, RBAC e Validação Zod', () => {
  const suffix = Date.now();
  const testPassword = 'SenhaTeste@123';

  let companyAId = '';
  let companyBId = '';
  let ownerAId = '';
  let ownerBId = '';
  let clientId = '';
  let busBId = '';
  let routeBId = '';
  let tripBId = '';

  let ownerAToken = '';
  let ownerBToken = '';
  let clientToken = '';

  beforeAll(async () => {
    const passwordHash = await bcrypt.hash(testPassword, 10);

    // 1. Cria duas viações distintas (Tenant A e Tenant B)
    const companyA = await prisma.company.create({
      data: {
        name: `Viação Alfa Test ${suffix}`,
        cnpj: `11.111.111/${String(suffix).slice(-4)}-01`,
        status: 'ACTIVE',
        commissionRate: 0.1,
      },
    });
    companyAId = companyA.id;

    const companyB = await prisma.company.create({
      data: {
        name: `Viação Beta Test ${suffix}`,
        cnpj: `22.222.222/${String(suffix).slice(-4)}-02`,
        status: 'ACTIVE',
        commissionRate: 0.12,
      },
    });
    companyBId = companyB.id;

    // 2. Cria gestores vinculados às respectivas viações + 1 passageiro comum
    const ownerA = await prisma.user.create({
      data: {
        name: 'Gestor Alfa',
        email: `alfa.${suffix}@test.com`,
        passwordHash,
        role: 'COMPANY_OWNER',
        companyId: companyAId,
      },
    });
    ownerAId = ownerA.id;

    const ownerB = await prisma.user.create({
      data: {
        name: 'Gestor Beta',
        email: `beta.${suffix}@test.com`,
        passwordHash,
        role: 'COMPANY_OWNER',
        companyId: companyBId,
      },
    });
    ownerBId = ownerB.id;

    const clientUser = await prisma.user.create({
      data: {
        name: 'Passageiro Teste',
        email: `cliente.${suffix}@test.com`,
        passwordHash,
        role: 'CLIENT',
      },
    });
    clientId = clientUser.id;

    // 3. Cria frota, rota e viagem pertencentes exclusivamente à Viação B
    const busB = await prisma.bus.create({
      data: {
        plate: `TST-${String(suffix).slice(-4)}`,
        model: 'Marcopolo Paradiso G8',
        seatType: 'Semi-Leito',
        totalSeats: 40,
        companyId: companyBId,
      },
    });
    busBId = busB.id;

    const routeB = await prisma.route.create({
      data: {
        origin: 'Lages - SC',
        destination: 'Florianópolis - SC',
        distanceKm: 230,
        companyId: companyBId,
      },
    });
    routeBId = routeB.id;

    const departure = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const arrival = new Date(Date.now() + 52 * 60 * 60 * 1000);

    const tripB = await prisma.trip.create({
      data: {
        routeId: routeBId,
        busId: busBId,
        departureTime: departure,
        arrivalTime: arrival,
        price: 120,
      },
    });
    tripBId = tripB.id;

    // 4. Gera tokens JWT reais via endpoint de login
    ownerAToken = await getAuthToken(ownerA.email, testPassword);
    ownerBToken = await getAuthToken(ownerB.email, testPassword);
    clientToken = await getAuthToken(clientUser.email, testPassword);
  });

  afterAll(async () => {
    // Limpa apenas os dados temporários criados nesta suíte
    if (tripBId) await prisma.trip.deleteMany({ where: { id: tripBId } });
    if (routeBId) await prisma.route.deleteMany({ where: { id: routeBId } });
    if (busBId) await prisma.bus.deleteMany({ where: { id: busBId } });

    const userIds = [ownerAId, ownerBId, clientId].filter(Boolean);
    if (userIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }

    const companyIds = [companyAId, companyBId].filter(Boolean);
    if (companyIds.length > 0) {
      await prisma.company.deleteMany({ where: { id: { in: companyIds } } });
    }

    await prisma.$disconnect();
  });

  it('deve bloquear acesso sem token JWT (HTTP 401)', async () => {
    const res = await request(app).get(`/api/company/${companyAId}/dashboard`);
    expect(res.status).toBe(401);
  });

  it('deve impedir que um passageiro (CLIENT) acesse painel de viação (HTTP 403)', async () => {
    const res = await request(app)
      .get(`/api/company/${companyAId}/dashboard`)
      .set('Authorization', `Bearer ${clientToken}`);

    expect(res.status).toBe(403);
  });

  it('deve impedir que a Viação A acesse o dashboard financeiro da Viação B (HTTP 403)', async () => {
    const res = await request(app)
      .get(`/api/company/${companyBId}/dashboard`)
      .set('Authorization', `Bearer ${ownerAToken}`);

    expect(res.status).toBe(403);
  });

  it('deve impedir que a Viação A cadastre ônibus na frota da Viação B (HTTP 403)', async () => {
    const res = await request(app)
      .post(`/api/company/${companyBId}/buses`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        plate: 'INV-9999',
        model: 'Ônibus Invasor',
        seatType: 'Executivo',
        totalSeats: 42,
      });

    expect(res.status).toBe(403);
  });

  it('deve impedir que a Viação A visualize o manifesto de passageiros da Viação B (HTTP 403)', async () => {
    const res = await request(app)
      .get(`/api/company/trips/${tripBId}/manifest`)
      .set('Authorization', `Bearer ${ownerAToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/permissão/i);
  });

  it('deve permitir que a Viação B acesse o manifesto de sua própria viagem (HTTP 200)', async () => {
    const res = await request(app)
      .get(`/api/company/trips/${tripBId}/manifest`)
      .set('Authorization', `Bearer ${ownerBToken}`);

    expect(res.status).toBe(200);
    expect(res.body.trip.id).toBe(tripBId);
    expect(Array.isArray(res.body.passengers)).toBe(true);
  });

  it('deve barrar payload inválido com schema Zod antes de acessar o banco (HTTP 400)', async () => {
    const res = await request(app)
      .post(`/api/company/${companyAId}/routes`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        origin: 'Curitiba - PR',
        destination: 'Curitiba - PR',
        distanceKm: 150,
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/origem e de destino não podem ser iguais/i);
  });
});