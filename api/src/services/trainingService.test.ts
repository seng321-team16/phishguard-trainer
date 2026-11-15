import type { Scenario } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { UnprocessableEntityError } from '../errors/index.js';
import type { SessionRepository, SessionWithItems } from '../repositories/sessionRepository.js';
import type { ScenarioSelector } from './scenarioSelector.js';
import { createTrainingService } from './trainingService.js';

const STARTED_AT = new Date('2026-11-15T10:00:00.000Z');
const SESSION_ID = '0b9f6c1e-52a7-4c3d-8e1f-7a6b5c4d3e2f';
const USER_ID = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const IDS = [
  '00000000-0000-4000-8000-000000000003',
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
];

function makeScenario(id: string): Scenario {
  return {
    id,
    subject: `Subject ${id}`,
    senderName: 'Sender',
    senderAddress: 'sender@example.test',
    replyTo: null,
    body: 'Body',
    displayedLinks: [],
    isPhishing: true,
    indicators: ['urgent_language'],
    difficulty: 'hard',
    explanation: 'ANSWER-KEY-EXPLANATION',
    createdById: 'd2b7f4c1-9a3e-4c5d-a1f8-6b0e2c7d4a19',
    createdAt: STARTED_AT,
    updatedAt: STARTED_AT,
    deletedAt: null,
  };
}

/** What the repository returns: the session with full scenarios, answer key included. */
function storedSession(userId: string, scenarioIds: string[]): SessionWithItems {
  return {
    id: SESSION_ID,
    userId,
    status: 'created',
    scenarioCount: scenarioIds.length,
    correctCount: null,
    score: null,
    startedAt: STARTED_AT,
    completedAt: null,
    items: scenarioIds.map((scenarioId, index) => ({
      id: `10000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      sessionId: SESSION_ID,
      scenarioId,
      position: index + 1,
      scenario: makeScenario(scenarioId),
      answer: null,
    })),
  };
}

function setup(selected: string[] = IDS) {
  const select = vi.fn<ScenarioSelector['select']>(async () => selected);
  const createSession = vi.fn<SessionRepository['createSession']>(async (userId, scenarioIds) =>
    storedSession(userId, scenarioIds),
  );
  const service = createTrainingService({ selector: { select }, sessions: { createSession } });
  return { service, select, createSession };
}

describe('trainingService.startSession', () => {
  it('stores a session for the caller with the selected scenarios in the selected order', async () => {
    const { service, createSession } = setup();

    const session = await service.startSession(USER_ID);

    expect(createSession).toHaveBeenCalledExactlyOnceWith(USER_ID, IDS);
    expect(session.id).toBe(SESSION_ID);
    expect(session.startedAt).toBe('2026-11-15T10:00:00.000Z');
    expect(session.scenarios.map((scenario) => scenario.id)).toEqual(IDS);
  });

  it('leaves the count to the selector when none is given (default 10)', async () => {
    const { service, select } = setup();

    await service.startSession(USER_ID);

    expect(select).toHaveBeenCalledExactlyOnceWith({ count: undefined, difficulty: undefined });
  });

  it('passes the requested count and difficulty to the selector', async () => {
    const { service, select } = setup();

    await service.startSession(USER_ID, { scenarioCount: 3, difficulty: 'hard' });

    expect(select).toHaveBeenCalledExactlyOnceWith({ count: 3, difficulty: 'hard' });
  });

  it('returns the scenarios without the answer key (AC-08.4)', async () => {
    const { service } = setup();

    const session = await service.startSession(USER_ID);

    expect(Object.keys(session).sort()).toEqual(['id', 'scenarios', 'startedAt']);
    expect(JSON.stringify(session)).not.toMatch(
      /isPhishing|indicators|explanation|ANSWER-KEY|urgent_language|difficulty|userId/,
    );
  });

  it('creates no session when the selection fails with 422 (AC-08.5)', async () => {
    const { service, select, createSession } = setup();
    select.mockRejectedValue(new UnprocessableEntityError('Not enough scenarios'));

    await expect(service.startSession(USER_ID, { scenarioCount: 20 })).rejects.toBeInstanceOf(
      UnprocessableEntityError,
    );
    expect(createSession).not.toHaveBeenCalled();
  });
});
