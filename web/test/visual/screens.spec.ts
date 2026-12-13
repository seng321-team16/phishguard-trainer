/**
 * Visual check of the training screens at the two viewports of D-10 (task T-23):
 * 390×844 (phone) and 1366×768 (laptop).
 *
 * What it checks
 * - NFR-36 / AC-09.3: SCR-03 and SCR-04 do not scroll sideways at either viewport, even
 *   with long words, long addresses and long link targets.
 * - Layout of the prototype: stacked on a phone; on a laptop the screen takes the window
 *   height, only the message text scrolls, and the side column (verdict card and feedback
 *   panel, built by T-25) is 480 px wide beside the message and completely inside the
 *   window without scrolling the page (NFR-09). Until T-25 exists, a stand-in block is
 *   put into the side column to measure it.
 * - NFR-11 / NFR-13: the Tab key reaches every stop in reading order, each stop shows the
 *   3 px focus ring, and the message text can be scrolled with the keyboard.
 *
 * How to run (from the repository root)
 *   npm install --no-save @playwright/test
 *   npx playwright test web/test/visual/screens.spec.ts
 *
 * The script starts its own Vite dev server and answers the API calls itself, so neither
 * the API nor a database is needed. It uses the Chromium that Playwright downloads
 * (`npx playwright install chromium`); if that is missing it falls back to an installed
 * Microsoft Edge or Google Chrome. Set PW_CHANNEL=msedge|chrome to force one.
 *
 * The screenshots are written to web/test/visual/screenshots/ and are not committed.
 * All data is invented; every address uses a reserved domain.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import type { Schemas } from '@phishguard/contract';
import {
  chromium,
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
  type Route,
} from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';

const here = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(here, '..', '..');
const screenshotsDir = path.join(here, 'screenshots');

interface Viewport {
  name: 'phone' | 'laptop';
  width: number;
  height: number;
}

const PHONE: Viewport = { name: 'phone', width: 390, height: 844 };
const LAPTOP: Viewport = { name: 'laptop', width: 1366, height: 768 };

/** Width of the side column on a laptop: 30rem (UI specification, SCR-04 layout). */
const SIDE_WIDTH = 480;
/** Width and offset of the focus ring (tokens `--focus-ring-width`, `--focus-ring-offset`). */
const FOCUS_RING_WIDTH = 3;

/* ---------- Invented data ---------- */

const USER: Schemas['User'] = {
  id: '5b0c6f0e-6d1c-4a55-9f0e-2f4a8f6f1a01',
  username: 'selin.kaya',
  email: 'selin.kaya@example.com',
  role: 'learner',
  createdAt: '2026-11-02T09:00:00Z',
};

const TOKEN: Schemas['TokenResponse'] = {
  accessToken: 'visual-check-token',
  tokenType: 'Bearer',
  expiresIn: 3600,
};

/** A message that is longer than the laptop window and contains words that cannot break. */
const LONG_BODY = [
  'Dear customer,',
  'We noticed a sign-in to your account from a device we do not recognise. For your safety we have limited the account until you confirm your details.',
  `Reference: ${'A1B2C3D4E5'.repeat(12)}`,
  ...Array.from(
    { length: 14 },
    (_unused, index) =>
      `Step ${index + 1}: open the page below, enter your customer number and your password, and confirm the code that we send to your phone. If you do not confirm within 24 hours, the account stays limited.`,
  ),
  'Kind regards,\nNorthwind Bank Customer Service',
].join('\n\n');

