import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import styles from './FeedbackPanel.module.css';
import { INDICATORS } from './indicators';
import side from './TrainingSide.module.css';
import type { ScenarioAnswer, Verdict } from './trainingSession';

const VERDICT_NAMES: Record<Verdict, string> = { phishing: 'Phishing', legitimate: 'Legitimate' };

/** The verdict as a badge. It always contains the word; the colour is an extra (P5). */
function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return <span className={`${styles.badge} ${styles[verdict]}`}>{VERDICT_NAMES[verdict]}</span>;
}

function pointsText(points: number): ReactNode {
  return (
    <>
      <strong>{points > 0 ? `+${points}` : points}</strong> {points === 1 ? 'point' : 'points'}
    </>
  );
}

interface FeedbackPanelProps {
  /** What the learner sent and the `AnswerFeedback` the API returned for it. */
  answer: ScenarioAnswer;
  /** The last scenario of the session: the button reads *See results*. */
  last?: boolean;
  /** *Next scenario* or *See results* was chosen. */
  onNext: () => void;
}

/**
 * SCR-05 Feedback panel, shown in the place of the verdict card (AC-10.6, FR-34): result
 * banner with the points, the learner's verdict and the correct one, every red flag of the
 * message with its name, its description and the tag *You spotted it* or *You missed it*,
 * the explanation, and the button to go on.
 *
 * The panel lists the red flags the message really has (`correctIndicators`); a flag the
 * learner ticked that is not in the message is not listed. A missed flag carries the red
 * tag next to its description – that is what the learner can do better next time.
 *
 * Explanation and verdicts are rendered as text nodes (FR-20). When the panel opens it
 * receives focus, so the result is read first and Tab leads to the button.
 */
export function FeedbackPanel({ answer, last = false, onNext }: FeedbackPanelProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const { feedback } = answer;

  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  const inMessage = new Set(feedback.correctIndicators ?? []);
  const missed = new Set(feedback.missedIndicators ?? []);
  // Vocabulary order, so that a red flag is always at the same place in the list.
  const flags = INDICATORS.filter((indicator) => inMessage.has(indicator.code));
  const spottedCount = flags.filter((indicator) => !missed.has(indicator.code)).length;

  return (
    <section
      ref={panelRef}
      tabIndex={-1}
      className={`${side.side} ${styles.panel}`}
      aria-labelledby={titleId}
      data-screen="SCR-05"
      data-panel="feedback"
    >
      <div
        className={`${styles.result} ${feedback.correct ? styles.correct : styles.wrong}`}
        role="status"
      >
        <Icon
          name={feedback.correct ? 'success' : 'cross'}
          size="large"
          className={styles.resultIcon}
        />
        <div>
          <h2 id={titleId} className={styles.resultTitle}>
            {feedback.correct ? 'Correct' : 'Not correct'}
          </h2>
          <p>This message is {feedback.correctVerdict}.</p>
        </div>
        <p className={styles.points}>{pointsText(feedback.pointsAwarded)}</p>
      </div>

      <dl className={styles.answerLine}>
        <div>
          <dt>Your verdict</dt>
          <dd>
            <VerdictBadge verdict={answer.verdict} />
          </dd>
        </div>
        <div>
          <dt>Correct verdict</dt>
          <dd>
            <VerdictBadge verdict={feedback.correctVerdict} />
          </dd>
        </div>
      </dl>

      <h3 className={styles.sectionTitle}>
        Red flags in this message
        {flags.length > 0 ? (
          <span className={styles.count}>
            {' '}
            – you spotted {spottedCount} of {flags.length}
          </span>
        ) : null}
      </h3>
      {flags.length > 0 ? (
        <ul className={styles.flags}>
          {flags.map((indicator) => {
            const wasMissed = missed.has(indicator.code);
            return (
              <li key={indicator.code} data-flag={wasMissed ? 'missed' : 'spotted'}>
                <div className={styles.flagHead}>
                  <span className={styles.flagName}>{indicator.name}</span>
                  <span className={`${styles.tag} ${wasMissed ? styles.missed : styles.spotted}`}>
                    <Icon name={wasMissed ? 'cross' : 'success'} />
                    {wasMissed ? 'You missed it' : 'You spotted it'}
                  </span>
                </div>
                <p className={styles.flagDesc}>{indicator.description}</p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={styles.noFlags}>This message has no red flags.</p>
      )}

      <h3 className={styles.sectionTitle}>Why</h3>
      <p className={styles.explanation}>{feedback.explanation}</p>

      <Button variant="primary" block onClick={onNext}>
        {last ? 'See results' : 'Next scenario'}
      </Button>
    </section>
  );
}
