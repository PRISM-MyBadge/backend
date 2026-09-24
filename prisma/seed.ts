import 'dotenv/config';

import * as bcrypt from 'bcrypt';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not configured');
}

const adapter = new PrismaPg({
  connectionString,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const email = 'owner@mybadge.online';
  const password = 'ChangeMe123!';

  const passwordHash = await bcrypt.hash(password, 12);

  const owner = await prisma.platformUser.upsert({
    where: {
      email,
    },
    update: {
      name: 'MyBadge Platform Owner',
      passwordHash,
      role: 'OWNER',
    },
    create: {
      name: 'MyBadge Platform Owner',
      email,
      passwordHash,
      role: 'OWNER',
    },
  });

  console.log(`Platform owner ready: ${owner.email}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
