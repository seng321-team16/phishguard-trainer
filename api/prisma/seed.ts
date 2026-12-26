/**
 * Database seed, run by `prisma db seed` (see "prisma.seed" in package.json) on every
 * start of the API container, right after the migrations (FR-24).
 *
 * It loads the 30 starter scenarios of `seed/scenarios.json` (US-06, D-09) and nothing else;
 * the bootstrap administrator is created by the server at start-up (T-40).
 *
 * The seed is idempotent: every scenario has a stable slug (made from its subject) and the
 * slug decides its database id, so a second run finds the same 30 rows instead of adding
 * 30 new ones. A row that already exists is left exactly as it is, so a scenario that an
 * administrator edited or deleted is not reset by the next container start.
 *
 * This file runs inside the production image, which has no `src/` folder: it must only
 * import packages, never application code.
 */
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import type { Schemas } from '@phishguard/contract';
import { PrismaClient } from '@prisma/client';

type ScenarioInput = Schemas['ScenarioInput'];

/** The part of the Prisma client the seed needs. */
export type SeedClient = Pick<PrismaClient, 'user' | 'scenario'>;

export interface SeedResult {
  /** Scenarios in the seed file. */
  total: number;
  /** Scenarios that were missing and have been inserted by this run. */
  created: number;
}

/** Fixed namespace for the ids below (a random UUID, chosen once). Never change it. */
const SEED_NAMESPACE = '6f1c2a0e-8b7d-4e3a-9c55-2d4f7a1b9e60';

/**
 * Every scenario row needs a creator (`created_by` is NOT NULL), but at seed time no
 * account exists yet. The seed library is therefore owned by this internal account.
 * It is a learner (so T-40 still sees "no admin yet") and nobody can log in with it:
 * its password hash is built from random bytes and matches no password.
 */
export const SEED_OWNER = {
  id: uuidFromName('user:seed-library'),
  username: 'seed-library',
  email: 'seed-library@phishguard.test',
} as const;

/** Name-based UUID (version 5, RFC 9562): the same name always gives the same id. */
function uuidFromName(name: string): string {
  const namespace = Buffer.from(SEED_NAMESPACE.replaceAll('-', ''), 'hex');
  const bytes = createHash('sha1').update(namespace).update(name, 'utf8').digest().subarray(0, 16);
  bytes.writeUInt8((bytes.readUInt8(6) & 0x0f) | 0x50, 6); // version 5
  bytes.writeUInt8((bytes.readUInt8(8) & 0x3f) | 0x80, 8); // RFC variant
  const hex = bytes.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

/** "Invoice 7731 for your order" -> "invoice-7731-for-your-order". */
export function slugOf(subject: string): string {
  return subject
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, ''); // runs are already one dash
}

/** The database id of the seed scenario with this slug. */
export function seedScenarioId(slug: string): string {
  return uuidFromName(`scenario:${slug}`);
}

/** A well-formed Argon2id hash string with a random salt and digest: no password matches it. */
function unusablePasswordHash(): string {
  const b64 = (size: number): string => randomBytes(size).toString('base64').replaceAll('=', '');
  return `$argon2id$v=19$m=65536,t=3,p=4$${b64(16)}$${b64(32)}`;
}

export function loadSeedScenarios(): ScenarioInput[] {
  const text = readFileSync(new URL('./seed/scenarios.json', import.meta.url), 'utf8');
  return JSON.parse(text) as ScenarioInput[];
}

/** Inserts every seed scenario that is not in the database yet. Safe to run again. */
export async function seedScenarios(
  prisma: SeedClient,
  scenarios: ScenarioInput[] = loadSeedScenarios(),
): Promise<SeedResult> {
  const slugs = scenarios.map((scenario) => slugOf(scenario.subject));
  if (slugs.some((slug) => slug === '') || new Set(slugs).size !== slugs.length) {
    throw new Error('Every seed scenario needs a subject with a unique, non-empty slug');
  }

  await prisma.user.upsert({
    where: { id: SEED_OWNER.id },
    update: {},
    create: { ...SEED_OWNER, passwordHash: unusablePasswordHash() },
  });

  const entries = scenarios.map((scenario) => ({
    id: seedScenarioId(slugOf(scenario.subject)),
    scenario,
  }));
  const ids = entries.map((entry) => entry.id);
  // Soft-deleted rows count as existing: a deleted seed scenario must stay deleted.
  const existing = await prisma.scenario.findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
  const existingIds = new Set(existing.map((row) => row.id));

  for (const { id, scenario } of entries) {
    await prisma.scenario.upsert({
      where: { id },
      update: {},
      create: {
        id,
        subject: scenario.subject,
        senderName: scenario.senderName,
        senderAddress: scenario.senderAddress,
        replyTo: scenario.replyTo ?? null,
        body: scenario.body,
        displayedLinks: scenario.displayedLinks ?? [],
        isPhishing: scenario.isPhishing,
        indicators: scenario.indicators,
        difficulty: scenario.difficulty,
        explanation: scenario.explanation,
        createdById: SEED_OWNER.id,
      },
    });
  }

  return { total: scenarios.length, created: ids.filter((id) => !existingIds.has(id)).length };
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const { total, created } = await seedScenarios(prisma);
    console.log(`[seed] Scenarios: ${created} added, ${total - created} already present`);
  } finally {
    await prisma.$disconnect();
  }
}

// Run only when started as a script (`tsx prisma/seed.ts`), not when a test imports it.
const startedAsScript =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (startedAsScript) {
  main().catch((error: unknown) => {
    console.error('[seed] Failed', error);
    process.exit(1);
  });
}