const SESSION: Schemas['Session'] = {
  id: '0d6f1e52-3a0b-4c7b-8f35-0c1f5a2b7e10',
  startedAt: '2026-11-15T10:00:00Z',
  scenarios: [
    {
      id: '7a1e9c44-2b6d-4f0a-9a53-6f2f4f0f3c21',
      subject:
        'Unusual sign-in detected – confirm your account today or it will be limited permanently',
      senderName: 'Northwind Bank Customer Service and Account Protection Department',
      senderAddress: 'customer.service.account.protection@northwind-bank-secure-login.example.org',
      replyTo: 'account-protection-team-reply-desk@northwind-bank-helpdesk-support.test',
      body: LONG_BODY,
      displayedLinks: [
        {
          label: 'Confirm my account',
          target:
            'http://northwind-bank.example.org.account-verification-centre.test/confirm/session/8f2c1d9e7b6a5f4e3d2c1b0a?step=1&source=email',
        },
        {
          label: 'https://www.northwind-bank.example.org/help',
          target: 'http://help.northwind-bank-support.test/contact',
        },
      ],
    },
    {
      id: '1c5d7e80-9b3a-4e2f-8d61-3a7b9c0d4e32',
      subject: 'Team lunch on Friday',
      senderName: 'Deniz Arslan',
      senderAddress: 'deniz.arslan@example.com',
      body: 'Hi all,\n\nwe meet at 12:30 in the canteen on Friday.\n\nDeniz',
    },
  ],
};

/* ---------- Server, browser and the mocked API ---------- */

let server: ViteDevServer;
let browser: Browser;
let baseUrl: string;

async function launchBrowser(): Promise<Browser> {
  const channels = process.env.PW_CHANNEL
    ? [process.env.PW_CHANNEL]
    : [undefined, 'msedge', 'chrome'];
  let lastError: unknown;
  for (const channel of channels) {
    try {
      return await chromium.launch(channel ? { channel } : {});
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function json(route: Route, status: number, body: unknown): Promise<void> {
  return route.fulfill({
    status,
    contentType: status < 400 ? 'application/json' : 'application/problem+json',
    body: JSON.stringify(body),
  });
}

/** Answers the three operations that lead to SCR-04; everything else is a 404 problem. */
async function mockApi(context: BrowserContext): Promise<void> {
  await context.route('**/api/v1/**', (route) => {
    const request = route.request();
    const operation = `${request.method()} ${new URL(request.url()).pathname}`;
    switch (operation) {
      case 'POST /api/v1/auth/login':
        return json(route, 200, TOKEN);
      case 'GET /api/v1/me':
        return request.headers().authorization === `Bearer ${TOKEN.accessToken}`
          ? json(route, 200, USER)
          : json(route, 401, { type: 'about:blank', title: 'Unauthorized', status: 401 });
      case 'POST /api/v1/sessions':
        return json(route, 201, SESSION);
      default:
        return json(route, 404, { type: 'about:blank', title: 'Not Found', status: 404 });
    }
  });
}

/** Logs in on SCR-01 and waits for SCR-03. The token lives in memory, so every page logs in. */
async function openHome(viewport: Viewport): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
  });
  await mockApi(context);
  const page = await context.newPage();
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel('Username').fill(USER.username);
  await page.getByLabel('Password').fill('not-a-real-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.locator('[data-screen="SCR-03"]')).toBeAttached();
  return page;
}

/** Starts a session on SCR-03 and waits for SCR-04 with the first (long) scenario. */
async function openTraining(viewport: Viewport): Promise<Page> {
  const page = await openHome(viewport);
  await page.getByRole('button', { name: 'Start session' }).click();
  await expect(page.locator('[data-screen="SCR-04"]')).toBeAttached();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Unusual sign-in');
  return page;
}

/* ---------- Measurements ---------- */

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/** How many pixels the page is wider than the window; 0 means no horizontal scrolling. */
function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

/** How many pixels the page is higher than the window; 0 means the page does not scroll. */
function verticalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
  );
}

async function boxOf(page: Page, selector: string): Promise<Box> {
  return page.locator(selector).evaluate((element) => {
    const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
    return { left, top, right, bottom, width, height };
  });
}

const MESSAGE = '[data-screen="SCR-04"] article';
const MESSAGE_TEXT = '[data-screen="SCR-04"] [aria-label="Message text"]';
const SIDE = '[data-visual="side-stand-in"]';

