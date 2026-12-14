import { readFileSync } from 'node:fs';
import type { Schemas } from '@phishguard/contract';
import { Router, type Express } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { INDICATOR_CODES, isIndicatorCode } from '../../src/domain/indicators.js';

/**
 * Checks the seed library `scenarios.json` (US-06, D-09):
 *  - every scenario is a valid `ScenarioInput` of `api/openapi.yaml`;
 *  - the mix is exactly 30 = 18 phishing + 12 legitimate, at least 8 per difficulty;
 *  - the content uses only reserved domains and no real brand (AC-06.3).
 *
 * The contract check sends each scenario through the real request validator of the API
 * (`POST /admin/scenarios` takes a `ScenarioInput`), so the schema is never copied into the test.
 */

type ScenarioInput = Schemas['ScenarioInput'];

const SEED_URL = new URL('./scenarios.json', import.meta.url);
const seedText = readFileSync(SEED_URL, 'utf8');
const scenarios = JSON.parse(seedText) as ScenarioInput[];

/** A short name for assertion messages. */
const nameOf = (scenario: ScenarioInput): string => `"${scenario.subject}"`;

/** Every text of a scenario that a learner or an administrator can read. */
function textsOf(scenario: ScenarioInput): string[] {
  return [
    scenario.subject,
    scenario.senderName,
    scenario.senderAddress,
    scenario.replyTo ?? '',
    scenario.body,
    scenario.explanation,
    ...(scenario.displayedLinks ?? []).flatMap((link) => [link.label ?? '', link.target ?? '']),
  ];
}

/** Domains reserved for documentation and tests; nothing else may appear in a scenario. */
const RESERVED_DOMAIN = /(^|\.)(example\.(com|org|net)|test)$/;

/** File types used in attachment names; `name.pdf` is a file, not a host. */
const FILE_EXTENSIONS: ReadonlySet<string> = new Set(['pdf', 'exe', 'html', 'docm']);

/**
 * Finds everything in a text that looks like a host name: dotted labels that end in a label of
 * two or more letters. The local part of an e-mail address is removed first, so `first.last@`
 * is not mistaken for a host. Attachment file names are skipped by their extension.
 */
function hostsIn(text: string): string[] {
  const withoutLocalParts = text.toLowerCase().replace(/[a-z0-9._%+-]+@/g, ' ');
  const candidates = withoutLocalParts.match(/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/g) ?? [];
  return candidates.filter((candidate) => {
    const lastLabel = candidate.slice(candidate.lastIndexOf('.') + 1);
    return !FILE_EXTENSIONS.has(lastLabel);
  });
}

const domainOf = (address: string): string => address.slice(address.lastIndexOf('@') + 1);

/** Well-known real brands and services. None of them may appear in the seed content. */
const REAL_BRANDS = [
  'paypal',
  'google',
  'gmail',
  'youtube',
  'microsoft',
  'outlook',
  'hotmail',
  'office 365',
  'onedrive',
  'apple',
  'icloud',
  'amazon',
  'netflix',
  'facebook',
  'instagram',
  'whatsapp',
  'twitter',
  'linkedin',
  'tiktok',
  'telegram',
  'dropbox',
  'spotify',
  'ebay',
  'adobe',
  'zoom',
  'slack',
  'github',
  'yahoo',
  'steam',
  'binance',
  'coinbase',
  'docusign',
  'wetransfer',
  'dhl',
  'fedex',
  'ups',
  'visa',
  'mastercard',
  'turkcell',
  'vodafone',
  'garanti',
  'akbank',
  'ziraat',
  'isbank',
  'trendyol',
  'hepsiburada',
];

function brandsIn(text: string): string[] {
  return REAL_BRANDS.filter((brand) => new RegExp(`\\b${brand}\\b`, 'i').test(text));
}

