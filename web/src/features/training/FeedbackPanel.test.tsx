import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FeedbackPanel } from './FeedbackPanel';
import type { AnswerFeedback, ScenarioAnswer } from './trainingSession';

const FEEDBACK: AnswerFeedback = {
  correct: true,
  correctVerdict: 'phishing',
  correctIndicators: [
    'mismatched_reply_to',
    'sender_domain_mismatch',
    'urgent_language',
    'suspicious_link',
  ],
  missedIndicators: ['mismatched_reply_to'],
  explanation:
    'The bank writes from northwindbank.example.com. The sender, the reply-to address and the link target all use other domains.',
  pointsAwarded: 1,
};

function setup(
  overrides: Partial<ScenarioAnswer> = {},
  feedback: Partial<AnswerFeedback> = {},
  last = false,
) {
  const onNext = vi.fn();
  const answer: ScenarioAnswer = {
    verdict: 'phishing',
    flaggedIndicators: ['sender_domain_mismatch', 'urgent_language', 'suspicious_link'],
    feedback: { ...FEEDBACK, ...feedback },
    ...overrides,
  };
  render(<FeedbackPanel answer={answer} last={last} onNext={onNext} />);
  return { onNext, panel: screen.getByRole('region') };
}

describe('FeedbackPanel (SCR-05, AC-10.6, FR-34)', () => {
  afterEach(() => {
    delete (window as { __xss?: boolean }).__xss;
  });

  it('says Correct with the correct verdict and the points, by word and not by colour', () => {
    const { panel } = setup();

    expect(panel).toHaveAccessibleName('Correct');
    const banner = within(panel).getByRole('status');
    expect(within(banner).getByRole('heading', { level: 2, name: 'Correct' })).toBeVisible();
    expect(banner).toHaveTextContent('This message is phishing.');
    expect(banner).toHaveTextContent('+1 point');
    expect(screen.getByText('Your verdict').nextElementSibling).toHaveTextContent('Phishing');
    expect(screen.getByText('Correct verdict').nextElementSibling).toHaveTextContent('Phishing');
  });

  it('says Not correct and names the correct verdict after a wrong answer', () => {
    const { panel } = setup(
      { verdict: 'phishing', flaggedIndicators: ['urgent_language'] },
      {
        correct: false,
        correctVerdict: 'legitimate',
        correctIndicators: [],
        missedIndicators: [],
        pointsAwarded: 0,
      },
    );

    expect(panel).toHaveAccessibleName('Not correct');
    const banner = within(panel).getByRole('status');
    expect(banner).toHaveTextContent('This message is legitimate.');
    expect(banner).toHaveTextContent('0 points');
    expect(banner).not.toHaveTextContent('+0');
    expect(screen.getByText('Your verdict').nextElementSibling).toHaveTextContent('Phishing');
    expect(screen.getByText('Correct verdict').nextElementSibling).toHaveTextContent('Legitimate');
  });

  it('lists every red flag of the message with name, description and spotted or missed', () => {
    setup();

    expect(
      screen.getByRole('heading', { level: 3, name: /Red flags in this message/ }),
    ).toHaveTextContent('Red flags in this message – you spotted 3 of 4');
    const rows = within(screen.getByRole('list')).getAllByRole('listitem');
    // Vocabulary order, whatever order the API answers in.
    expect(rows.map((row) => row.textContent)).toEqual([
      'Sender address does not matchYou spotted itThe sender address comes from a different domain than the organisation the message claims to be from.',
      'Urgent or threatening languageYou spotted itThe message pushes you to act immediately or threatens a penalty, so that you do not stop to think.',
      'Suspicious linkYou spotted itA link leads to a different or look-alike address than the one its text or the sender suggests.',
      'Reply goes to a different addressYou missed itYour reply would be delivered to another address than the one the message appears to come from.',
    ]);
    expect(rows.map((row) => row.dataset.flag)).toEqual([
      'spotted',
      'spotted',
      'spotted',
      'missed',
    ]);
  });

  it('marks every red flag as missed when the learner ticked none', () => {
    setup(
      { flaggedIndicators: [] },
      {
        missedIndicators: FEEDBACK.correctIndicators,
        correctIndicators: FEEDBACK.correctIndicators,
      },
    );

    expect(screen.getAllByText('You missed it')).toHaveLength(4);
    expect(screen.queryByText('You spotted it')).not.toBeInTheDocument();
    expect(screen.getByText(/you spotted 0 of 4/)).toBeInTheDocument();
  });

  it('does not list a red flag the learner ticked that the message does not have', () => {
    setup(
      { flaggedIndicators: ['generic_greeting', 'sender_domain_mismatch'] },
      { correctIndicators: ['sender_domain_mismatch'], missedIndicators: [] },
    );

    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.queryByText('Generic greeting')).not.toBeInTheDocument();
  });

  it('says that a message without indicators has no red flags', () => {
    setup(
      { verdict: 'legitimate', flaggedIndicators: [] },
      { correctVerdict: 'legitimate', correctIndicators: undefined, missedIndicators: undefined },
    );

    expect(screen.getByText('This message has no red flags.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.queryByText(/you spotted/)).not.toBeInTheDocument();
  });

  it('shows the explanation as text and never as markup (FR-20)', () => {
    const hostile =
      '<img src="x" onerror="window.__xss = true"><a href="https://phish.example.org/">x</a>';
    const { panel } = setup({}, { explanation: hostile });

    expect(
      screen.getByRole('heading', { level: 3, name: 'Why' }).nextElementSibling,
    ).toHaveTextContent(hostile);
    expect(panel.querySelectorAll('img, a, script')).toHaveLength(0);
    expect((window as { __xss?: boolean }).__xss).toBeUndefined();
  });

  it('receives focus when it opens and ends with the Next scenario button', () => {
    const { onNext, panel } = setup();

    expect(panel).toHaveFocus();
    const buttons = within(panel).getAllByRole('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveAccessibleName('Next scenario');
    // Last element of the panel: the next stop of the Tab key.
    expect(panel.lastElementChild).toBe(buttons[0]);

    fireEvent.click(buttons[0] as HTMLElement);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('reads See results on the last scenario', () => {
    const { onNext } = setup({}, {}, true);

    expect(screen.queryByRole('button', { name: 'Next scenario' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'See results' }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
