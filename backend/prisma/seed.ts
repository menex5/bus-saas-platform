import { PrismaClient, Role, CompanyStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('123456', 10);

  // 1. Programador Master (Dono da Plataforma SaaS)
  const master = await prisma.user.upsert({
    where: { email: 'master@busplatform.com' },
    update: {},
    create: {
      name: 'Diego Master Dev',
      email: 'master@busplatform.com',
      passwordHash,
      role: Role.MASTER,
    },
  });

  // 2. Empresa de Ônibus (Tenant)
  const company = await prisma.company.upsert({
    where: { cnpj: '12.345.678/0001-90' },
    update: {},
    create: {
      name: 'Viação Serra Catarinense',
      cnpj: '12.345.678/0001-90',
      status: CompanyStatus.ACTIVE,
      commissionRate: 0.12, // 12% de comissão para a plataforma
    },
  });

  // 3. Dono da Empresa de Ônibus
  const owner = await prisma.user.upsert({
    where: { email: 'empresa@viacaoserra.com' },
    update: {},
    create: {
      name: 'Carlos Gestor',
      email: 'empresa@viacaoserra.com',
      passwordHash,
      role: Role.COMPANY_OWNER,
      companyId: company.id,
    },
  });

  // 4. Cliente Passageiro
  const client = await prisma.user.upsert({
    where: { email: 'cliente@email.com' },
    update: {},
    create: {
      name: 'Ana Passageira',
      email: 'cliente@email.com',
      passwordHash,
      role: Role.CLIENT,
    },
  });

  // 5. Ônibus da Frota
  const bus = await prisma.bus.upsert({
    where: { plate: 'ABC-1D23' },
    update: {},
    create: {
      plate: 'ABC-1D23',
      model: 'Marcopolo Paradiso G8 1800 DD',
      seatType: 'Leito Cama',
      totalSeats: 40,
      companyId: company.id,
    },
  });

  // 6. Rota e Viagens
  const route = await prisma.route.create({
    data: {
      origin: 'Lages - SC',
      destination: 'Florianópolis - SC',
      distanceKm: 225,
      companyId: company.id,
    },
  });

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(8, 0, 0, 0);

  const arrival = new Date(tomorrow);
  arrival.setHours(11, 30, 0, 0);

  const trip = await prisma.trip.create({
    data: {
      departureTime: tomorrow,
      arrivalTime: arrival,
      price: 115.0,
      routeId: route.id,
      busId: bus.id,
    },
  });

  // 7. Passagem já comprada para testar assento ocupado
  await prisma.ticket.create({
    data: {
      seatNumber: 5,
      qrCode: `QR-TESTE-${Date.now()}`,
      tripId: trip.id,
      userId: client.id,
    },
  });

  console.log('Seed finalizado com sucesso:', {
    master: master.email,
    owner: owner.email,
    client: client.email,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });