import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { ROUTES } from '../../routes';
import { jsonResponse, LEARNER, mockApi, renderWithProviders } from '../../test/helpers';
import { ScenarioMessage } from './ScenarioMessage';
import { SessionProgress } from './SessionProgress';
import type { ScenarioPublic, Session } from './trainingSession';

const SCENARIO: ScenarioPublic = {
  id: '55555555-5555-4555-8555-555555555555',
  subject: 'Unusual sign-in detected – confirm your account today',
  senderName: 'Northwind Bank Customer Service',
  senderAddress: 'support@northwind-bank.account-check.test',
  replyTo: 'northwind.verify@mailbox.test',
  body: 'We detected a sign-in from a device we do not recognise.\n\nConfirm your identity within 24 hours.\nIf you do not confirm in time, your account will be suspended.',
  displayedLinks: [
    {
      label: 'Confirm my identity at northwindbank.example.com',
      target: 'http://northwind-bank.account-check.test/login?session=confirm',
    },
    {
      label: 'https://northwindbank.example.com/help',
      target: 'https://help.northwind-bank.account-check.test/',
    },
  ],
};

/** Markup that would run or load something if the body were inserted as HTML. */
const HOSTILE =
  '<script>window.__xss = true</script><img src="x" onerror="window.__xss = true"><a href="https://phish.example.org/">Click here</a>';

function message(overrides: Partial<ScenarioPublic> = {}): HTMLElement {
  render(<ScenarioMessage scenario={{ ...SCENARIO, ...overrides }} />);
  return screen.getByRole('article');
}

/** Starts a session with these scenarios on SCR-03, which opens SCR-04. */
async function openTraining(scenarios: ScenarioPublic[]) {
  const session: Session = {
    id: '33333333-3333-4333-8333-333333333333',
    startedAt: '2026-11-15T09:30:00.000Z',
    scenarios,
  };
  const fetchMock = mockApi(LEARNER, { 'POST /sessions': () => jsonResponse(session, 201) });
  const view = renderWithProviders(<App />, { route: ROUTES.home, signedIn: true });
  fireEvent.click(await screen.findByRole('button', { name: 'Start session' }));
  await screen.findByRole('article');
  return { fetchMock, ...view };
}

