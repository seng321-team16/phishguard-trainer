import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { FeedbackPanel } from '../src/features/training/FeedbackPanel';
import { ScenarioMessage } from '../src/features/training/ScenarioMessage';
import type {
  AnswerFeedback,
  ScenarioPublic,
  Session,
} from '../src/features/training/trainingSession';
import { ROUTES } from '../src/routes';
import { jsonResponse, LEARNER, mockApi, renderWithProviders } from '../src/test/helpers';

/**
 * Escaping of scenario text in the user interface (US-05): TC-22 of `docs/qa/Test-Plan.md`
 * (AC-05.3, FR-20, NFR-24). The API side of the story is
 * `api/test/integration/safety.test.ts`: the API stores and returns markup unchanged, as
 * plain text in JSON, so the user interface is the place where it must not become HTML.
 *
 * What "shown as text" means in these tests, for every payload:
 * - the text is on the page character for character (also `&lt;`, which is not decoded),
 * - the page has exactly the elements it has for a harmless text: none was added,
 * - no element has an event-handler attribute, a `href`, a `src` or a `srcdoc`,
 * - the flag `window.__xss`, which every payload sets when it runs, is still unset.
 *
 * jsdom does not run inline scripts, so the flag alone would prove little. The control test
 * at the end shows that the same checks do fail when a payload is inserted as HTML.
 */

type XssWindow = Window & { __xss?: boolean };

/** The payload of AC-05.3. */
const SCRIPT_PAYLOAD = '<script>alert(1)</script>';

/**
 * NFR-24 asks for at least five payloads. Each one runs `window.__xss = true` (or the
 * `alert(1)` of AC-05.3) in a browser that parses it as HTML.
 */
const PAYLOADS: [string, string][] = [
  ['script element (AC-05.3)', SCRIPT_PAYLOAD],
  ['script element that sets a flag', '<script>window.__xss = true</script>'],
  ['image with onerror', '<img src="x" onerror="window.__xss = true">'],
  ['svg with onload', '<svg onload="window.__xss = true"></svg>'],
  ['anchor with a javascript: target', '<a href="javascript:window.__xss = true">Open</a>'],
  ['iframe with a javascript: source', '<iframe src="javascript:window.__xss = true"></iframe>'],
  ['iframe with srcdoc', '<iframe srcdoc="<script>parent.__xss = true</script>"></iframe>'],
  ['autofocus input with onfocus', '<input autofocus onfocus="window.__xss = true">'],
  ['open details with ontoggle', '<details open ontoggle="window.__xss = true">x</details>'],
  [
    'text that closes the surrounding tags',
    '</p></div></article><script>window.__xss = true</script>',
  ],
  ['attribute break-out', '" onmouseover="window.__xss = true" x="'],
  ['markup that is already escaped', '&lt;img src=x onerror=&quot;window.__xss = true&quot;&gt;'],
  ['style element', '<style>article { display: none }</style>'],
  [
    'form with a javascript: action',
    '<form action="javascript:window.__xss = true"><button>Go</button></form>',
  ],
];

/** Elements that only markup from a scenario could bring into the message. */
const INJECTED_ELEMENTS =
  'script, img, svg, a, iframe, input, details, style, form, button, object, embed, link, meta, base';

const SCENARIO: ScenarioPublic = {
  id: '55555555-5555-4555-8555-555555555555',
  subject: 'Unusual sign-in detected',
  senderName: 'Northwind Bank Customer Service',
  senderAddress: 'support@northwind-bank.account-check.test',
  replyTo: 'northwind.verify@mailbox.test',
  body: 'We detected a sign-in from a device we do not recognise.',
  displayedLinks: [
    {
      label: 'Confirm my identity at northwindbank.example.com',
      target: 'http://northwind-bank.account-check.test/login?session=confirm',
    },
  ],
};

const FEEDBACK: AnswerFeedback = {
  correct: true,
  correctVerdict: 'phishing',
  correctIndicators: ['sender_domain_mismatch'],
  missedIndicators: [],
  explanation: 'The sender uses another domain than the bank.',
  pointsAwarded: 1,
};

const SESSION_ID = '33333333-3333-4333-8333-333333333333';

/** The tag names of every element below `root`, in document order. */
function elementsOf(root: Element): string[] {
  return [...root.querySelectorAll('*')].map((element) => element.tagName);
}

/** Attributes that could run or load something: handlers, link targets and sources. */
function activeAttributesOf(root: Element): string[] {
  return [root, ...root.querySelectorAll('*')].flatMap((element) =>
    element
      .getAttributeNames()
      .filter((name) => /^on|^(?:href|src|srcdoc|action|formaction|style)$/i.test(name))
      .map((name) => `${element.tagName.toLowerCase()}[${name}]`),
  );
}

/** Renders the message card and returns it. */
function renderMessage(overrides: Partial<ScenarioPublic> = {}): HTMLElement {
  const { container } = render(<ScenarioMessage scenario={{ ...SCENARIO, ...overrides }} />);
  return container.querySelector('article') as HTMLElement;
}

/** The elements of the message card for a harmless scenario: the baseline of every test. */
function harmlessElements(overrides: Partial<ScenarioPublic> = {}): string[] {
  const { container, unmount } = render(
    <ScenarioMessage scenario={{ ...SCENARIO, ...overrides }} />,
  );
  const elements = elementsOf(container);
  unmount();
  return elements;
}

/** The assertions that hold for every place a payload is shown in. */
function expectNothingInjected(root: Element): void {
  expect(root.querySelectorAll(INJECTED_ELEMENTS)).toHaveLength(0);
  expect(activeAttributesOf(root)).toEqual([]);
  expect((window as XssWindow).__xss).toBeUndefined();
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (window as XssWindow).__xss;
});

