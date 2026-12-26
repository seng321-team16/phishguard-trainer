import type { Schemas } from '@phishguard/contract';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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
import type { AnswerFeedback, ScenarioPublic, Session } from './trainingSession';

const SESSION_ID = '33333333-3333-4333-8333-333333333333';
const ANSWERS = `POST /sessions/${SESSION_ID}/answers`;
const COMPLETE = `POST /sessions/${SESSION_ID}/complete`;

const PAYROLL: ScenarioPublic = {
  id: '55555555-5555-4555-8555-555555555555',
  subject: 'Updated payroll details required',
  senderName: 'Payroll Team',
  senderAddress: 'payroll@hr-portal.account-check.test',
  body: 'Please confirm your bank details today.',
};

const TIMETABLE: ScenarioPublic = {
  id: '66666666-6666-4666-8666-666666666666',
  subject: 'Timetable change for week 12',
  senderName: 'Student Office',
  senderAddress: 'office@university.example.org',
  body: 'The lecture on Tuesday moves to room B204.',
};

const LUNCH: ScenarioPublic = {
  id: '77777777-7777-4777-8777-777777777777',
  subject: 'Team lunch on Friday',
  senderName: 'Deniz Arslan',
  senderAddress: 'deniz.arslan@example.com',
  body: 'We meet at 12:30 in the canteen.',
};

/** Answer key the fake API uses for the feedback of each scenario. */
const KEY = {
  [PAYROLL.id]: {
    verdict: 'phishing',
    explanation: 'The sender domain is not the domain of the payroll team.',
  },
  [TIMETABLE.id]: {
    verdict: 'legitimate',
    explanation: 'The message comes from the student office and asks for nothing.',
  },
  [LUNCH.id]: { verdict: 'legitimate', explanation: 'A plain invitation from a colleague.' },
} satisfies Record<string, { verdict: Schemas['Verdict']; explanation: string }>;

function keyOf(scenarioId: string) {
  const key = (KEY as Record<string, (typeof KEY)[string] | undefined>)[scenarioId];
  if (!key) throw new Error(`No answer key for scenario ${scenarioId}`);
  return key;
}

function result(totalScenarios: number, correctCount: number): Schemas['SessionResult'] {
  return {
    sessionId: SESSION_ID,
    completedAt: '2026-11-15T09:40:00.000Z',
    totalScenarios,
    correctCount,
    score: Math.round((correctCount / totalScenarios) * 100),
  };
}

/** `submitAnswer` of the fake API: compares the verdict with `KEY`. */
function feedbackFor(init: RequestInit | undefined): Response {
  const request = JSON.parse(String(init?.body)) as Schemas['AnswerRequest'];
  const key = keyOf(request.scenarioId);
  const correct = request.verdict === key.verdict;
  const feedback: AnswerFeedback = {
    correct,
    correctVerdict: key.verdict,
    correctIndicators: [],
    missedIndicators: [],
    explanation: key.explanation,
    pointsAwarded: correct ? 1 : 0,
  };
  return jsonResponse(feedback);
}

type Routes = Parameters<typeof mockApi>[1];

