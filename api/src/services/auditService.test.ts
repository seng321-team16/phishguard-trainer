import type { Scenario } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import type { ScenarioData } from '../repositories/scenarioRepository.js';
import { AUDITED_FIELDS, changedFields, createAuditService, fieldsSet } from './auditService.js';

const ADMIN_ID = 'd2b7f4c1-9a3e-4c5d-a1f8-6b0e2c7d4a19';
const SCENARIO_ID = '10000000-0000-4000-8000-000000000001';

const fullData: ScenarioData = {
  subject: 'Your account will be closed today',
  senderName: 'Example Bank Support',
  senderAddress: 'support@examp1e-bank.test',
  replyTo: 'helpdesk@other-domain.test',
  body: 'Dear customer, confirm your password within 2 hours.',
  displayedLinks: [
    { label: 'Confirm now', target: 'http://login.examp1e-bank.test/confirm' },
    { label: 'Help', target: 'http://help.examp1e-bank.test' },
  ],
  isPhishing: true,
  indicators: ['sender_domain_mismatch', 'urgent_language'],
  difficulty: 'easy',
  explanation: 'The sender domain is misspelled and the text creates time pressure.',
};

/** Only the required fields. */
const minimalData: ScenarioData = {
  subject: 'Team lunch on Friday',
  senderName: 'Office Team',
  senderAddress: 'office@example.org',
  body: 'We meet at 12:30 in the kitchen.',
  isPhishing: false,
  difficulty: 'medium',
  explanation: 'A normal internal message without any red flag.',
};

/** The row the repository stores for scenario data: empty optional fields, plus the internal columns. */
function stored(data: ScenarioData): Scenario {
  return {
    id: SCENARIO_ID,
    subject: data.subject,
    senderName: data.senderName,
    senderAddress: data.senderAddress,
    replyTo: data.replyTo ?? null,
    body: data.body,
    displayedLinks: data.displayedLinks ?? [],
    isPhishing: data.isPhishing,
    indicators: data.indicators ?? [],
    difficulty: data.difficulty,
    explanation: data.explanation,
    createdById: ADMIN_ID,
    createdAt: new Date('2026-11-15T09:01:00.000Z'),
    updatedAt: new Date('2026-11-15T10:00:00.000Z'),
    deletedAt: null,
  };
}

describe('AUDITED_FIELDS', () => {
  it('are the ten fields of ScenarioInput', () => {
    expect([...AUDITED_FIELDS].sort()).toEqual(Object.keys(fullData).sort());
  });
});

describe('fieldsSet (create event)', () => {
  it('names every field when all are given', () => {
    expect(fieldsSet(fullData)).toEqual([...AUDITED_FIELDS]);
  });

  it('names only the fields that were set', () => {
    expect(fieldsSet(minimalData)).toEqual([
      'subject',
      'senderName',
      'senderAddress',
      'body',
      'isPhishing',
      'difficulty',
      'explanation',
    ]);
  });

  it('counts a field that was set to an empty or false value', () => {
    const fields = fieldsSet({ ...minimalData, displayedLinks: [], indicators: [], replyTo: '' });

    expect(fields).toEqual(expect.arrayContaining(['displayedLinks', 'indicators', 'replyTo']));
    expect(fields).toContain('isPhishing');
  });

  it('skips a field that is present but undefined', () => {
    expect(fieldsSet({ ...minimalData, replyTo: undefined })).not.toContain('replyTo');
  });

  it('returns names only, never a value', () => {
    const text = JSON.stringify(fieldsSet(fullData));

    for (const value of [fullData.subject, fullData.body, fullData.explanation]) {
      expect(text).not.toContain(value);
    }
  });
});

