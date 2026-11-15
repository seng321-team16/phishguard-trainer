import type { Scenario } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import type { SessionWithItems } from '../repositories/sessionRepository.js';
import { toSessionDto } from './sessionMapper.js';

const STARTED_AT = new Date('2026-11-15T10:00:00.000Z');
const SESSION_ID = '0b9f6c1e-52a7-4c3d-8e1f-7a6b5c4d3e2f';
const USER_ID = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';

function scenarioId(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

function makeScenario(n: number): Scenario {
  return {
    id: scenarioId(n),
    subject: `Subject ${n}`,
    senderName: `Sender ${n}`,
    senderAddress: `sender${n}@example.test`,
    replyTo: null,
    body: `Body ${n}`,
    displayedLinks: [],
    isPhishing: n % 2 === 1,
    indicators: n % 2 === 1 ? ['urgent_language'] : [],
    difficulty: 'medium',
    explanation: `ANSWER-KEY-EXPLANATION ${n}`,
    createdById: 'd2b7f4c1-9a3e-4c5d-a1f8-6b0e2c7d4a19',
    createdAt: STARTED_AT,
    updatedAt: STARTED_AT,
    deletedAt: null,
  };
}

/** A stored session whose items are given as [position, scenario number] pairs. */
function makeSession(items: Array<[position: number, scenario: number]>): SessionWithItems {
  return {
    id: SESSION_ID,
    userId: USER_ID,
    status: 'created',
    scenarioCount: items.length,
    correctCount: null,
    score: null,
    startedAt: STARTED_AT,
    completedAt: null,
    items: items.map(([position, n]) => ({
      id: `10000000-0000-4000-8000-${String(position).padStart(12, '0')}`,
      sessionId: SESSION_ID,
      scenarioId: scenarioId(n),
      position,
      scenario: makeScenario(n),
      answer: null,
    })),
  };
}

describe('toSessionDto', () => {
  it('returns id, startedAt as ISO text and the scenarios, and nothing else', () => {
    const dto = toSessionDto(
      makeSession([
        [1, 7],
        [2, 3],
      ]),
    );

    expect(Object.keys(dto).sort()).toEqual(['id', 'scenarios', 'startedAt']);
    expect(dto.id).toBe(SESSION_ID);
    expect(dto.startedAt).toBe('2026-11-15T10:00:00.000Z');
    expect(dto.scenarios.map((scenario) => scenario.id)).toEqual([scenarioId(7), scenarioId(3)]);
  });

  it('orders the scenarios by item position', () => {
    const dto = toSessionDto(
      makeSession([
        [3, 1],
        [1, 2],
        [2, 3],
      ]),
    );

    expect(dto.scenarios.map((scenario) => scenario.id)).toEqual([
      scenarioId(2),
      scenarioId(3),
      scenarioId(1),
    ]);
  });

  it('contains no answer-key field in any scenario (AC-08.4)', () => {
    const dto = toSessionDto(
      makeSession([
        [1, 1],
        [2, 2],
        [3, 3],
      ]),
    );

    for (const scenario of dto.scenarios) {
      expect(scenario).not.toHaveProperty('isPhishing');
      expect(scenario).not.toHaveProperty('indicators');
      expect(scenario).not.toHaveProperty('explanation');
      expect(scenario).not.toHaveProperty('difficulty');
    }
    const json = JSON.stringify(dto);
    expect(json).not.toMatch(/isPhishing|indicators|explanation|ANSWER-KEY|urgent_language/);
  });

  it('does not expose the owner, the state, the result columns, items or answers', () => {
    const session = makeSession([[1, 1]]);
    const item = session.items[0];
    if (!item) throw new Error('fixture without item');
    item.answer = {
      id: '20000000-0000-4000-8000-000000000001',
      sessionItemId: item.id,
      verdict: 'phishing',
      flaggedIndicators: ['urgent_language'],
      isCorrect: true,
      pointsAwarded: 1,
      answeredAt: STARTED_AT,
    };

    const json = JSON.stringify(toSessionDto(session));

    expect(json).not.toMatch(
      /userId|status|scenarioCount|correctCount|score|completedAt|items|answer|isCorrect|pointsAwarded|verdict/,
    );
    expect(json).not.toContain(USER_ID);
  });

  it('does not reorder the items of the stored session', () => {
    const session = makeSession([
      [2, 1],
      [1, 2],
    ]);

    toSessionDto(session);

    expect(session.items.map((item) => item.position)).toEqual([2, 1]);
  });
});