/**
 * Puts a block into the side column of SCR-04, where T-25 renders the verdict card and the
 * feedback panel. It is higher than any window, so the test also shows that a long panel
 * scrolls inside itself and never moves the page.
 */
async function addSideStandIn(page: Page): Promise<void> {
  await page.locator(MESSAGE).evaluate((message) => {
    const side = document.createElement('section');
    side.dataset.visual = 'side-stand-in';
    side.setAttribute('aria-label', 'Side column (stand-in for the verdict card)');
    side.style.cssText =
      'background: var(--color-surface); border: 1px solid var(--color-border);' +
      'border-radius: var(--radius-lg); padding: var(--space-4);';
    const content = document.createElement('div');
    content.style.height = '1200px';
    content.textContent = 'Verdict card / feedback panel (T-25)';
    side.append(content);
    message.parentElement?.append(side);
  });
}

async function capture(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: path.join(screenshotsDir, `${name}.png`), fullPage: true });
}

/* ---------- Tests ---------- */

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  await mkdir(screenshotsDir, { recursive: true });
  server = await createServer({
    root: webDir,
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 5183, strictPort: false },
  });
  await server.listen();
  const address = server.httpServer?.address();
  if (address === null || address === undefined || typeof address === 'string') {
    throw new Error('The Vite dev server did not report its port');
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
  browser = await launchBrowser();
});

test.afterAll(async () => {
  await browser?.close();
  await server?.close();
});

for (const viewport of [PHONE, LAPTOP]) {
  test.describe(`${viewport.name} ${viewport.width}×${viewport.height}`, () => {
    test('SCR-03 home does not scroll sideways', async () => {
      const page = await openHome(viewport);
      expect(await horizontalOverflow(page)).toBe(0);
      await capture(page, `SCR-03-home-${viewport.name}`);
      await page.context().close();
    });

    test('SCR-04 inbox scenario view does not scroll sideways', async () => {
      const page = await openTraining(viewport);
      expect(await horizontalOverflow(page)).toBe(0);
      const message = await boxOf(page, MESSAGE);
      expect(message.left).toBeGreaterThanOrEqual(0);
      expect(message.right).toBeLessThanOrEqual(viewport.width);
      await capture(page, `SCR-04-inbox-scenario-view-${viewport.name}`);

      await addSideStandIn(page);
      expect(await horizontalOverflow(page)).toBe(0);
      await capture(page, `SCR-04-with-side-column-${viewport.name}`);
      await page.context().close();
    });

    test('every Tab stop shows the focus ring and the message text is reachable', async () => {
      const page = await openTraining(viewport);
      const messageText = page.locator(MESSAGE_TEXT);
      const stops: string[] = [];
      let reachedMessageText = false;

      // The message text is the last stop of the screen. Tab moves there first, so that the
      // next press starts a full round at the top of the page.
      for (let presses = 0; presses < 30; presses += 1) {
        await page.keyboard.press('Tab');
        if (await messageText.evaluate((element) => element === document.activeElement)) break;
      }
      await expect(messageText).toBeFocused();

      for (let presses = 0; presses < 30 && !reachedMessageText; presses += 1) {
        await page.keyboard.press('Tab');
        const stop = await page.evaluate(() => {
          const element = document.activeElement;
          if (element === null || element === document.body) return null;
          const style = getComputedStyle(element);
          const box = element.getBoundingClientRect();
          return {
            name: element.getAttribute('aria-label') ?? element.textContent?.trim() ?? '',
            outlineStyle: style.outlineStyle,
            outlineWidth: Number.parseFloat(style.outlineWidth),
            outlineOffset: Number.parseFloat(style.outlineOffset),
            insideWindow:
              box.left >= 0 && box.right <= window.innerWidth && box.width > 0 && box.height > 0,
          };
        });
        // Between the last and the first stop the focus may rest on the window itself.
        if (stop === null) continue;
        stops.push(stop.name);
        expect(stop.outlineStyle, `focus ring of "${stop.name}"`).toBe('solid');
        expect(stop.outlineWidth, `focus ring of "${stop.name}"`).toBe(FOCUS_RING_WIDTH);
        expect(stop.insideWindow, `"${stop.name}" is inside the window`).toBe(true);
        if (stop.name === 'Message text') {
          reachedMessageText = true;
          // The card clips what lies outside it: the ring must be drawn inside the region.
          expect(stop.outlineOffset).toBe(-FOCUS_RING_WIDTH);
        }
      }

      // Reading order: skip link, header (Home … Log out), then the message text.
      expect(stops[0]).toBe('Skip to main content');
      expect(stops).toContain('Home');
      expect(stops).toContain('Log out');
      expect(stops.at(-1)).toBe('Message text');
      await capture(page, `SCR-04-focus-message-text-${viewport.name}`);
      await page.context().close();
    });
  });
}