describe('changedFields (update event)', () => {
  it('is empty when the new data equals the stored scenario', () => {
    expect(changedFields(stored(fullData), fullData)).toEqual([]);
    expect(changedFields(stored(minimalData), minimalData)).toEqual([]);
  });

  it.each([
    ['subject', { subject: 'Another subject' }],
    ['senderName', { senderName: 'Somebody Else' }],
    ['senderAddress', { senderAddress: 'other@example.org' }],
    ['replyTo', { replyTo: 'other@example.org' }],
    ['body', { body: 'Another text.' }],
    ['displayedLinks', { displayedLinks: [{ label: 'Open', target: 'http://portal.test' }] }],
    ['isPhishing', { isPhishing: false }],
    ['indicators', { indicators: ['generic_greeting'] }],
    ['difficulty', { difficulty: 'hard' }],
    ['explanation', { explanation: 'Another explanation.' }],
  ] satisfies [string, Partial<ScenarioData>][])(
    'names %s when only that field differs',
    (field, change) => {
      expect(changedFields(stored(fullData), { ...fullData, ...change })).toEqual([field]);
    },
  );

  it('names several changed fields in the order of the contract', () => {
    const data: ScenarioData = {
      ...fullData,
      explanation: 'New.',
      subject: 'New',
      isPhishing: false,
    };

    expect(changedFields(stored(fullData), data)).toEqual(['subject', 'isPhishing', 'explanation']);
  });

  it('names an optional field that the new data leaves out (PUT empties it)', () => {
    expect(changedFields(stored(fullData), { ...minimalData })).toEqual([...AUDITED_FIELDS]);
    expect(changedFields(stored(fullData), { ...fullData, replyTo: undefined })).toEqual([
      'replyTo',
    ]);
  });

  it('names an optional field that was empty and is set now', () => {
    const data: ScenarioData = { ...minimalData, replyTo: 'office@example.org' };

    expect(changedFields(stored(minimalData), data)).toEqual(['replyTo']);
  });

  it('treats a left-out optional field and its empty stored form as equal', () => {
    // Stored: replyTo null, no links, no indicators. New data: the three fields left out or empty.
    expect(changedFields(stored(minimalData), minimalData)).toEqual([]);
    expect(
      changedFields(stored(minimalData), { ...minimalData, displayedLinks: [], indicators: [] }),
    ).toEqual([]);
  });

  it('ignores the order of the indicators (a set of codes)', () => {
    const data: ScenarioData = {
      ...fullData,
      indicators: ['urgent_language', 'sender_domain_mismatch'],
    };

    expect(changedFields(stored(fullData), data)).toEqual([]);
  });

  it('counts a new order of the displayed links as a change', () => {
    const data: ScenarioData = {
      ...fullData,
      displayedLinks: [...(fullData.displayedLinks ?? [])].reverse(),
    };

    expect(changedFields(stored(fullData), data)).toEqual(['displayedLinks']);
  });

  it('compares links by label and target, whatever the key order or extra keys', () => {
    const scenario = stored(fullData);
    scenario.displayedLinks = [
      { target: 'http://login.examp1e-bank.test/confirm', label: 'Confirm now', extra: 'x' },
      { target: 'http://help.examp1e-bank.test', label: 'Help' },
    ];

    expect(changedFields(scenario, fullData)).toEqual([]);
    expect(
      changedFields(scenario, {
        ...fullData,
        displayedLinks: [
          { label: 'Confirm now', target: 'http://login.example.test/other' },
          { label: 'Help', target: 'http://help.examp1e-bank.test' },
        ],
      }),
    ).toEqual(['displayedLinks']);
  });

  it('never names an internal column', () => {
    const later: Scenario = {
      ...stored(fullData),
      updatedAt: new Date('2026-12-01T00:00:00.000Z'),
      deletedAt: new Date('2026-12-01T00:00:00.000Z'),
    };

    expect(changedFields(later, fullData)).toEqual([]);
  });
});

describe('auditService.record', () => {
  it('writes exactly one event with actor, action, scenario and field names', async () => {
    const create = vi.fn().mockResolvedValue(undefined);
    const service = createAuditService({ auditEvents: { create } });

    await expect(
      service.record(ADMIN_ID, 'update', SCENARIO_ID, ['subject', 'difficulty']),
    ).resolves.toBeUndefined();

    expect(create).toHaveBeenCalledExactlyOnceWith({
      actorId: ADMIN_ID,
      scenarioId: SCENARIO_ID,
      action: 'update',
      changedFields: ['subject', 'difficulty'],
    });
  });

  it('writes a delete event with an empty list of fields', async () => {
    const create = vi.fn().mockResolvedValue(undefined);

    await createAuditService({ auditEvents: { create } }).record(
      ADMIN_ID,
      'delete',
      SCENARIO_ID,
      [],
    );

    expect(create).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ action: 'delete', changedFields: [] }),
    );
  });

  it('passes a failed write on, so the surrounding transaction rolls back', async () => {
    const failure = new Error('database unavailable');
    const service = createAuditService({
      auditEvents: { create: vi.fn().mockRejectedValue(failure) },
    });

    await expect(service.record(ADMIN_ID, 'create', SCENARIO_ID, ['subject'])).rejects.toBe(
      failure,
    );
  });

  it('offers no way to read, change or delete an event', () => {
    const service = createAuditService({ auditEvents: { create: vi.fn() } });

    expect(Object.keys(service)).toEqual(['record']);
  });
});
