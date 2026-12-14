import { randomInt } from 'node:crypto';
import type { Difficulty } from '@prisma/client';
import { BadRequestError, UnprocessableEntityError } from '../errors/index.js';
import type { ScenarioRepository } from '../repositories/scenarioRepository.js';

/** Limits of `scenarioCount` in the contract (`POST /sessions`, FR-28, FR-29). */
export const MIN_SCENARIO_COUNT = 1;
export const MAX_SCENARIO_COUNT = 20;
export const DEFAULT_SCENARIO_COUNT = 10;

/** Same text as the 422 example of `startSession` in the contract. */
export const NOT_ENOUGH_SCENARIOS_DETAIL = 'Not enough scenarios are available for this request';

/**
 * The source of randomness: every call returns a number `x` with `0 <= x < 1`, like
 * `Math.random`. The selection logic never creates randomness itself; it gets the source as
 * a parameter (D-14). The running system passes `systemRandom`, tests pass a seeded source.
 */
export type RandomSource = () => number;

const UINT32_RANGE = 0x1_0000_0000;

/** The random source of the running system. It cannot be seeded and has no setting. */
export const systemRandom: RandomSource = () => randomInt(UINT32_RANGE) / UINT32_RANGE;

/**
 * A repeatable random source (mulberry32): the same seed always gives the same sequence.
 * Only tests use it. Nothing in the deployed product reads a seed (D-14).
 */
export function createSeededRandom(seed: number): RandomSource {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
  };
}

/**
 * Picks `count` different items of the pool in random order (a partial Fisher–Yates shuffle
 * on a copy; the pool itself is not changed). An item can never be picked twice, because
 * each picked item is moved out of the part that is still open. With the same pool, in the
 * same order, and the same random sequence the result is always the same.
 */
export function pickDistinct<T>(pool: readonly T[], count: number, random: RandomSource): T[] {
  if (!Number.isInteger(count) || count < 0 || count > pool.length) {
    throw new RangeError('count must be a whole number from 0 to the pool size');
  }
  const items = [...pool];
  for (let i = 0; i < count; i += 1) {
    const value = random();
    if (!(value >= 0 && value < 1)) {
      throw new RangeError('The random source must return a number from 0 (inclusive) to 1');
    }
    const j = i + Math.floor(value * (items.length - i));
    const picked = items[j] as T;
    items[j] = items[i] as T;
    items[i] = picked;
  }
  return items.slice(0, count);
}

export interface ScenarioSelection {
  /** How many scenarios to pick, 1 to 20. Default 10. */
  count?: number;
  /** When given, only scenarios of this difficulty are in the pool (US-25, D-19). */
  difficulty?: Difficulty;
}

export interface ScenarioSelector {
  /**
   * The ids of `count` different selectable scenarios, in the order of the session.
   * Throws 422 when the pool is smaller than `count`; the pool is never filled up with
   * other difficulties (D-14, D-19).
   */
  select(selection?: ScenarioSelection): Promise<string[]>;
}

/**
 * The scenario selection of a new training session (US-08). The pool comes from the
 * repository in a stable order (not deleted, optional difficulty filter), so the result
 * depends only on the pool and on the random source.
 */
export function createScenarioSelector(
  scenarios: Pick<ScenarioRepository, 'listSelectableIds'>,
  random: RandomSource = systemRandom,
): ScenarioSelector {
  return {
    async select({ count = DEFAULT_SCENARIO_COUNT, difficulty } = {}) {
      // The contract validation rejects these values first; this keeps the rule for any other caller.
      if (!Number.isInteger(count) || count < MIN_SCENARIO_COUNT || count > MAX_SCENARIO_COUNT) {
        throw new BadRequestError('The request is not valid', [
          {
            field: 'scenarioCount',
            message: `must be a whole number from ${MIN_SCENARIO_COUNT} to ${MAX_SCENARIO_COUNT}`,
          },
        ]);
      }

      const pool = await scenarios.listSelectableIds(difficulty);
      if (pool.length < count) {
        throw new UnprocessableEntityError(NOT_ENOUGH_SCENARIOS_DETAIL);
      }
      return pickDistinct(pool, count, random);
    },
  };
}