test.describe('phone 390×844 layout', () => {
  test('the side column is stacked below the message at full width', async () => {
    const page = await openTraining(PHONE);
    await addSideStandIn(page);
    const message = await boxOf(page, MESSAGE);
    const side = await boxOf(page, SIDE);

    expect(side.top).toBeGreaterThanOrEqual(message.bottom);
    expect(side.left).toBe(message.left);
    expect(side.width).toBe(message.width);
    // The whole message is on the page: nothing scrolls inside the card on a phone.
    const text = await page
      .locator(MESSAGE_TEXT)
      .evaluate((element) => element.scrollHeight - element.clientHeight);
    expect(text).toBe(0);
    await page.context().close();
  });
});

test.describe('laptop 1366×768 layout', () => {
  test('the screen fits the window and only the message text scrolls', async () => {
    const page = await openTraining(LAPTOP);

    expect(await verticalOverflow(page)).toBe(0);
    const message = await boxOf(page, MESSAGE);
    expect(message.bottom).toBeLessThanOrEqual(LAPTOP.height);

    const messageText = page.locator(MESSAGE_TEXT);
    const hidden = await messageText.evaluate(
      (element) => element.scrollHeight - element.clientHeight,
    );
    expect(hidden).toBeGreaterThan(0);

    // Keyboard: the focused message text scrolls with the End key (NFR-11).
    await messageText.focus();
    await page.keyboard.press('End');
    await expect
      .poll(() => messageText.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0);
    expect(await verticalOverflow(page)).toBe(0);
    await page.context().close();
  });

  test('the side column is beside the message and completely inside the window (NFR-09)', async () => {
    const page = await openTraining(LAPTOP);
    await addSideStandIn(page);
    const message = await boxOf(page, MESSAGE);
    const side = await boxOf(page, SIDE);

    // Two columns: message on the left, side column of 480 px on the right, same row.
    expect(side.width).toBe(SIDE_WIDTH);
    expect(side.left).toBeGreaterThan(message.right);
    expect(side.top).toBe(message.top);
    expect(side.bottom).toBe(message.bottom);

    // Visible without scrolling: the column lies inside the window with the page at the top …
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(side.top).toBeGreaterThanOrEqual(0);
    expect(side.right).toBeLessThanOrEqual(LAPTOP.width);
    expect(side.bottom).toBeLessThanOrEqual(LAPTOP.height);
    // … and a panel that is longer than the window scrolls inside itself, never the page.
    expect(await verticalOverflow(page)).toBe(0);
    const overflowY = await page
      .locator(SIDE)
      .evaluate((element) => getComputedStyle(element).overflowY);
    expect(overflowY).toBe('auto');
    await page.context().close();
  });

  test('a low window scrolls the page instead of squeezing the message away', async () => {
    const page = await openTraining({ name: 'laptop', width: 1366, height: 400 });
    const message = await boxOf(page, MESSAGE);
    expect(message.height).toBeGreaterThan(300);
    expect(await verticalOverflow(page)).toBeGreaterThan(0);
    expect(await horizontalOverflow(page)).toBe(0);
    await page.context().close();
  });
});
