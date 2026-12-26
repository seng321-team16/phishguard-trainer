import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';

/**
 * Security headers and CORS of the API (NFR-25, QM-25, FR-19; API part, T-74). The web
 * server part of NFR-25 is checked by the end-to-end tests (T-47).
 *
 * QM-25 counts four required headers on every response: `Content-Security-Policy`,
 * `X-Content-Type-Options: nosniff`, frame protection (`X-Frame-Options` or the CSP
 * directive `frame-ancestors`) and `Referrer-Policy`. `X-Powered-By` must be absent and a
 * foreign origin must not be allowed.
 *
 * The app is the shipped one: `createApp()` with its default router. The four requests below
 * are answered before any service is called (liveness probe, missing token, contract
 * violation, unknown path), so the file needs no database and no signing key.
 */

const API = '/api/v1';
const WEB_ORIGIN = 'https://web.example.test';
const FOREIGN_ORIGIN = 'https://evil.example.org';

interface Probe {
  name: string;
  status: number;
  send: (app: Express) => request.Test;
}

/** One response of each kind: a success, and errors from three different layers. */
const PROBES: Probe[] = [
  {
    name: 'a success (GET /health)',
    status: 200,
    send: (app) => request(app).get(`${API}/health`),
  },
  {
    name: 'a refusal of the authentication middleware (GET /me without a token)',
    status: 401,
    send: (app) => request(app).get(`${API}/me`),
  },
  {
    name: 'a refusal of the contract validator (POST /auth/register with an empty body)',
    status: 400,
    send: (app) => request(app).post(`${API}/auth/register`).send({}),
  },
  {
    name: 'an unknown path (GET /no-such-resource)',
    status: 404,
    send: (app) => request(app).get(`${API}/no-such-resource`),
  },
];

describe('security headers and CORS of the shipped app (NFR-25)', () => {
  let app: Express;

  beforeAll(() => {
    app = createApp({ logger: { error: vi.fn() }, corsOrigin: WEB_ORIGIN });
  });

  // `%s` prints the name as it is; `$name` would quote and shorten it in the reports.
  const named = PROBES.map((probe) => [probe.name, probe] as const);

  describe.each(named)('%s', (_name, { status, send }) => {
    it('carries the four required headers (QM-25: 4 of 4)', async () => {
      const response = await send(app);

      expect(response.status).toBe(status);
      const csp = response.headers['content-security-policy'] as string | undefined;
      // 1. Content-Security-Policy
      expect(csp).toBeDefined();
      // 2. X-Content-Type-Options
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      // 3. Frame protection: the header or the CSP directive.
      const frameHeader = response.headers['x-frame-options'] as string | undefined;
      expect(
        (frameHeader !== undefined && /^(DENY|SAMEORIGIN)$/i.test(frameHeader)) ||
          /frame-ancestors\s+('self'|'none')/.test(csp ?? ''),
      ).toBe(true);
      // 4. Referrer-Policy
      expect(response.headers['referrer-policy']).toBeDefined();
    });

    it('carries Strict-Transport-Security with a lifetime of at least one year (ASVS V14.4.5)', async () => {
      const response = await send(app);

      const hsts = response.headers['strict-transport-security'] as string | undefined;
      const maxAge = Number(/max-age=(\d+)/.exec(hsts ?? '')?.[1] ?? 0);
      expect(maxAge).toBeGreaterThanOrEqual(31_536_000);
    });

    it('declares a JSON content type with the character set UTF-8 (ASVS V14.4.1)', async () => {
      const response = await send(app);

      expect(response.headers['content-type']).toMatch(
        /^application\/(problem\+)?json; charset=utf-8$/,
      );
    });

    it('forbids caching of the answer (Cache-Control: no-store)', async () => {
      const response = await send(app);

      expect(response.headers['cache-control']).toBe('no-store');
    });

    it('does not reveal the server technology', async () => {
      const response = await send(app);

      expect(response.headers['x-powered-by']).toBeUndefined();
      expect(response.headers.server).toBeUndefined();
    });

    it('does not allow a foreign origin', async () => {
      const response = await send(app).set('Origin', FOREIGN_ORIGIN);

      expect(response.status).toBe(status);
      // A foreign origin gets no allow header at all (ASVS V14.5.3): not its own origin,
      // not `*`, not `null`, and not the name of the web origin either.
      expect(response.headers['access-control-allow-origin']).toBeUndefined();
      expect(response.headers['access-control-allow-credentials']).toBeUndefined();
    });
  });

  it('allows the web origin', async () => {
    const response = await request(app).get(`${API}/health`).set('Origin', WEB_ORIGIN);

    expect(response.headers['access-control-allow-origin']).toBe(WEB_ORIGIN);
  });

  it('answers the preflight of a foreign origin without allowing it', async () => {
    const response = await request(app)
      .options(`${API}/auth/login`)
      .set('Origin', FOREIGN_ORIGIN)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
