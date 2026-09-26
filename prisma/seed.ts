import 'dotenv/config';

import * as bcrypt from 'bcrypt';

import { PrismaPg } from '@prisma/adapter-pg';

import {
  PrismaClient,
  ProtectedMatchType,
  ProtectedTermType,
  ReservedSlugType,
} from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not configured');
}

const adapter = new PrismaPg({
  connectionString,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  // --------------------------------------------------
  // Platform owner, Company and CompanyUser
  // --------------------------------------------------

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

  // company
  const company = await prisma.company.upsert({
    where: {
      slug: 'mybadge',
    },
    update: {
      name: 'MyBadge',
      email: 'company@mybadge.online',
      phone: '+1234567890',
      website: 'https://mybadge.online',
      status: 'ACTIVE',
      screeningStatus: 'CLEAR',
    },
    create: {
      name: 'MyBadge',
      slug: 'mybadge',
      email: 'company@mybadge.online',
      phone: '+1234567890',
      website: 'https://mybadge.online',
      status: 'ACTIVE',
      screeningStatus: 'CLEAR',
    },
  });

  console.log(`Company ready: ${company.name}`);

  // company user
  const companyUser = await prisma.companyUser.upsert({
    where: {
      email: 'user@mybadge.online',
    },
    update: {
      name: 'MyBadge Company Owner',
      passwordHash,
      companyId: company.id,
      role: 'OWNER',
    },
    create: {
      name: 'MyBadge Company Owner',
      email: 'user@mybadge.online',
      passwordHash,
      companyId: company.id,
      role: 'OWNER',
    },
  });

  console.log(`Company user ready: ${companyUser.email}`);

  // --------------------------------------------------
  // Reserved slugs
  // --------------------------------------------------

  const reservedSlugs = [
    {
      value: 'admin',
      type: ReservedSlugType.PLATFORM,
      reason: 'Platform administration route',
    },
    {
      value: 'api',
      type: ReservedSlugType.SYSTEM,
      reason: 'Backend API route',
    },
    {
      value: 'www',
      type: ReservedSlugType.SYSTEM,
      reason: 'Reserved infrastructure hostname',
    },
    {
      value: 'platform',
      type: ReservedSlugType.PLATFORM,
      reason: 'Platform owner area',
    },
    {
      value: 'docs',
      type: ReservedSlugType.SYSTEM,
      reason: 'Documentation route',
    },
    {
      value: 'login',
      type: ReservedSlugType.SYSTEM,
      reason: 'Authentication route',
    },
  ];

  for (const reservedSlug of reservedSlugs) {
    await prisma.reservedSlug.upsert({
      where: {
        value: reservedSlug.value,
      },
      update: {
        type: reservedSlug.type,
        reason: reservedSlug.reason,
        active: true,
      },
      create: {
        value: reservedSlug.value,
        type: reservedSlug.type,
        reason: reservedSlug.reason,
        active: true,
      },
    });
  }

  console.log(`Reserved slugs ready: ${reservedSlugs.length}`);

  // --------------------------------------------------
  // Protected terms
  // --------------------------------------------------

  const protectedTerms = [
    {
      term: 'google',
      type: ProtectedTermType.TRADEMARK,
      matchType: ProtectedMatchType.EXACT,
      reason: 'Development screening example',
      source: 'Development seed',
    },
    {
      term: 'microsoft',
      type: ProtectedTermType.TRADEMARK,
      matchType: ProtectedMatchType.EXACT,
      reason: 'Development screening example',
      source: 'Development seed',
    },
    {
      term: 'facebook',
      type: ProtectedTermType.BRAND,
      matchType: ProtectedMatchType.EXACT,
      reason: 'Development screening example',
      source: 'Development seed',
    },
    {
      term: 'nepal',
      type: ProtectedTermType.GOVERNMENT,
      matchType: ProtectedMatchType.EXACT,
      reason: 'Development screening example',
      source: 'Development seed',
    },
  ];

  for (const protectedTerm of protectedTerms) {
    await prisma.protectedTerm.upsert({
      where: {
        term: protectedTerm.term,
      },
      update: {
        type: protectedTerm.type,
        matchType: protectedTerm.matchType,
        reason: protectedTerm.reason,
        source: protectedTerm.source,
        active: true,
      },
      create: {
        term: protectedTerm.term,
        type: protectedTerm.type,
        matchType: protectedTerm.matchType,
        reason: protectedTerm.reason,
        source: protectedTerm.source,
        active: true,
      },
    });
  }

  console.log(`Protected terms ready: ${protectedTerms.length}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