describe('TC-22 scenario text with markup is shown as text and runs nothing (AC-05.3, NFR-24)', () => {
  it('uses the payload of AC-05.3 and at least four more', () => {
    expect(PAYLOADS[0]?.[1]).toBe('<script>alert(1)</script>');
    expect(new Set(PAYLOADS.map(([, payload]) => payload)).size).toBeGreaterThanOrEqual(5);
  });

  describe('scenario body', () => {
    it.each(PAYLOADS)('AC-05.3 shows %s literally', (_name, payload) => {
      const baseline = harmlessElements();
      const alert = vi.spyOn(window, 'alert').mockImplementation(() => undefined);

      const article = renderMessage({ body: payload });

      // The text is on the page character for character, in the one paragraph of the body.
      const text = within(article).getByRole('group', { name: 'Message text' });
      const paragraphs = [...text.querySelectorAll('p')].map((p) => p.textContent);
      expect(paragraphs).toEqual([payload]);
      expect(article.textContent).toContain(payload);
      // No element was added: the card has the same elements as for a harmless body.
      expect(elementsOf(article.parentElement as Element)).toEqual(baseline);
      expectNothingInjected(article);
      expect(alert).not.toHaveBeenCalled();
    });

    it('AC-05.3 writes the markup into the page escaped, not as tags', () => {
      const article = renderMessage({ body: SCRIPT_PAYLOAD });

      expect(article.innerHTML).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(article.innerHTML).not.toContain('<script');
    });

    it('AC-05.3 shows every payload of a long body, one paragraph each', () => {
      const body = PAYLOADS.map(([, payload]) => payload).join('\n\n');

      const article = renderMessage({ body });

      const paragraphs = [...article.querySelectorAll('p')].map((p) => p.textContent);
      expect(paragraphs).toEqual(PAYLOADS.map(([, payload]) => payload));
      expectNothingInjected(article);
    });
  });

  describe('every other field of the scenario', () => {
    it.each(PAYLOADS)(
      'AC-05.3 shows %s literally in subject, sender, reply-to and links',
      (_name, payload) => {
        const baseline = harmlessElements();

        const article = renderMessage({
          subject: `Subject ${payload}`,
          senderName: `Name ${payload}`,
          senderAddress: `address ${payload}`,
          replyTo: `reply ${payload}`,
          displayedLinks: [{ label: `label ${payload}`, target: `target ${payload}` }],
        });

        for (const field of ['Subject', 'Name', 'address', 'reply', 'label', 'target']) {
          expect(article.textContent).toContain(`${field} ${payload}`);
        }
        expect(within(article).getByRole('heading', { level: 1 }).textContent).toBe(
          `Subject ${payload}`,
        );
        // The accessible name of the card is the subject: it is text there as well.
        expect(article).toHaveAccessibleName(`Subject ${payload}`);
        expect(elementsOf(article.parentElement as Element)).toEqual(baseline);
        expectNothingInjected(article);
      },
    );

    it.each([
      'javascript:window.__xss = true',
      'data:text/html,<script>window.__xss = true</script>',
      'vbscript:window.__xss = true',
    ])('AC-05.3 shows the link target %s as text that goes nowhere', (target) => {
      const before = window.location.href;

      const article = renderMessage({ displayedLinks: [{ label: 'Open the portal', target }] });

      const shown = within(article).getByText(target);
      fireEvent.click(shown);
      fireEvent.keyDown(shown, { key: 'Enter' });
      fireEvent.click(within(article).getByText('Open the portal'));
      expect(window.location.href).toBe(before);
      expect(within(article).queryAllByRole('link')).toHaveLength(0);
      expectNothingInjected(article);
    });
  });

  describe('feedback of the API (SCR-05)', () => {
    /** Renders the panel for this explanation and returns its container. */
    function renderPanel(explanation: string): HTMLElement {
      return render(
        <FeedbackPanel
          answer={{
            verdict: 'phishing',
            flaggedIndicators: [],
            feedback: { ...FEEDBACK, explanation },
          }}
          onNext={() => undefined}
        />,
      ).container;
    }

    it.each(PAYLOADS)('AC-05.3 shows %s literally in the explanation', (_name, payload) => {
      // The panel has elements of its own (icons, the button): the baseline is the same
      // panel with a harmless explanation.
      const harmless = renderPanel(FEEDBACK.explanation);
      const baseline = { elements: elementsOf(harmless), active: activeAttributesOf(harmless) };

      const container = renderPanel(payload);

      const explanation = [...container.querySelectorAll('p')].at(-1);
      expect(explanation?.textContent).toBe(payload);
      expect(elementsOf(container)).toEqual(baseline.elements);
      expect(activeAttributesOf(container)).toEqual(baseline.active);
      expect(
        container.querySelectorAll('script, img, a, iframe, input, details, style, form'),
      ).toHaveLength(0);
      expect((window as XssWindow).__xss).toBeUndefined();
    });
  });

  describe('in the running page (SCR-04 and SCR-05)', () => {
    const hostile = (payload: string): ScenarioPublic => ({
      ...SCENARIO,
      subject: `Subject ${payload}`,
      senderName: `Name ${payload}`,
      body: payload,
      displayedLinks: [{ label: `label ${payload}`, target: `target ${payload}` }],
    });

    /** Starts a session whose scenario comes from the (fake) API, which opens SCR-04. */
    async function openTraining(scenario: ScenarioPublic, explanation: string) {
      const session: Session = {
        id: SESSION_ID,
        startedAt: '2026-11-15T09:30:00.000Z',
        scenarios: [scenario, { ...SCENARIO, id: '66666666-6666-4666-8666-666666666666' }],
      };
      mockApi(LEARNER, {
        'POST /sessions': () => jsonResponse(session, 201),
        [`POST /sessions/${SESSION_ID}/answers`]: () => jsonResponse({ ...FEEDBACK, explanation }),
      });
      const view = renderWithProviders(<App />, { route: ROUTES.home, signedIn: true });
      fireEvent.click(await screen.findByRole('button', { name: 'Start session' }));
      await screen.findByRole('article');
      return view;
    }

    it.each(PAYLOADS)(
      'AC-05.3 shows %s from the API as text on the training screen',
      async (_name, payload) => {
        const alert = vi.spyOn(window, 'alert').mockImplementation(() => undefined);
        const { container } = await openTraining(hostile(payload), payload);

        const article = screen.getByRole('article');
        expect(within(article).getByRole('group', { name: 'Message text' }).textContent).toContain(
          payload,
        );
        expect(article.textContent).toContain(`Subject ${payload}`);
        expectNothingInjected(article);
        // Outside the message the page has its own links, icons and buttons, but no element
        // that only a payload could have brought.
        expect(container.querySelectorAll('script, iframe, style')).toHaveLength(0);
        expect(alert).not.toHaveBeenCalled();
      },
    );

    it('AC-05.3 shows a hostile explanation as text after the verdict is submitted', async () => {
      const payload = PAYLOADS.map(([, text]) => text).join(' ');
      const { container } = await openTraining(hostile(SCRIPT_PAYLOAD), payload);

      fireEvent.click(screen.getByRole('radio', { name: /^Phishing/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Submit verdict' }));

      const panel = await screen.findByRole('region', { name: 'Correct' });
      expect([...panel.querySelectorAll('p')].at(-1)?.textContent).toBe(payload);
      expect(
        panel.querySelectorAll('script, img, a, iframe, input, details, style, form'),
      ).toHaveLength(0);
      expect(container.querySelectorAll('script, iframe, style')).toHaveLength(0);
      expect((window as XssWindow).__xss).toBeUndefined();
    });

    it('AC-05.3 does not put scenario text into the document title', async () => {
      await openTraining(hostile(SCRIPT_PAYLOAD), 'Harmless.');

      expect(document.title).toBe('Training session – PhishGuard Trainer');
      expect(document.head.querySelectorAll('script')).toHaveLength(0);
    });
  });

  describe('NFR-24 the web code has no way to render raw HTML', () => {
    /** Every source file of the web application as text, by path. */
    const sources = import.meta.glob<string>('../src/**/*.{ts,tsx}', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    const productFiles = Object.entries(sources).filter(
      ([path]) => !/\.test\.tsx?$/.test(path) && !path.includes('/src/test/'),
    );

    /** Ways to turn a string into markup or code. A mention in a comment does not match. */
    const RAW_HTML_SINKS: [string, RegExp][] = [
      ['dangerouslySetInnerHTML', /dangerouslySetInnerHTML\s*[=:]/],
      ['innerHTML or outerHTML assignment', /\.(?:innerHTML|outerHTML)\s*\+?=(?!=)/],
      ['insertAdjacentHTML', /\.insertAdjacentHTML\s*\(/],
      ['document.write', /document\.write(?:ln)?\s*\(/],
      ['createContextualFragment', /createContextualFragment\s*\(/],
      ['DOMParser', /new\s+DOMParser\b/],
      ['srcDoc', /\bsrcDoc\s*[=:]/],
      ['eval', /\beval\s*\(/],
      ['new Function', /new\s+Function\s*\(/],
    ];

    it('reads the source files of the web application', () => {
      const paths = productFiles.map(([path]) => path);

      expect(paths.length).toBeGreaterThan(20);
      expect(paths).toContain('../src/features/training/ScenarioMessage.tsx');
      expect(paths).toContain('../src/features/training/FeedbackPanel.tsx');
    });

    it.each(RAW_HTML_SINKS)('has 0 uses of %s', (_name, pattern) => {
      const uses = productFiles.filter(([, source]) => pattern.test(source)).map(([path]) => path);

      expect(uses).toEqual([]);
    });

    it('would find a use: the patterns match the code they are written for', () => {
      const samples = [
        '<div dangerouslySetInnerHTML={{ __html: body }} />',
        'element.innerHTML = body;',
        'element.insertAdjacentHTML("beforeend", body);',
        'document.write(body);',
        'range.createContextualFragment(body);',
        'new DOMParser().parseFromString(body, "text/html");',
        '<iframe srcDoc={body} />',
        'eval(body);',
        'new Function(body)();',
      ];

      RAW_HTML_SINKS.forEach(([name, pattern], index) => {
        expect(pattern.test(samples[index] as string), name).toBe(true);
      });
      // A comment that only names the property is not a use.
      expect(
        RAW_HTML_SINKS.some(([, pattern]) => pattern.test('there is no `dangerouslySetInnerHTML`')),
      ).toBe(false);
    });
  });

  describe('control: the same payloads are dangerous when they are inserted as HTML', () => {
    it.each(PAYLOADS.filter(([, payload]) => payload.startsWith('<') && !payload.startsWith('</')))(
      'the checks fail for %s inserted with innerHTML',
      (_name, payload) => {
        const host = document.createElement('div');
        // What the application never does: the payload as markup instead of as text.
        host.innerHTML = `<article><p>${payload}</p></article>`;

        const injected =
          host.querySelectorAll(INJECTED_ELEMENTS).length + activeAttributesOf(host).length;
        expect(injected).toBeGreaterThan(0);
        expect(host.querySelector('p')?.textContent).not.toBe(payload);
      },
    );
  });
});
