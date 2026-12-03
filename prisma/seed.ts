import 'dotenv/config';
import { PrismaClient, UserRole } from '@prisma/client';
import { ScryptPasswordHasher } from '../src/infrastructure/auth/scrypt-password-hasher';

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

async function seedSampleLevels(): Promise<void> {
  await prisma.level.upsert({
    where: {
      game_level_unique: { gameId: 'hexa-fit', levelId: 'fit-01' },
    },
    update: {},
    create: {
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      order: 1,
      version: 1,
      spec: {
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
        ],
        pieces: [
          {
            id: 'p1',
            cells: [
              { q: 0, r: 0 },
              { q: 1, r: 0 },
            ],
          },
        ],
        solution: [{ pieceId: 'p1', rotation: 0, anchor: { q: 0, r: 0 } }],
        timeLimitSec: 30,
      },
    },
  });

  await prisma.level.upsert({
    where: {
      game_level_unique: { gameId: 'hexa-sort', levelId: 'sort-01' },
    },
    update: {},
    create: {
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      order: 1,
      version: 1,
      spec: {
        radius: 2,
        colors: ['red', 'blue'],
        goals: 2,
        seed: 1101,
        blocked: [],
        initialStacks: [
          {
            at: { q: 1, r: 0 },
            tiles: ['red', 'red'],
          },
        ],
      },
    },
  });
  console.log('Seeded starter sample levels (fit-01, sort-01).');
}

async function main(): Promise<void> {
  await seedAdmin();
  await seedSampleLevels();
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
