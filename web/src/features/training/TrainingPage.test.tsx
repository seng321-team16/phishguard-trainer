import type { Schemas } from '@phishguard/contract';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { ROUTES } from '../../routes';
import {
  jsonResponse,
  LEARNER,
  mockApi,
  problemResponse,
  renderWithProviders,
} from '../../test/helpers';
import { ScenarioMessage } from './ScenarioMessage';
import { SessionProgress } from './SessionProgress';
import type { AnswerFeedback, ScenarioPublic, Session } from './trainingSession';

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

const SESSION_ID = '33333333-3333-4333-8333-333333333333';
const ANSWERS = `POST /sessions/${SESSION_ID}/answers`;
/** SCR-06 completes the session when it opens (T-29); its own tests are in SummaryPage.test.tsx. */
const COMPLETE = `POST /sessions/${SESSION_ID}/complete`;
const RESULT: Schemas['SessionResult'] = {
  sessionId: SESSION_ID,
  completedAt: '2026-11-15T09:40:00.000Z',
  totalScenarios: 1,
  correctCount: 0,
  score: 0,
};

/** Starts a session with these scenarios on SCR-03, which opens SCR-04. */
async function openTraining(
  scenarios: ScenarioPublic[],
  routes: Parameters<typeof mockApi>[1] = {},
) {
  const session: Session = {
    id: SESSION_ID,
    startedAt: '2026-11-15T09:30:00.000Z',
    scenarios,
  };
  const fetchMock = mockApi(LEARNER, {
    'POST /sessions': () => jsonResponse(session, 201),
    ...routes,
  });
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

  it('adds "– answered" while the feedback of the scenario is shown', () => {
    render(<SessionProgress current={3} total={10} answered />);

    expect(
      screen.getByRole('progressbar', { name: 'Scenario 3 of 10 – answered' }),
    ).toBeInTheDocument();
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
    await waitFor(() => expect(document.title).toBe('Training session – PhishGuard Trainer'));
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

describe('TrainingPage verdict and feedback (SCR-04 → SCR-05, AC-10.6)', () => {
  const SECOND: ScenarioPublic = {
    id: '66666666-6666-4666-8666-666666666666',
    subject: 'Team lunch on Friday',
    senderName: 'Deniz Arslan',
    senderAddress: 'deniz.arslan@example.com',
    body: 'We meet at 12:30 in the canteen.',
  };

  const FEEDBACK: AnswerFeedback = {
    correct: true,
    correctVerdict: 'phishing',
    correctIndicators: ['sender_domain_mismatch', 'urgent_language', 'mismatched_reply_to'],
    missedIndicators: ['mismatched_reply_to'],
    explanation: 'The sender and the reply-to address use other domains than the bank.',
    pointsAwarded: 1,
  };

  const CONFLICT_ANSWERED = () =>
    problemResponse(409, 'Conflict', { detail: 'This scenario has already been answered' });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Chooses a verdict, ticks the named red flags and submits. */
  function answer(verdict: 'Phishing' | 'Legitimate', flags: string[] = []) {
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${verdict}`) }));
    for (const name of flags) fireEvent.click(screen.getByRole('checkbox', { name }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit verdict' }));
  }

  function submitCalls(fetchMock: ReturnType<typeof mockApi>) {
    return fetchMock.mock.calls.filter(([input]) => String(input).endsWith('/answers'));
  }

  it('shows the verdict card beside the message', async () => {
    await openTraining([SCENARIO, SECOND]);

    const card = screen.getByRole('region', { name: 'Your verdict' });
    expect(within(card).getAllByRole('radio')).toHaveLength(2);
    expect(within(card).getAllByRole('checkbox')).toHaveLength(9);
    // Second child of the grid: the side column of the layout (T-23).
    expect(card.previousElementSibling).toBe(screen.getByRole('article'));
  });

  it('sends the verdict with the ticked red flags and shows the feedback in place of the card', async () => {
    const { fetchMock, container } = await openTraining([SCENARIO, SECOND], {
      [ANSWERS]: () => jsonResponse(FEEDBACK),
    });

    answer('Phishing', ['Urgent or threatening language', 'Sender address does not match']);

    const panel = await screen.findByRole('region', { name: 'Correct' });
    const calls = submitCalls(fetchMock);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[1]?.method).toBe('POST');
    expect(JSON.parse(String(calls[0]?.[1]?.body))).toEqual({
      scenarioId: SCENARIO.id,
      verdict: 'phishing',
      flaggedIndicators: ['sender_domain_mismatch', 'urgent_language'],
    });

    // Same screen: the message stays, the verdict card is gone, the panel has the focus.
    expect(container.querySelector('[data-screen="SCR-05"]')).toBe(panel);
    expect(screen.getByRole('heading', { level: 1, name: SCENARIO.subject })).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Your verdict' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(panel).toHaveFocus();
    expect(
      screen.getByRole('progressbar', { name: 'Scenario 1 of 2 – answered' }),
    ).toBeInTheDocument();

    expect(within(panel).getByRole('status')).toHaveTextContent('This message is phishing.');
    expect(within(panel).getByText(/you spotted 2 of 3/)).toBeInTheDocument();
    expect(within(panel).getAllByText('You spotted it')).toHaveLength(2);
    const missed = within(panel).getByText('You missed it').closest('li');
    expect(missed).toHaveTextContent('Reply goes to a different address');
    expect(missed).toHaveTextContent(
      'Your reply would be delivered to another address than the one the message appears to come from.',
    );
    expect(within(panel).getByText(FEEDBACK.explanation)).toBeInTheDocument();
  });

  it('opens the next scenario with a fresh verdict card and the focus on its subject', async () => {
    await openTraining([SCENARIO, SECOND], { [ANSWERS]: () => jsonResponse(FEEDBACK) });
    answer('Phishing', ['Suspicious link']);

    fireEvent.click(await screen.findByRole('button', { name: 'Next scenario' }));

    const subject = screen.getByRole('heading', { level: 1, name: SECOND.subject });
    expect(subject).toHaveFocus();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('progressbar', { name: 'Scenario 2 of 2' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Correct' })).not.toBeInTheDocument();
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    for (const box of screen.getAllByRole('checkbox')) expect(box).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Submit verdict' })).toBeDisabled();
  });

  it('reads See results on the last scenario and opens SCR-06', async () => {
    const { container } = await openTraining([SCENARIO], {
      [ANSWERS]: () =>
        jsonResponse({
          ...FEEDBACK,
          correct: false,
          correctVerdict: 'legitimate',
          pointsAwarded: 0,
        }),
      [COMPLETE]: () => jsonResponse(RESULT),
    });
    answer('Phishing');

    expect(await screen.findByRole('region', { name: 'Not correct' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next scenario' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'See results' }));

    await waitFor(() => expect(container.querySelector('[data-screen="SCR-06"]')).not.toBeNull());
  });

  it('keeps the first answer on 409 already answered and goes on with the next scenario', async () => {
    const { fetchMock } = await openTraining([SCENARIO, SECOND], { [ANSWERS]: CONFLICT_ANSWERED });

    answer('Legitimate');

    expect(
      await screen.findByRole('heading', { level: 1, name: SECOND.subject }),
    ).toBeInTheDocument();
    const card = screen.getByRole('region', { name: 'Your verdict' });
    expect(within(card).getByRole('status')).toHaveTextContent(
      'You already answered this scenario. Your first answer is kept. This is the next scenario.',
    );
    expect(screen.getByRole('progressbar', { name: 'Scenario 2 of 2' })).toBeInTheDocument();
    // Nothing is sent again, no feedback is invented and no technical text is shown.
    expect(submitCalls(fetchMock)).toHaveLength(1);
    expect(screen.queryByText(/Conflict|409/)).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit verdict' })).toBeDisabled();
  });

  it('offers the results on 409 already answered for the last scenario', async () => {
    const { container } = await openTraining([SCENARIO], {
      [ANSWERS]: CONFLICT_ANSWERED,
      [COMPLETE]: () => jsonResponse(RESULT),
    });

    answer('Phishing');

    expect(
      await screen.findByText('You already answered this scenario. Your first answer is kept.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'See results' }));
    await waitFor(() => expect(container.querySelector('[data-screen="SCR-06"]')).not.toBeNull());
  });

  it('links to the score history on 409 session completed', async () => {
    await openTraining([SCENARIO, SECOND], {
      [ANSWERS]: () =>
        problemResponse(409, 'Conflict', { detail: 'This session has already been completed' }),
    });

    answer('Phishing');

    expect(await screen.findByText(/This session is already completed/)).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Your verdict' })).getByRole('status'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View score history' })).toHaveAttribute(
      'href',
      ROUTES.history,
    );
    expect(screen.getByRole('heading', { level: 1, name: SCENARIO.subject })).toBeVisible();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('keeps the choice after a failed request so that it can be submitted again', async () => {
    let attempts = 0;
    const { fetchMock } = await openTraining([SCENARIO, SECOND], {
      [ANSWERS]: () => {
        attempts += 1;
        return attempts === 1
          ? problemResponse(500, 'Internal Server Error')
          : jsonResponse(FEEDBACK);
      },
    });

    answer('Phishing', ['Suspicious link']);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong and your verdict was not sent. Submit it again.',
    );
    expect(screen.queryByText(/Internal Server Error|500/)).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Phishing/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Suspicious link' })).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: 'Submit verdict' }));

    expect(await screen.findByRole('region', { name: 'Correct' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(submitCalls(fetchMock)).toHaveLength(2);
  });

  it('shows SCR-11 not found when the session or the scenario does not exist (404)', async () => {
    await openTraining([SCENARIO], { [ANSWERS]: () => problemResponse(404, 'Not Found') });

    answer('Phishing');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'We could not find that page' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to home' })).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });
});
