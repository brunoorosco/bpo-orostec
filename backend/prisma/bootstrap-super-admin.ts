import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || process.argv.length !== 3) {
    throw new Error('Uso: npm run access:bootstrap -- email-do-proprietario');
  }

  await prisma.$transaction(async tx => {
    const existing = await tx.user.findFirst({
      where: { role: 'SUPER_ADMIN', active: true },
      select: { id: true },
    });
    if (existing) {
      throw new Error('Já existe um super-admin ativo. Use a gestão de usuários.');
    }

    const owner = await tx.user.updateMany({
      where: { email },
      data: { role: 'SUPER_ADMIN', active: true, clientId: null },
    });
    if (!owner.count) throw new Error('Cadastre primeiro a conta do proprietário.');
  }, { isolationLevel: 'Serializable' });

  console.log('Acesso de super-admin liberado.');
}

main()
  .catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