describe('ScenarioMessage (SCR-04 message card)', () => {
  afterEach(() => {
    delete (window as { __xss?: boolean }).__xss;
  });

  describe('inbox message (AC-09.1)', () => {
    it('shows subject, sender name, sender address, reply-to and body', () => {
      const article = message();

      expect(article).toHaveAccessibleName(SCENARIO.subject);
      expect(screen.getByRole('heading', { level: 1, name: SCENARIO.subject })).toBeVisible();
      expect(screen.getByText('From').nextElementSibling).toHaveTextContent(
        'Northwind Bank Customer Service <support@northwind-bank.account-check.test>',
      );
      expect(screen.getByText('Reply-to').nextElementSibling).toHaveTextContent(
        'northwind.verify@mailbox.test',
      );
      expect(
        screen.getByText('We detected a sign-in from a device we do not recognise.'),
      ).toBeInTheDocument();
    });

    it('keeps the paragraphs and line breaks of the plain-text body', () => {
      message();

      const text = screen.getByRole('group', { name: 'Message text' });
      const paragraphs = [...text.querySelectorAll('p')].map((p) => p.textContent);
      expect(paragraphs).toEqual([
        'We detected a sign-in from a device we do not recognise.',
        'Confirm your identity within 24 hours.\nIf you do not confirm in time, your account will be suspended.',
      ]);
      // Focusable, so that a long message can be scrolled with the keyboard.
      expect(text).toHaveAttribute('tabindex', '0');
    });

    it('leaves out the reply-to row and the link box when the scenario has neither', () => {
      message({ replyTo: undefined, displayedLinks: undefined });

      expect(screen.queryByText('Reply-to')).not.toBeInTheDocument();
      expect(screen.queryByText(/Links in this message/)).not.toBeInTheDocument();
    });
  });

  describe('links (AC-09.2, FR-45, D-10)', () => {
    it('shows every link as its label and its real target in text', () => {
      message();

      const box = screen.getByRole('region', {
        name: 'Links in this message (shown as text, they cannot be opened)',
      });
      const items = within(box).getAllByRole('listitem');
      expect(items).toHaveLength(2);
      expect(items[0]).toHaveTextContent(
        'Link text: Confirm my identity at northwindbank.example.com',
      );
      expect(items[0]).toHaveTextContent(
        'Really goes to: http://northwind-bank.account-check.test/login?session=confirm',
      );
      expect(items[1]).toHaveTextContent('Link text: https://northwindbank.example.com/help');
      expect(items[1]).toHaveTextContent(
        'Really goes to: https://help.northwind-bank.account-check.test/',
      );
    });

    it('renders no anchor and nothing that can be clicked or activated with a key', () => {
      const article = message();

      expect(article.querySelectorAll('a, area, [href]')).toHaveLength(0);
      expect(within(article).queryAllByRole('link')).toHaveLength(0);
      expect(within(article).queryAllByRole('button')).toHaveLength(0);
      expect(
        article.querySelectorAll('button, input, form, [onclick], [role="link"]'),
      ).toHaveLength(0);
      // The only focusable element is the scroll region of the message text.
      expect([...article.querySelectorAll('[tabindex]')]).toEqual([
        screen.getByRole('group', { name: 'Message text' }),
      ]);
    });

    it('goes nowhere when a link label or target is clicked', () => {
      message();
      const before = window.location.href;

      fireEvent.click(screen.getByText('Confirm my identity at northwindbank.example.com'));
      fireEvent.click(
        screen.getByText('http://northwind-bank.account-check.test/login?session=confirm'),
      );

      expect(window.location.href).toBe(before);
    });
  });

  describe('markup in scenario content (FR-20)', () => {
    it('shows script tags in the body as text and does not execute them', () => {
      const article = message({ body: `Hello\n\n${HOSTILE}` });

      expect(screen.getByText(HOSTILE)).toBeInTheDocument();
      expect(article.querySelectorAll('script, img, a')).toHaveLength(0);
      expect((window as { __xss?: boolean }).__xss).toBeUndefined();
    });

    it('shows markup in every other scenario field as text as well', () => {
      const article = message({
        subject: `Subject ${HOSTILE}`,
        senderName: `Name ${HOSTILE}`,
        senderAddress: `address ${HOSTILE}`,
        replyTo: `reply ${HOSTILE}`,
        displayedLinks: [{ label: `label ${HOSTILE}`, target: 'javascript:window.__xss = true' }],
      });

      expect(article.querySelectorAll('script, img, a, [href]')).toHaveLength(0);
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(`Subject ${HOSTILE}`);
      expect(screen.getByText(`label ${HOSTILE}`)).toBeInTheDocument();
      fireEvent.click(screen.getByText('javascript:window.__xss = true'));
      expect((window as { __xss?: boolean }).__xss).toBeUndefined();
    });
  });
});

describe('SessionProgress', () => {
  it('says "Scenario 3 of 10" and mirrors it in the bar', () => {
    render(<SessionProgress current={3} total={10} />);

    const bar = screen.getByRole('progressbar', { name: 'Scenario 3 of 10' });
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuenow', '3');
    expect(bar).toHaveAttribute('aria-valuemax', '10');
    expect(bar.firstElementChild).toHaveStyle({ width: '30%' });
  });
});

describe('TrainingPage (SCR-04)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete (window as { __xss?: boolean }).__xss;
  });

  it('shows the first scenario of the started session with its progress', async () => {
    const second: ScenarioPublic = { ...SCENARIO, id: '66666666-6666-4666-8666-666666666666' };
    const { container, fetchMock } = await openTraining([SCENARIO, second]);

    expect(container.querySelector('[data-screen="SCR-04"]')).not.toBeNull();
    expect(screen.getByRole('progressbar', { name: 'Scenario 1 of 2' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: SCENARIO.subject })).toBeVisible();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(document.title).toBe('Training session – PhishGuard Trainer');
    // login, getCurrentUser, startSession: the screen loads nothing itself.
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('renders a hostile scenario of the API as text inside the page', async () => {
    await openTraining([{ ...SCENARIO, body: HOSTILE }]);

    const article = screen.getByRole('article');
    expect(within(article).getByText(HOSTILE)).toBeInTheDocument();
    expect(article.querySelectorAll('script, img, a')).toHaveLength(0);
    expect((window as { __xss?: boolean }).__xss).toBeUndefined();
  });

  it('opens SCR-03 when no session is running', async () => {
    mockApi(LEARNER);

    renderWithProviders(<App />, { route: ROUTES.training, signedIn: true });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome back, selin.kaya' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });
});
