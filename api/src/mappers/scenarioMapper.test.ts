import type { Scenario } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { toScenarioPublic } from './scenarioMapper.js';

const CREATED_AT = new Date('2026-11-15T10:00:00.000Z');

/** A stored scenario with every column filled, answer key included. */
function makeScenario(overrides: Partial<Scenario> = {}): Scenario {
  return {
    id: '3f6c7a52-1b8e-4d0b-9a3e-2f9d7c1a5b10',
    subject: 'Your account will be closed today',
    senderName: 'Example Bank Support',
    senderAddress: 'support@examp1e-bank.test',
    replyTo: 'helpdesk@other-domain.test',
    body: 'Dear customer, confirm your password within 2 hours.',
    displayedLinks: [{ label: 'Confirm now', target: 'http://login.examp1e-bank.test/confirm' }],
    isPhishing: true,
    indicators: ['sender_domain_mismatch', 'urgent_language', 'credential_request'],
    difficulty: 'easy',
    explanation: 'ANSWER-KEY-EXPLANATION: the sender domain is misspelled.',
    createdById: 'd2b7f4c1-9a3e-4c5d-a1f8-6b0e2c7d4a19',
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    deletedAt: null,
    ...overrides,
  };
}

/** The complete list of properties a learner may receive (`ScenarioPublic`). */
const PUBLIC_FIELDS = [
  'body',
  'displayedLinks',
  'id',
  'replyTo',
  'senderAddress',
  'senderName',
  'subject',
];

describe('toScenarioPublic', () => {
  it('copies the public fields of the scenario', () => {
    expect(toScenarioPublic(makeScenario())).toEqual({
      id: '3f6c7a52-1b8e-4d0b-9a3e-2f9d7c1a5b10',
      subject: 'Your account will be closed today',
      senderName: 'Example Bank Support',
      senderAddress: 'support@examp1e-bank.test',
      replyTo: 'helpdesk@other-domain.test',
      body: 'Dear customer, confirm your password within 2 hours.',
      displayedLinks: [{ label: 'Confirm now', target: 'http://login.examp1e-bank.test/confirm' }],
    });
  });

  it.each(['isPhishing', 'indicators', 'explanation'])(
    'has no answer-key field %s (AC-08.4)',
    (field) => {
      expect(toScenarioPublic(makeScenario())).not.toHaveProperty(field);
    },
  );

  it.each(['difficulty', 'createdById', 'createdBy', 'createdAt', 'updatedAt', 'deletedAt'])(
    'has no internal field %s',
    (field) => {
      expect(toScenarioPublic(makeScenario())).not.toHaveProperty(field);
    },
  );

  it('returns exactly the ScenarioPublic properties and nothing else', () => {
    expect(Object.keys(toScenarioPublic(makeScenario())).sort()).toEqual(PUBLIC_FIELDS);
  });

  it('keeps the answer key out of the serialised JSON for both verdicts', () => {
    for (const isPhishing of [true, false]) {
      const json = JSON.stringify(toScenarioPublic(makeScenario({ isPhishing })));

      expect(json).not.toContain('isPhishing');
      expect(json).not.toContain('indicators');
      expect(json).not.toContain('explanation');
      expect(json).not.toContain('ANSWER-KEY-EXPLANATION');
      expect(json).not.toContain('urgent_language');
    }
  });

  it('does not pass on a column that is added to the table later', () => {
    // Stands for a future column: the mapper is an allow-list, so it is not copied.
    const scenario = { ...makeScenario(), hint: 'look at the sender', answerKey: { a: 1 } };

    const dto = toScenarioPublic(scenario);

    expect(Object.keys(dto).sort()).toEqual(PUBLIC_FIELDS);
  });

  it('leaves replyTo out when the scenario has none', () => {
    const dto = toScenarioPublic(makeScenario({ replyTo: null }));

    expect(dto).not.toHaveProperty('replyTo');
  });

  it('returns an empty link list for a scenario without links', () => {
    expect(toScenarioPublic(makeScenario({ displayedLinks: [] })).displayedLinks).toEqual([]);
  });

  it('rebuilds each link from label and target only', () => {
    const dto = toScenarioPublic(
      makeScenario({
        displayedLinks: [
          { label: 'Open', target: 'http://portal.example.test/open', isMalicious: true },
        ],
      }),
    );

    expect(dto.displayedLinks).toEqual([
      { label: 'Open', target: 'http://portal.example.test/open' },
    ]);
  });

  it.each([
    ['null', null],
    ['a text', 'not-a-list'],
    ['an object', { label: 'x', target: 'y' }],
  ])('returns no links when the column holds %s instead of a list', (_name, value) => {
    expect(toScenarioPublic(makeScenario({ displayedLinks: value })).displayedLinks).toEqual([]);
  });

  it('drops link entries that are not a label and target pair of texts', () => {
    const dto = toScenarioPublic(
      makeScenario({
        displayedLinks: [
          null,
          'text',
          ['label', 'target'],
          { label: 'no target' },
          { label: 1, target: 'http://a.example.test' },
          { label: 'Good', target: 'http://good.example.test' },
        ],
      }),
    );

    expect(dto.displayedLinks).toEqual([{ label: 'Good', target: 'http://good.example.test' }]);
  });

  it('does not change the stored scenario', () => {
    const scenario = makeScenario();
    const before = structuredClone(scenario);

    toScenarioPublic(scenario);

    expect(scenario).toEqual(before);
  });
});
