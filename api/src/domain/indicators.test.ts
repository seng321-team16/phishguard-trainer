import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INDICATORS, INDICATOR_CODES, findIndicator, isIndicatorCode } from './indicators.js';

const CONTRACT_URL = new URL('../../openapi.yaml', import.meta.url);

/**
 * Reads the block-style `enum` list of one named schema from the contract text.
 * The api workspace has no YAML parser dependency, and the enum is a plain list, so a small
 * line reader is enough. It throws when the schema or its enum is not found, so a change of the
 * contract layout cannot make the comparison pass silently.
 */
function readSchemaEnum(yamlText: string, schemaName: string): string[] {
  const lines = yamlText.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `${schemaName}:`);
  if (start === -1) {
    throw new Error(`Schema ${schemaName} not found in the contract`);
  }
  const indentOf = (line: string): number => line.length - line.trimStart().length;
  const schemaIndent = indentOf(lines[start] ?? '');

  const values: string[] = [];
  let inEnum = false;
  for (const line of lines.slice(start + 1)) {
    const text = line.trim();
    if (text === '' || text.startsWith('#')) continue;
    if (indentOf(line) <= schemaIndent) break; // next schema
    if (text === 'enum:') {
      inEnum = true;
    } else if (inEnum && text.startsWith('- ')) {
      values.push(
        text
          .slice(2)
          .replace(/\s+#.*$/, '')
          .replace(/^(['"])(.*)\1$/, '$2')
          .trim(),
      );
    } else if (inEnum) {
      break; // end of the enum list
    }
  }
  if (values.length === 0) {
    throw new Error(`Schema ${schemaName} has no enum list in the contract`);
  }
  return values;
}

/** Codes that are on one side only; both lists are empty when the two sides agree. */
function diffCodes(
  contractCodes: readonly string[],
  sharedCodes: readonly string[],
): { onlyInContract: string[]; onlyInCode: string[] } {
  return {
    onlyInContract: contractCodes.filter((code) => !sharedCodes.includes(code)),
    onlyInCode: sharedCodes.filter((code) => !contractCodes.includes(code)),
  };
}

const contractText = readFileSync(CONTRACT_URL, 'utf8');
const contractCodes = readSchemaEnum(contractText, 'IndicatorCode');

describe('indicator vocabulary and the contract (AC-07.1, D-13)', () => {
  it('holds exactly the codes of the IndicatorCode enum in api/openapi.yaml', () => {
    expect(diffCodes(contractCodes, INDICATOR_CODES)).toEqual({
      onlyInContract: [],
      onlyInCode: [],
    });
    expect(INDICATOR_CODES).toEqual(contractCodes);
  });

  it('holds nine codes and no code twice', () => {
    expect(INDICATOR_CODES).toHaveLength(9);
    expect(new Set(INDICATOR_CODES).size).toBe(INDICATOR_CODES.length);
  });

  it('detects a code that is only in the contract', () => {
    const changedContract = contractText.replace(
      '        - mismatched_reply_to',
      '        - mismatched_reply_to\n        - fake_invoice',
    );
    const changedCodes = readSchemaEnum(changedContract, 'IndicatorCode');

    expect(changedCodes).toHaveLength(contractCodes.length + 1);
    expect(diffCodes(changedCodes, INDICATOR_CODES)).toEqual({
      onlyInContract: ['fake_invoice'],
      onlyInCode: [],
    });
  });

  it('detects a code that is only in the code', () => {
    expect(diffCodes(contractCodes, [...INDICATOR_CODES, 'fake_invoice'])).toEqual({
      onlyInContract: [],
      onlyInCode: ['fake_invoice'],
    });
  });

  it('fails loudly when the schema or its enum cannot be read', () => {
    expect(() => readSchemaEnum(contractText, 'NoSuchSchema')).toThrow(/NoSuchSchema/);
    expect(() =>
      readSchemaEnum('    IndicatorCode:\n      type: string\n', 'IndicatorCode'),
    ).toThrow(/no enum/);
  });
});

describe('indicator texts (AC-07.2)', () => {
  it('gives every code a non-empty name and description', () => {
    for (const indicator of INDICATORS) {
      expect(indicator.name.trim(), indicator.code).not.toBe('');
      expect(indicator.description.trim(), indicator.code).not.toBe('');
    }
  });

  it('has no two codes with the same name or description', () => {
    const normalise = (text: string): string => text.trim().toLowerCase();
    const names = INDICATORS.map((indicator) => normalise(indicator.name));
    const descriptions = INDICATORS.map((indicator) => normalise(indicator.description));

    expect(new Set(names).size).toBe(INDICATORS.length);
    expect(new Set(descriptions).size).toBe(INDICATORS.length);
  });

  it('keeps every description at 25 words or fewer', () => {
    for (const indicator of INDICATORS) {
      const words = indicator.description.trim().split(/\s+/).length;
      expect(words, indicator.code).toBeLessThanOrEqual(25);
    }
  });
});

describe('indicator lookups', () => {
  it('accepts known codes and rejects everything else', () => {
    expect(isIndicatorCode('suspicious_link')).toBe(true);
    expect(isIndicatorCode('fake_invoice')).toBe(false);
    expect(isIndicatorCode('')).toBe(false);
    expect(isIndicatorCode(undefined)).toBe(false);
    expect(isIndicatorCode(7)).toBe(false);
  });

  it('finds the indicator of a code', () => {
    expect(findIndicator('urgent_language')?.name).toBe('Urgent or threatening language');
    expect(findIndicator('fake_invoice')).toBeUndefined();
  });
});
