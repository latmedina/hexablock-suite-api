import 'dotenv/config';
import { type Prisma, PrismaClient, UserRole } from '@prisma/client';
import { ScryptPasswordHasher } from '../src/infrastructure/auth/scrypt-password-hasher';
import { loadValidatedSeedLevels } from './seed-levels';

const prisma = new PrismaClient();
const hasher = new ScryptPasswordHasher();

async function seedAdmin(): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!email || !password) {
    console.log(
      'Skipping admin seed: set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to create a dev admin.',
    );
    return;
  }

  const passwordHash = await hasher.hash(password);
  await prisma.user.upsert({
    where: { email },
    update: { role: UserRole.ADMIN },
    create: {
      email,
      passwordHash,
      role: UserRole.ADMIN,
    },
  });
  console.log('Seeded development admin account.');
}

async function seedLevels(): Promise<void> {
  const levels = loadValidatedSeedLevels();

  for (const level of levels) {
    await prisma.level.upsert({
      where: {
        game_level_unique: {
          gameId: level.gameId,
          levelId: level.levelId,
        },
      },
      update: {
        order: level.order,
        version: level.version,
        spec: level.spec as Prisma.InputJsonValue,
      },
      create: {
        gameId: level.gameId,
        levelId: level.levelId,
        order: level.order,
        version: level.version,
        spec: level.spec as Prisma.InputJsonValue,
      },
    });
  }

  console.log(`Seeded ${levels.length} validated levels (15 Fit + 10 Sort).`);
}

async function main(): Promise<void> {
  await seedAdmin();
  await seedLevels();
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