/** Sentences end with `.`, `!` or `?` followed by a space or the end; dots inside domains do not count. */
function sentenceCount(text: string): number {
  return text
    .trim()
    .split(/[.!?]+["')]?(?:\s+|$)/)
    .filter((part) => part.trim() !== '').length;
}

/** The real app with a stub controller: only the contract validator decides. */
function validatorApp(): Express {
  const router = Router();
  router.post('/admin/scenarios', (_req, res) => {
    res.status(201).json({});
  });
  return createApp({ router, validateResponses: false });
}

describe('seed scenarios and the contract (ScenarioInput)', () => {
  it('is a list of objects', () => {
    expect(Array.isArray(scenarios)).toBe(true);
    for (const scenario of scenarios) {
      expect(typeof scenario).toBe('object');
      expect(scenario).not.toBeNull();
    }
  });

  it('accepts every scenario as a ScenarioInput of api/openapi.yaml', async () => {
    const app = validatorApp();
    for (const scenario of scenarios) {
      const response = await request(app).post('/api/v1/admin/scenarios').send(scenario);
      expect(
        { status: response.status, errors: (response.body as { errors?: unknown }).errors },
        nameOf(scenario),
      ).toEqual({ status: 201, errors: undefined });
    }
  });

  it('really validates: a scenario that breaks the contract is rejected', async () => {
    const app = validatorApp();
    const [first] = scenarios;
    expect(first).toBeDefined();

    const unknownField = await request(app)
      .post('/api/v1/admin/scenarios')
      .send({ ...first, attachments: ['file.pdf'] });
    expect(unknownField.status).toBe(400);

    const unknownCode = await request(app)
      .post('/api/v1/admin/scenarios')
      .send({ ...first, indicators: ['fake_invoice'] });
    expect(unknownCode.status).toBe(400);

    const { explanation: _explanation, ...withoutExplanation } = first as ScenarioInput;
    const missingField = await request(app)
      .post('/api/v1/admin/scenarios')
      .send(withoutExplanation);
    expect(missingField.status).toBe(400);
  });
});

describe('seed library mix (D-09)', () => {
  it('has exactly 30 scenarios', () => {
    expect(scenarios).toHaveLength(30);
  });

  it('has 18 phishing and 12 legitimate scenarios', () => {
    expect(scenarios.filter((scenario) => scenario.isPhishing)).toHaveLength(18);
    expect(scenarios.filter((scenario) => !scenario.isPhishing)).toHaveLength(12);
  });

  it('has at least 8 scenarios of each difficulty', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const count = scenarios.filter((scenario) => scenario.difficulty === difficulty).length;
      expect(count, difficulty).toBeGreaterThanOrEqual(8);
    }
  });

  it('has phishing and legitimate scenarios in every difficulty', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const pool = scenarios.filter((scenario) => scenario.difficulty === difficulty);
      expect(
        pool.some((scenario) => scenario.isPhishing),
        difficulty,
      ).toBe(true);
      expect(
        pool.some((scenario) => !scenario.isPhishing),
        difficulty,
      ).toBe(true);
    }
  });

  it('has no subject twice', () => {
    const subjects = scenarios.map((scenario) => scenario.subject.trim().toLowerCase());
    expect(new Set(subjects).size).toBe(subjects.length);
  });
});

