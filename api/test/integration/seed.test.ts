import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  SEED_OWNER,
  loadSeedScenarios,
  seedScenarioId,
  seedScenarios,
  slugOf,
} from '../../prisma/seed.js';

/**
 * The seed script against a real PostgreSQL database (TC-26, AC-06.4): a clean database ends
 * with exactly 30 scenarios, and running the seed again changes nothing.
 *
 * Needs the disposable test database:
 *
 *   docker compose --profile test up -d db-test
 *   TEST_DATABASE_URL=postgres://phishguard_test:phishguard_test@localhost:5433/phishguard_test npm test
 *
 * Without TEST_DATABASE_URL the database tests are skipped, so `npm test` still works on a
 * machine without Docker. The tests empty the tables they use: never point the variable at
 * a database with real data.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));

/** The scenario at this position of the seed file, with its database id. */
function seedScenarioAt(index: number) {
  const scenario = loadSeedScenarios()[index];
  if (!scenario) throw new Error(`The seed file has no scenario at position ${index}`);
  return { scenario, id: seedScenarioId(slugOf(scenario.subject)) };
}

describe('seed slugs and ids', () => {
  it('makes a readable slug from the subject', () => {
    expect(slugOf('Invoice 7731 for your order')).toBe('invoice-7731-for-your-order');
    expect(slugOf('  CONGRATULATION!! You won  ')).toBe('congratulation-you-won');
  });

  it('gives every seed scenario its own stable id', () => {
    const slugs = loadSeedScenarios().map((scenario) => slugOf(scenario.subject));
    const ids = slugs.map(seedScenarioId);

    expect(new Set(ids).size).toBe(30);
    expect(slugs.map(seedScenarioId)).toEqual(ids);
    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  });
});

describe.skipIf(!TEST_DATABASE_URL)('seed script on the test database', () => {
  let prisma: PrismaClient;

  /** Removes everything the seed writes (and what would block that), so each run starts empty. */
  async function emptyDatabase(): Promise<void> {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "answers", "session_items", "training_sessions", "audit_events", "scenarios", "users" CASCADE',
    );
  }

  /** The start state of the tests that need a database the seed has already filled. */
  async function seeded(): Promise<void> {
    await seedScenarios(prisma);
  }

  beforeAll(async () => {
    // Bring the test database to the current schema, exactly like the container start-up does.
    // The Prisma CLI is started with node directly, so no shell is involved on any platform.
    const prismaCli = createRequire(import.meta.url).resolve('prisma/build/index.js');
    execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      cwd: API_DIR,
      env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
      stdio: 'pipe',
    });
    prisma = new PrismaClient({ datasources: { db: { url: TEST_DATABASE_URL } } });
  }, 120_000);

  // Every test starts with an empty database, so each one passes alone and in any order.
  beforeEach(async () => {
    await emptyDatabase();
  });

  afterAll(async () => {
    await emptyDatabase();
    await prisma.$disconnect();
  });

  it('loads exactly 30 scenarios into an empty database', async () => {
    const result = await seedScenarios(prisma);

    expect(result).toEqual({ total: 30, created: 30 });
    expect(await prisma.scenario.count()).toBe(30);
    expect(await prisma.scenario.count({ where: { isPhishing: true } })).toBe(18);
  });

  it('stores the scenario content of the seed file', async () => {
    await seeded();
    const { scenario: first, id } = seedScenarioAt(0);
    const row = await prisma.scenario.findUniqueOrThrow({ where: { id } });

    expect(row).toMatchObject({
      subject: first.subject,
      senderAddress: first.senderAddress,
      body: first.body,
      displayedLinks: first.displayedLinks ?? [],
      isPhishing: first.isPhishing,
      indicators: first.indicators,
      difficulty: first.difficulty,
      explanation: first.explanation,
      createdById: SEED_OWNER.id,
      deletedAt: null,
    });
  });

  it('leaves exactly 30 scenarios when it runs a second time', async () => {
    await seeded();
    const before = await prisma.scenario.findMany({ orderBy: { id: 'asc' } });

    const result = await seedScenarios(prisma);

    expect(result).toEqual({ total: 30, created: 0 });
    expect(await prisma.scenario.findMany({ orderBy: { id: 'asc' } })).toEqual(before);
  });

  it('creates nothing but the scenarios and their owner, and no administrator', async () => {
    await seeded();
    const users = await prisma.user.findMany();

    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ ...SEED_OWNER, role: 'learner' });
    expect(await prisma.user.count({ where: { role: 'admin' } })).toBe(0);
  });

  it('does not reset a scenario that an administrator edited or deleted', async () => {
    await seeded();
    const editedId = seedScenarioAt(0).id;
    const deletedId = seedScenarioAt(1).id;
    await prisma.scenario.update({ where: { id: editedId }, data: { subject: 'Edited subject' } });
    await prisma.scenario.update({ where: { id: deletedId }, data: { deletedAt: new Date() } });

    const result = await seedScenarios(prisma);

    expect(result.created).toBe(0);
    expect(await prisma.scenario.count()).toBe(30);
    const edited = await prisma.scenario.findUniqueOrThrow({ where: { id: editedId } });
    const deleted = await prisma.scenario.findUniqueOrThrow({ where: { id: deletedId } });
    expect(edited.subject).toBe('Edited subject');
    expect(deleted.deletedAt).not.toBeNull();
  });

  it('adds back only the scenarios that are missing', async () => {
    await seeded();
    await prisma.scenario.delete({ where: { id: seedScenarioAt(0).id } });

    const result = await seedScenarios(prisma);

    expect(result).toEqual({ total: 30, created: 1 });
    expect(await prisma.scenario.count()).toBe(30);
  });
});
