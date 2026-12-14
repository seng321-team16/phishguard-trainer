import { describe, expect, it } from 'vitest';
// The API holds the shared constants (T-18). Only this test reads them across the
// workspace border; the app itself never imports API code.
import { INDICATORS as API_INDICATORS } from '../../../../api/src/domain/indicators';
import { INDICATORS } from './indicators';

describe('indicator vocabulary of the web app (FR-26, AC-07.3)', () => {
  it('has the same codes, names and descriptions as the API, in the same order', () => {
    expect(INDICATORS).toEqual(API_INDICATORS);
  });

  it('has nine indicators with unique, non-empty texts', () => {
    expect(INDICATORS).toHaveLength(9);
    expect(new Set(INDICATORS.map((indicator) => indicator.name)).size).toBe(9);
    expect(new Set(INDICATORS.map((indicator) => indicator.description)).size).toBe(9);
    for (const indicator of INDICATORS) {
      expect(indicator.name.trim()).not.toBe('');
      expect(indicator.description.trim()).not.toBe('');
    }
  });
});