/** Starts a session on SCR-03 and answers every scenario with the given verdicts on SCR-04. */
async function playSession(
  scenarios: ScenarioPublic[],
  verdicts: ('Phishing' | 'Legitimate')[],
  routes: Routes = {},
) {
  const session: Session = { id: SESSION_ID, startedAt: '2026-11-15T09:30:00.000Z', scenarios };
  const fetchMock = mockApi(LEARNER, {
    'POST /sessions': () => jsonResponse(session, 201),
    [ANSWERS]: feedbackFor,
    ...routes,
  });
  const view = renderWithProviders(<App />, { route: ROUTES.home, signedIn: true });
  fireEvent.click(await screen.findByRole('button', { name: 'Start session' }));

  for (const [index, verdict] of verdicts.entries()) {
    await screen.findByRole('heading', { level: 1, name: scenarios[index]?.subject });
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${verdict}`) }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit verdict' }));
    const last = index === scenarios.length - 1;
    fireEvent.click(
      await screen.findByRole('button', { name: last ? 'See results' : 'Next scenario' }),
    );
  }
  return { fetchMock, ...view };
}

function completeCalls(fetchMock: ReturnType<typeof mockApi>) {
  return fetchMock.mock.calls.filter(([input]) => String(input).endsWith('/complete'));
}

describe('SummaryPage (SCR-06)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('completes the session after the last scenario and shows score and correct count (AC-12.1)', async () => {
    const { fetchMock, container } = await playSession(
      [PAYROLL, TIMETABLE, LUNCH],
      ['Legitimate', 'Phishing', 'Legitimate'],
      { [COMPLETE]: () => jsonResponse(result(3, 1)) },
    );

    const title = await screen.findByRole('heading', { level: 1, name: 'Session complete' });
    // The result is read first.
    expect(title).toHaveFocus();
    expect(container.querySelector('[data-screen="SCR-06"]')).not.toBeNull();
    await waitFor(() => expect(document.title).toBe('Session complete – PhishGuard Trainer'));

    const score = screen.getByRole('region', { name: 'Your score' });
    expect(score).toHaveTextContent('33 / 100');
    expect(within(score).getByText('1 of 3 correct')).toBeInTheDocument();
    expect(within(score).getByText('2 scenarios to look at again.')).toBeInTheDocument();

    // Sent once, with the token and without a body.
    const calls = completeCalls(fetchMock);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[1]?.method).toBe('POST');
    expect(calls[0]?.[1]?.body).toBeUndefined();
  });

  it('lists every wrongly answered scenario with both verdicts and its explanation', async () => {
    await playSession([PAYROLL, TIMETABLE, LUNCH], ['Legitimate', 'Phishing', 'Legitimate'], {
      [COMPLETE]: () => jsonResponse(result(3, 1)),
    });

    const card = await screen.findByRole('region', { name: 'Scenarios you got wrong' });
    const items = within(card).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    const [first, second] = items as [HTMLElement, HTMLElement];

    expect(first).toHaveTextContent(PAYROLL.subject);
    expect(within(first).getByText('Your verdict').nextElementSibling).toHaveTextContent(
      'Legitimate',
    );
    expect(within(first).getByText('Correct verdict').nextElementSibling).toHaveTextContent(
      'Phishing',
    );
    expect(within(first).getByText(keyOf(PAYROLL.id).explanation)).toBeInTheDocument();

    expect(second).toHaveTextContent(TIMETABLE.subject);
    expect(within(second).getByText('Your verdict').nextElementSibling).toHaveTextContent(
      'Phishing',
    );
    expect(within(second).getByText(keyOf(TIMETABLE.id).explanation)).toBeInTheDocument();

    // The scenario that was answered correctly is not listed.
    expect(within(card).queryByText(LUNCH.subject)).not.toBeInTheDocument();
    expect(within(card).queryByText(/Nothing was missed/)).not.toBeInTheDocument();
  });

  it('says that nothing was missed when every verdict was correct (AC-12.2)', async () => {
    await playSession([PAYROLL, LUNCH], ['Phishing', 'Legitimate'], {
      [COMPLETE]: () => jsonResponse(result(2, 2)),
    });

    const card = await screen.findByRole('region', { name: 'Scenarios you got wrong' });
    expect(card).toHaveTextContent('You got every scenario right. Nothing was missed.');
    expect(within(card).queryByRole('listitem')).not.toBeInTheDocument();
    const score = screen.getByRole('region', { name: 'Your score' });
    expect(score).toHaveTextContent('100 / 100');
    expect(score).toHaveTextContent('2 of 2 correct');
    expect(score).toHaveTextContent('No scenarios to look at again.');
  });

  it('renders markup in subject and explanation as text (FR-20)', async () => {
    const hostile = '<img src="x" onerror="window.__xss = true"><b>bold</b>';
    await playSession([{ ...PAYROLL, subject: hostile }], ['Legitimate'], {
      [ANSWERS]: () =>
        jsonResponse({
          correct: false,
          correctVerdict: 'phishing',
          explanation: hostile,
          pointsAwarded: 0,
        }),
      [COMPLETE]: () => jsonResponse(result(1, 0)),
    });

    const card = await screen.findByRole('region', { name: 'Scenarios you got wrong' });
    expect(within(card).getAllByText(hostile)).toHaveLength(2);
    expect(card.querySelector('img, b')).toBeNull();
    expect((window as { __xss?: boolean }).__xss).toBeUndefined();
    expect(screen.getByRole('region', { name: 'Your score' })).toHaveTextContent(
      '1 scenario to look at again.',
    );
  });

  it('offers a new session and the history', async () => {
    await playSession([LUNCH], ['Legitimate'], { [COMPLETE]: () => jsonResponse(result(1, 1)) });

    await screen.findByRole('heading', { level: 1, name: 'Session complete' });
    expect(screen.getByRole('link', { name: 'View history' })).toHaveAttribute(
      'href',
      ROUTES.history,
    );
    const again = screen.getByRole('link', { name: 'Start another session' });
    expect(again).toHaveAttribute('href', ROUTES.home);

    fireEvent.click(again);

    expect(await screen.findByRole('button', { name: 'Start session' })).toBeInTheDocument();
  });

  it('opens the history from the summary', async () => {
    await playSession([LUNCH], ['Legitimate'], { [COMPLETE]: () => jsonResponse(result(1, 1)) });

    fireEvent.click(await screen.findByRole('link', { name: 'View history' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Score history' }),
    ).toBeInTheDocument();
  });

  it('says so when a wrong answer cannot be listed because its feedback was never received', async () => {
    // 409 "already answered" on the only scenario: no feedback is known in this tab.
    const session: Session = {
      id: SESSION_ID,
      startedAt: '2026-11-15T09:30:00.000Z',
      scenarios: [PAYROLL],
    };
    mockApi(LEARNER, {
      'POST /sessions': () => jsonResponse(session, 201),
      [ANSWERS]: () =>
        problemResponse(409, 'Conflict', { detail: 'This scenario has already been answered' }),
      [COMPLETE]: () => jsonResponse(result(1, 0)),
    });
    renderWithProviders(<App />, { route: ROUTES.home, signedIn: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Start session' }));
    await screen.findByRole('article');
    fireEvent.click(screen.getByRole('radio', { name: /^Phishing/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit verdict' }));
    fireEvent.click(await screen.findByRole('button', { name: 'See results' }));

    const card = await screen.findByRole('region', { name: 'Scenarios you got wrong' });
    expect(card).toHaveTextContent(
      '1 scenario was answered wrongly before, so the details cannot be shown here.',
    );
    expect(within(card).queryByRole('listitem')).not.toBeInTheDocument();
    expect(within(card).queryByText(/Nothing was missed/)).not.toBeInTheDocument();
  });

  it('opens SCR-03 when there is no session to complete', async () => {
    const fetchMock = mockApi(LEARNER);

    renderWithProviders(<App />, { route: ROUTES.summary, signedIn: true });

    expect(await screen.findByRole('button', { name: 'Start session' })).toBeInTheDocument();
    expect(completeCalls(fetchMock)).toHaveLength(0);
  });

  it('opens the score history on 409 already completed', async () => {
    await playSession([LUNCH], ['Legitimate'], {
      [COMPLETE]: () =>
        problemResponse(409, 'Conflict', { detail: 'This session has already been completed' }),
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Score history' }),
    ).toBeInTheDocument();
  });

  it('shows the first unanswered scenario again on 409 unanswered scenarios', async () => {
    // The first scenario is answered elsewhere (409), so no answer for it is known here.
    let submits = 0;
    const session: Session = {
      id: SESSION_ID,
      startedAt: '2026-11-15T09:30:00.000Z',
      scenarios: [PAYROLL, LUNCH],
    };
    mockApi(LEARNER, {
      'POST /sessions': () => jsonResponse(session, 201),
      [ANSWERS]: (init) => {
        submits += 1;
        return submits === 1
          ? problemResponse(409, 'Conflict', { detail: 'This scenario has already been answered' })
          : feedbackFor(init);
      },
      [COMPLETE]: () =>
        problemResponse(409, 'Conflict', {
          detail: 'This session cannot be completed because unanswered scenarios remain',
        }),
    });
    renderWithProviders(<App />, { route: ROUTES.home, signedIn: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Start session' }));
    await screen.findByRole('heading', { level: 1, name: PAYROLL.subject });
    fireEvent.click(screen.getByRole('radio', { name: /^Phishing/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit verdict' }));
    await screen.findByRole('heading', { level: 1, name: LUNCH.subject });
    fireEvent.click(screen.getByRole('radio', { name: /^Legitimate/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit verdict' }));
    fireEvent.click(await screen.findByRole('button', { name: 'See results' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: PAYROLL.subject }),
    ).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Scenario 1 of 2' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Session complete' })).not.toBeInTheDocument();
  });

  it('shows SCR-11 not found when the session does not exist (404)', async () => {
    await playSession([LUNCH], ['Legitimate'], {
      [COMPLETE]: () => problemResponse(404, 'Not Found'),
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'We could not find that page' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to home' })).toBeInTheDocument();
  });

  it('offers Retry after a failure and shows the result when the retry works', async () => {
    let attempts = 0;
    const { fetchMock } = await playSession([LUNCH], ['Legitimate'], {
      [COMPLETE]: () => {
        attempts += 1;
        return attempts === 1
          ? problemResponse(500, 'Internal Server Error')
          : jsonResponse(result(1, 1));
      },
    });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Something went wrong');
    expect(screen.queryByText(/Internal Server Error|500/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Session results' })).toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Session complete' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(completeCalls(fetchMock)).toHaveLength(2);
  });
});
