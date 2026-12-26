import { describe, expect, it } from 'vitest';
import {
  JWT_SECRET_MIN_LENGTH,
  loadConfig,
  loadServerConfig,
  PLACEHOLDER_PREFIX,
} from './config.js';

const GOOD_SECRET = 'unit-test-secret-not-used-anywhere-else';
const EXAMPLE_SECRET = 'change-me-to-a-long-random-value';

describe('loadConfig', () => {
  it('applies defaults when nothing is set', () => {
    const config = loadConfig({});

    expect(config.PORT).toBe(3000);
    expect(config.NODE_ENV).toBe('development');
    expect(config.LOGIN_RATE_LIMIT_PER_MINUTE).toBe(5);
  });

  it('coerces numeric variables', () => {
    expect(loadConfig({ PORT: '4000' }).PORT).toBe(4000);
  });

  it('rejects an invalid port and names the variable', () => {
    expect(() => loadConfig({ PORT: 'not-a-port' })).toThrow(/PORT/);
  });

  it('does not leak the rejected value', () => {
    expect(() => loadConfig({ JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
    expect(() => loadConfig({ JWT_SECRET: 'short' })).not.toThrow(/short/);
  });

  describe('JWT_SECRET (ASVS V3.5.3, DEV-01, TD-12)', () => {
    it('accepts a long random value', () => {
      expect(loadConfig({ JWT_SECRET: GOOD_SECRET }).JWT_SECRET).toBe(GOOD_SECRET);
    });

    it('refuses the example value of .env.example and does not repeat it', () => {
      // Long enough on its own: it is refused because it is the published example.
      expect(EXAMPLE_SECRET.length).toBeGreaterThanOrEqual(JWT_SECRET_MIN_LENGTH);

      expect(() => loadConfig({ JWT_SECRET: EXAMPLE_SECRET })).toThrow(
        /JWT_SECRET.*\.env\.example/,
      );
      expect(() => loadConfig({ JWT_SECRET: EXAMPLE_SECRET })).not.toThrow(
        /to-a-long-random-value/,
      );
    });

    it('refuses every value that still starts with the placeholder text', () => {
      const edited = `${PLACEHOLDER_PREFIX}-${'x'.repeat(40)}`;

      expect(() => loadConfig({ JWT_SECRET: edited })).toThrow(/JWT_SECRET/);
    });

    it('refuses a key below the minimum length and accepts the minimum length', () => {
      const tooShort = 'k'.repeat(JWT_SECRET_MIN_LENGTH - 1);
      const shortest = 'k'.repeat(JWT_SECRET_MIN_LENGTH);

      expect(() => loadConfig({ JWT_SECRET: tooShort })).toThrow(/JWT_SECRET: must be at least/);
      expect(() => loadConfig({ JWT_SECRET: tooShort })).not.toThrow(/kkkk/);
      expect(loadConfig({ JWT_SECRET: shortest }).JWT_SECRET).toBe(shortest);
    });
  });
});

describe('loadServerConfig', () => {
  it('returns the configuration when the signing key is set', () => {
    const config = loadServerConfig({ JWT_SECRET: GOOD_SECRET, PORT: '4000' });

    expect(config.JWT_SECRET).toBe(GOOD_SECRET);
    expect(config.PORT).toBe(4000);
  });

  it('refuses to start without a signing key and names the variable', () => {
    expect(() => loadServerConfig({})).toThrow(/JWT_SECRET: is not set/);
    expect(() => loadServerConfig({ JWT_SECRET: '' })).toThrow(/JWT_SECRET/);
  });

  it('refuses to start with the example signing key', () => {
    expect(() => loadServerConfig({ JWT_SECRET: EXAMPLE_SECRET })).toThrow(/JWT_SECRET/);
  });
});
