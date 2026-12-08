import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const features = [
  'Cadastro e gestão de clientes',
  'Conciliação bancária',
  'Fluxo de caixa com atualização automática',
  'Relatórios financeiros em PDF',
  'Gestão de acessos por cliente',
];

const plans = [
  { code: 'basic', name: 'Basic', price: '59.90', maxClients: 5 },
  { code: 'premium', name: 'Premium', price: '99.90', maxClients: 10 },
  { code: 'enterprise', name: 'Enterprise', price: '159.90', maxClients: 0 },
];

async function seed() {
  await prisma.$transaction(plans.map(plan => prisma.saasPlan.upsert({
    where: { code: plan.code },
    create: { ...plan, features },
    update: { ...plan, features, active: true },
  })));
  console.log('Planos Basic, Premium e Enterprise disponíveis.');
}

seed()
  .catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
