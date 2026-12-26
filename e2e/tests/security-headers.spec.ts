import { expect, test, type APIResponse } from '@playwright/test';

const API = '/api/v1';

/**
 * NFR-25 / QM-25, web-server part – every response that leaves the stack through nginx
 * carries the four agreed security headers, names no server technology, and allows no
 * foreign origin. (The API part is tested by the integration suite, securityHeaders.test.ts.)
 *
 * The requests are sent without a browser, so the headers are exactly what the server sent.
 */

function expectSecurityHeaders(response: APIResponse, what: string): void {
  const headers = response.headers();

  // 1 Content-Security-Policy: scripts from the own origin only, nothing inline.
  const csp = headers['content-security-policy'] ?? '';
  expect(csp, `${what}: Content-Security-Policy`).toContain("default-src 'self'");
  // Exactly one policy: nginx hides the policy of the API (helmet) on proxied answers and
  // sends its own (T-76, E2E-O2). Two headers would arrive here joined with a comma.
  const scriptSources = csp.match(/script-src[^;,]*/g) ?? [];
  expect(scriptSources.length, `${what}: one Content-Security-Policy`).toBe(1);
  expect(csp, `${what}: frame-ancestors`).toContain("frame-ancestors 'none'");
  for (const source of scriptSources) {
    expect(source, `${what}: no inline or evaluated scripts`).not.toMatch(
      /unsafe-inline|unsafe-eval|\*/,
    );
  }
  // 2 X-Content-Type-Options
  expect(headers['x-content-type-options'], `${what}: X-Content-Type-Options`).toBe('nosniff');
  // 3 Frame protection: X-Frame-Options or CSP frame-ancestors.
  const framed = headers['x-frame-options'] !== undefined || csp.includes('frame-ancestors');
  expect(framed, `${what}: frame protection`).toBe(true);
  // 4 Referrer-Policy
  expect(headers['referrer-policy'], `${what}: Referrer-Policy`).toBe('no-referrer');
  // Strict-Transport-Security, once (ASVS V14.4.5). It takes effect only behind HTTPS.
  expect(headers['strict-transport-security'], `${what}: Strict-Transport-Security`).toMatch(
    /^max-age=\d{8,}(; includeSubDomains)?$/,
  );

  // No technology and no version number.
  expect(headers['x-powered-by'], `${what}: X-Powered-By`).toBeUndefined();
  expect(headers.server ?? '', `${what}: Server header without a version`).not.toMatch(/\d/);
}

test.describe('security headers of the web server (NFR-25)', () => {
  test('the page, a built asset, an unknown path and a proxied API answer carry 4 of 4 headers', async ({
    request,
  }) => {
    const page = await request.get('/login');
    expect(page.status()).toBe(200);
    expectSecurityHeaders(page, 'GET /login');
    // ASVS V14.4.1: the page names its character set.
    expect(page.headers()['content-type']).toBe('text/html; charset=utf-8');

    // The first script of the page: a file under /assets/ with its own nginx location.
    const script = /<script[^>]+src="([^"]+)"/.exec(await page.text())?.[1];
    expect(script, 'script of the built page').toBeTruthy();
    const asset = await request.get(script ?? '/');
    expect(asset.status()).toBe(200);
    expectSecurityHeaders(asset, `GET ${script}`);

    const missing = await request.get('/assets/no-such-file.js');
    expect(missing.status()).toBe(404);
    expectSecurityHeaders(missing, 'GET /assets/no-such-file.js (404)');

    const health = await request.get(`${API}/health`);
    expect(health.status()).toBe(200);
    expectSecurityHeaders(health, `GET ${API}/health`);

    const unauthorized = await request.get(`${API}/me`);
    expect(unauthorized.status()).toBe(401);
    expectSecurityHeaders(unauthorized, `GET ${API}/me (401)`);
  });

  test('every error on the API path is problem+json, also the ones nginx answers itself (NFR-23)', async ({
    request,
  }) => {
    const expectProblem = async (response: APIResponse, status: number, what: string) => {
      expect(response.status(), what).toBe(status);
      expect(response.headers()['content-type'], what).toMatch(/^application\/problem\+json/);
      expect(await response.json(), what).toMatchObject({ status });
      expectSecurityHeaders(response, what);
    };

    // A body over the limit of nginx (100 kB) never reaches the API.
    const tooLarge = await request.post(`${API}/auth/login`, {
      data: { username: 'e2e-nobody', password: 'x'.repeat(150 * 1024) },
    });
    await expectProblem(tooLarge, 413, 'POST login with 150 kB (413)');

    // nginx refuses TRACE and a malformed address before it picks a location.
    const trace = await request.fetch(`${API}/health`, { method: 'TRACE' });
    await expectProblem(trace, 405, `TRACE ${API}/health (405)`);

    const malformed = await request.get(`${API}/health%`);
    await expectProblem(malformed, 400, `GET ${API}/health% (400)`);

    // A path under /api/ outside /api/v1 reaches the API, which has no route for it.
    const outside = await request.get('/api/other');
    await expectProblem(outside, 404, 'GET /api/other (404)');

    // Outside the API path nginx keeps its own pages.
    const missing = await request.get('/assets/no-such-file.js');
    expect(missing.status()).toBe(404);
    expect(missing.headers()['content-type']).toBe('text/html; charset=utf-8');

    const traceOfPage = await request.fetch('/login', { method: 'TRACE' });
    expect(traceOfPage.status()).toBe(405);
    expect(traceOfPage.headers()['content-type']).toBe('text/html; charset=utf-8');
  });

  test('a foreign origin is not allowed (CORS)', async ({ request, baseURL }) => {
    const FOREIGN = 'https://attacker.example.org';
    const foreign = { Origin: FOREIGN };

    /*
     * A browser lets a page read an answer only when Access-Control-Allow-Origin equals the
     * origin of that page, or is `*`. Since T-76 the API sends the header only to its one
     * allowed origin (the web app); a foreign origin gets no allow header at all – the same
     * rule as the integration test of the API (securityHeaders.test.ts, ASVS V14.5.3).
     */
    const expectNotAllowed = (allowed: string | undefined, what: string) => {
      expect(allowed, what).toBeUndefined();
    };

    // The web origin itself is still allowed.
    const own = await request.get(`${API}/health`, { headers: { Origin: baseURL ?? '' } });
    expect(own.headers()['access-control-allow-origin']).toBe(baseURL);

    const simple = await request.get(`${API}/health`, { headers: foreign });
    expectNotAllowed(simple.headers()['access-control-allow-origin'], 'GET health');
    expect(simple.headers()['access-control-allow-credentials']).toBeUndefined();

    const preflight = await request.fetch(`${API}/auth/login`, {
      method: 'OPTIONS',
      headers: {
        ...foreign,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      },
    });
    expectNotAllowed(preflight.headers()['access-control-allow-origin'], 'preflight of login');

    // The static files are not shared with any origin at all.
    const html = await request.get('/login', { headers: foreign });
    expect(html.headers()['access-control-allow-origin']).toBeUndefined();
  });
});
