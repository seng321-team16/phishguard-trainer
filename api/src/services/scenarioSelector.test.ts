import type { Difficulty } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { BadRequestError, UnprocessableEntityError } from '../errors/index.js';
import {
  createScenarioSelector,
  createSeededRandom,
  DEFAULT_SCENARIO_COUNT,
  MAX_SCENARIO_COUNT,
  NOT_ENOUGH_SCENARIOS_DETAIL,
  pickDistinct,
  systemRandom,
  type RandomSource,
} from './scenarioSelector.js';

/** A pool like the seed library: ids in the stable order the repository returns. */
function makePool(size: number, prefix = 's'): string[] {
  return Array.from({ length: size }, (_, i) => `${prefix}-${String(i + 1).padStart(2, '0')}`);
}

/** A random source that replays the given values, for exact expectations. */
function replay(...values: number[]): RandomSource {
  let next = 0;
  return () => {
    const value = values[next];
    next += 1;
    if (value === undefined) throw new Error('The random source was called too often');
    return value;
  };
}

function repositoryWith(pool: string[]) {
  return { listSelectableIds: vi.fn(async (_difficulty?: Difficulty) => pool) };
}

describe('createSeededRandom', () => {
  it('gives the same sequence for the same seed', () => {
    const first = createSeededRandom(42);
    const second = createSeededRandom(42);

    const a = Array.from({ length: 50 }, () => first());
    const b = Array.from({ length: 50 }, () => second());
    expect(a).toEqual(b);
  });

  it('gives a different sequence for a different seed', () => {
    const first = createSeededRandom(1);
    const second = createSeededRandom(2);

    expect(Array.from({ length: 5 }, () => first())).not.toEqual(
      Array.from({ length: 5 }, () => second()),
    );
  });

  it('only returns numbers from 0 (inclusive) to 1 (exclusive)', () => {
    const random = createSeededRandom(2026);

    for (let i = 0; i < 10_000; i += 1) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('systemRandom', () => {
  it('returns numbers from 0 (inclusive) to 1 (exclusive)', () => {
    for (let i = 0; i < 1_000; i += 1) {
      const value = systemRandom();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('pickDistinct', () => {
  const pool = ['a', 'b', 'c', 'd', 'e'];

  it('follows the random source exactly', () => {
    // 0.0 picks the first open item, 0.99 the last one, 0.5 the middle of the rest.
    expect(pickDistinct(pool, 3, replay(0, 0.99, 0.5))).toEqual(['a', 'e', 'd']);
    expect(pickDistinct(pool, 3, replay(0.99, 0.99, 0.99))).toEqual(['e', 'a', 'b']);
  });

  it('calls the random source once per picked item', () => {
    const random = vi.fn(createSeededRandom(7));

    pickDistinct(pool, 4, random);
    expect(random).toHaveBeenCalledTimes(4);
  });

  it('never returns an item twice, for many seeds and every count', () => {
    const big = makePool(30);

    for (let seed = 0; seed < 200; seed += 1) {
      for (let count = 0; count <= big.length; count += 5) {
        const picked = pickDistinct(big, count, createSeededRandom(seed));
        expect(picked).toHaveLength(count);
        expect(new Set(picked).size).toBe(count);
        expect(big).toEqual(expect.arrayContaining(picked));
      }
    }
  });

  it('returns a permutation of the pool when every item is requested', () => {
    const picked = pickDistinct(pool, pool.length, createSeededRandom(3));

    expect([...picked].sort()).toEqual(pool);
  });

  it('does not change the pool', () => {
    const frozen = Object.freeze([...pool]);

    pickDistinct(frozen, 5, createSeededRandom(11));
    expect(frozen).toEqual(pool);
  });

  it('can reach every item of the pool', () => {
    const seen = new Set<string>();

    for (let seed = 0; seed < 100; seed += 1) {
      for (const id of pickDistinct(pool, 1, createSeededRandom(seed))) seen.add(id);
    }
    expect([...seen].sort()).toEqual(pool);
  });

  it('rejects a count that the pool cannot satisfy or that is not a whole number', () => {
    const random = createSeededRandom(1);

    expect(() => pickDistinct(pool, 6, random)).toThrow(RangeError);
    expect(() => pickDistinct(pool, -1, random)).toThrow(RangeError);
    expect(() => pickDistinct(pool, 1.5, random)).toThrow(RangeError);
  });

  it('rejects a random source that leaves the range 0 to 1', () => {
    expect(() => pickDistinct(pool, 1, () => 1)).toThrow(RangeError);
    expect(() => pickDistinct(pool, 1, () => -0.1)).toThrow(RangeError);
    expect(() => pickDistinct(pool, 1, () => Number.NaN)).toThrow(RangeError);
  });
});

describe('scenarioSelector.select', () => {
  it('returns the same scenarios in the same order for the same seed and pool (AC-08.3)', async () => {
    const pool = makePool(30);

    const first = await createScenarioSelector(repositoryWith(pool), createSeededRandom(42)).select(
      { count: 10 },
    );
    const second = await createScenarioSelector(
      repositoryWith(pool),
      createSeededRandom(42),
    ).select({ count: 10 });

    expect(second).toEqual(first);
  });

  it('returns a different selection for a different seed', async () => {
    const pool = makePool(30);

    const first = await createScenarioSelector(
      repositoryWith(pool),
      createSeededRandom(1),
    ).select();
    const second = await createScenarioSelector(
      repositoryWith(pool),
      createSeededRandom(2),
    ).select();

    expect(second).not.toEqual(first);
  });

  it('picks exactly the ids that the random source points at', async () => {
    const selector = createScenarioSelector(
      repositoryWith(['s-01', 's-02', 's-03', 's-04']),
      replay(0.5, 0, 0.99),
    );

    // 0.5 of 4 -> s-03; 0 of [s-02, s-01, s-04] -> s-02; 0.99 of [s-01, s-04] -> s-04.
    await expect(selector.select({ count: 3 })).resolves.toEqual(['s-03', 's-02', 's-04']);
  });

  it('picks 10 different scenarios when no number is given (AC-08.1)', async () => {
    const pool = makePool(30);
    const selector = createScenarioSelector(repositoryWith(pool), createSeededRandom(5));

    const picked = await selector.select();
    expect(picked).toHaveLength(DEFAULT_SCENARIO_COUNT);
    expect(new Set(picked).size).toBe(10);
    expect(pool).toEqual(expect.arrayContaining(picked));
  });

  it('picks exactly the requested number, from 1 to 20, without duplicates (AC-08.2)', async () => {
    const pool = makePool(30);

    for (let count = 1; count <= MAX_SCENARIO_COUNT; count += 1) {
      const selector = createScenarioSelector(repositoryWith(pool), createSeededRandom(count));
      const picked = await selector.select({ count });
      expect(picked).toHaveLength(count);
      expect(new Set(picked).size).toBe(count);
    }
  });

  it('returns the whole pool when the pool has exactly the requested size', async () => {
    const pool = makePool(8);
    const selector = createScenarioSelector(repositoryWith(pool), createSeededRandom(9));

    const picked = await selector.select({ count: 8 });
    expect([...picked].sort()).toEqual(pool);
  });

  it('asks the repository for the unfiltered pool when no difficulty is given', async () => {
    const repository = repositoryWith(makePool(30));

    await createScenarioSelector(repository, createSeededRandom(1)).select({ count: 3 });
    expect(repository.listSelectableIds).toHaveBeenCalledExactlyOnceWith(undefined);
  });

  it('passes the difficulty filter to the repository and picks only from that pool', async () => {
    const hardPool = makePool(8, 'hard');
    const repository = repositoryWith(hardPool);
    const selector = createScenarioSelector(repository, createSeededRandom(1));

    const picked = await selector.select({ count: 5, difficulty: 'hard' });
    expect(repository.listSelectableIds).toHaveBeenCalledExactlyOnceWith('hard');
    expect(hardPool).toEqual(expect.arrayContaining(picked));
  });

  it('throws 422 when the pool is smaller than the requested number (AC-08.5)', async () => {
    const selector = createScenarioSelector(repositoryWith(makePool(9)), createSeededRandom(1));

    const attempt = selector.select({ count: 10 });
    await expect(attempt).rejects.toBeInstanceOf(UnprocessableEntityError);
    await expect(attempt).rejects.toMatchObject({
      status: 422,
      title: 'Unprocessable Content',
      detail: NOT_ENOUGH_SCENARIOS_DETAIL,
    });
  });

  it('throws 422 for an empty pool', async () => {
    const selector = createScenarioSelector(repositoryWith([]), createSeededRandom(1));

    await expect(selector.select({ count: 1 })).rejects.toMatchObject({ status: 422 });
  });

  it('throws 422 instead of filling up a filtered pool that is too small (D-19)', async () => {
    const random = vi.fn(createSeededRandom(1));
    const selector = createScenarioSelector(repositoryWith(makePool(8, 'easy')), random);

    await expect(selector.select({ count: 9, difficulty: 'easy' })).rejects.toMatchObject({
      status: 422,
    });
    expect(random).not.toHaveBeenCalled();
  });

  it('rejects a number outside 1 to 20 or not whole with 400, before reading the pool', async () => {
    const repository = repositoryWith(makePool(30));
    const selector = createScenarioSelector(repository, createSeededRandom(1));

    for (const count of [0, 21, -1, 2.5, Number.NaN]) {
      const attempt = selector.select({ count });
      await expect(attempt).rejects.toBeInstanceOf(BadRequestError);
      await expect(attempt).rejects.toMatchObject({
        status: 400,
        errors: [{ field: 'scenarioCount', message: 'must be a whole number from 1 to 20' }],
      });
    }
    expect(repository.listSelectableIds).not.toHaveBeenCalled();
  });

  it('uses the system random source by default', async () => {
    const pool = makePool(30);
    const selector = createScenarioSelector(repositoryWith(pool));

    const picked = await selector.select();
    expect(new Set(picked).size).toBe(10);
    expect(pool).toEqual(expect.arrayContaining(picked));
  });
});