describe('seed scenario answer keys', () => {
  it('tags every phishing scenario with at least one known indicator, each at most once', () => {
    for (const scenario of scenarios.filter((item) => item.isPhishing)) {
      const indicators = scenario.indicators ?? [];
      expect(indicators.length, nameOf(scenario)).toBeGreaterThanOrEqual(1);
      expect(new Set(indicators).size, nameOf(scenario)).toBe(indicators.length);
      for (const code of indicators) {
        expect(isIndicatorCode(code), `${nameOf(scenario)}: ${code}`).toBe(true);
      }
    }
  });

  it('gives legitimate scenarios an empty indicator list', () => {
    for (const scenario of scenarios.filter((item) => !item.isPhishing)) {
      expect(scenario.indicators, nameOf(scenario)).toEqual([]);
    }
  });

  it('uses every indicator of the vocabulary at least twice', () => {
    for (const code of INDICATOR_CODES) {
      const uses = scenarios.filter((scenario) => (scenario.indicators ?? []).includes(code));
      expect(uses.length, code).toBeGreaterThanOrEqual(2);
    }
  });

  it('shows the tagged red flag in the message', () => {
    for (const scenario of scenarios) {
      const indicators = scenario.indicators ?? [];
      const links = scenario.displayedLinks ?? [];
      if (indicators.includes('suspicious_link')) {
        expect(links.length, nameOf(scenario)).toBeGreaterThanOrEqual(1);
      }
      if (indicators.includes('mismatched_reply_to')) {
        expect(scenario.replyTo, nameOf(scenario)).toBeDefined();
        expect(domainOf(scenario.replyTo ?? ''), nameOf(scenario)).not.toBe(
          domainOf(scenario.senderAddress),
        );
      }
      if (indicators.includes('unexpected_attachment')) {
        expect(scenario.body, nameOf(scenario)).toMatch(/^Attachment: \S+/m);
      }
    }
  });

  it('keeps legitimate links and reply addresses on the domain of the sender', () => {
    for (const scenario of scenarios.filter((item) => !item.isPhishing)) {
      const senderDomain = domainOf(scenario.senderAddress);
      expect(scenario.replyTo, nameOf(scenario)).toBeUndefined();
      for (const link of scenario.displayedLinks ?? []) {
        expect(link.target, nameOf(scenario)).toBe(link.label);
        expect(hostsIn(link.target ?? ''), nameOf(scenario)).toEqual([senderDomain]);
      }
    }
  });

  it('explains every answer in 2 to 4 sentences', () => {
    for (const scenario of scenarios) {
      const count = sentenceCount(scenario.explanation);
      expect(count, nameOf(scenario)).toBeGreaterThanOrEqual(2);
      expect(count, nameOf(scenario)).toBeLessThanOrEqual(4);
    }
  });
});

describe('seed scenarios are fictional (AC-06.3)', () => {
  it('writes every sender and reply-to address as one address on a reserved domain', () => {
    for (const scenario of scenarios) {
      const addresses = [scenario.senderAddress, scenario.replyTo].filter(
        (address): address is string => address !== undefined,
      );
      for (const address of addresses) {
        expect(address, nameOf(scenario)).toMatch(/^[a-z0-9._-]+@[a-z0-9.-]+$/);
        expect(domainOf(address), nameOf(scenario)).toMatch(RESERVED_DOMAIN);
      }
    }
  });

  it('uses only example.com, example.org, example.net and .test domains in every text', () => {
    let checked = 0;
    for (const scenario of scenarios) {
      for (const host of textsOf(scenario).flatMap(hostsIn)) {
        expect(host, nameOf(scenario)).toMatch(RESERVED_DOMAIN);
        checked += 1;
      }
    }
    // Guards the check itself: the library is full of addresses, so many hosts must be found.
    expect(checked).toBeGreaterThan(60);
  });

  it('gives every link a label and a plain http(s) text target on a reserved domain', () => {
    for (const scenario of scenarios) {
      for (const link of scenario.displayedLinks ?? []) {
        expect((link.label ?? '').trim(), nameOf(scenario)).not.toBe('');
        expect(link.target, nameOf(scenario)).toMatch(/^https?:\/\/[a-z0-9.-]+(\/\S*)?$/);
        expect(hostsIn(link.target ?? '').length, nameOf(scenario)).toBe(1);
      }
    }
  });

  it('contains no markup: bodies are plain text', () => {
    for (const scenario of scenarios) {
      expect(scenario.body, nameOf(scenario)).not.toMatch(/<[a-z!/][^>]*>/i);
      expect(scenario.body, nameOf(scenario)).not.toMatch(/\]\(|href=/i);
    }
  });

  it('names no real brand', () => {
    for (const scenario of scenarios) {
      expect(brandsIn(textsOf(scenario).join('\n')), nameOf(scenario)).toEqual([]);
    }
  });

  it('detects a real brand and a non-reserved domain when one is added', () => {
    expect(brandsIn('Your PayPal account is limited')).toEqual(['paypal']);
    expect(hostsIn('Sign in at login.bank-online.com/session today.')).toEqual([
      'login.bank-online.com',
    ]);
    expect('login.bank-online.com').not.toMatch(RESERVED_DOMAIN);
    expect(hostsIn('From first.last@shop.example.org with Invoice_1.pdf.exe')).toEqual([
      'shop.example.org',
    ]);
    expect('notexample.com').not.toMatch(RESERVED_DOMAIN);
    expect('portal.example.com').toMatch(RESERVED_DOMAIN);
    expect('login-check.test').toMatch(RESERVED_DOMAIN);
  });
});
