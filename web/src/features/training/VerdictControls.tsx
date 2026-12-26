import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { INDICATORS, type IndicatorCode } from './indicators';
import side from './TrainingSide.module.css';
import type { Verdict, VerdictChoice } from './trainingSession';
import styles from './VerdictControls.module.css';

/** The two verdicts. *Phishing* is listed first on every scenario, both cards look the same. */
const VERDICTS: readonly { value: Verdict; title: string; hint: string }[] = [
  { value: 'phishing', title: 'Phishing', hint: 'A trick to get something from me' },
  { value: 'legitimate', title: 'Legitimate', hint: 'A genuine, harmless message' },
];

interface VerdictControlsProps {
  /** Called once with the choice when the learner submits. */
  onSubmit: (choice: VerdictChoice) => void;
  /** The answer is on its way: every control is locked so that it cannot be sent twice. */
  submitting?: boolean;
  /** A message that belongs to the card, shown above the question (for example after a 409). */
  notice?: ReactNode;
}

/**
 * Verdict card of SCR-04 (AC-10.6): one radio group *Phishing* / *Legitimate*, the optional
 * checklist of the nine red flags and *Submit verdict*.
 *
 * Only native controls: Tab moves between the groups, the arrow keys change the verdict,
 * Space ticks a red flag and Enter submits (NFR-11). Each checkbox is tied to its
 * description, so a screen reader reads it even while the disclosure is closed.
 */
export function VerdictControls({ onSubmit, submitting = false, notice }: VerdictControlsProps) {
  const id = useId();
  const titleId = `${id}-title`;
  const hintId = `${id}-hint`;
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [flagged, setFlagged] = useState<ReadonlySet<IndicatorCode>>(new Set());

  function toggle(code: IndicatorCode, checked: boolean) {
    setFlagged((current) => {
      const next = new Set(current);
      if (checked) next.add(code);
      else next.delete(code);
      return next;
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (verdict === null || submitting) return;
    onSubmit({
      verdict,
      // Contract order, each code at most once.
      flaggedIndicators: INDICATORS.map((indicator) => indicator.code).filter((code) =>
        flagged.has(code),
      ),
    });
  }

  return (
    <section className={side.side} aria-labelledby={titleId} data-panel="verdict">
      <h2 id={titleId} className={side.title}>
        Your verdict
      </h2>
      {notice}
      <form className={styles.form} onSubmit={handleSubmit}>
        <fieldset disabled={submitting}>
          <legend className={styles.legend}>Is this message phishing or legitimate?</legend>
          <div className={styles.choices}>
            {VERDICTS.map((option) => (
              <label key={option.value} className={styles.choice}>
                <input
                  type="radio"
                  name={`${id}-verdict`}
                  value={option.value}
                  checked={verdict === option.value}
                  onChange={() => setVerdict(option.value)}
                />
                {/* The title is direct text of this span: one level less, same picture. */}
                <span className={styles.choiceTitle}>
                  {option.title}
                  <span className={styles.choiceHint}>{option.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset disabled={submitting}>
          <legend className={styles.legend}>
            Which red flags do you see? <span className={styles.optional}>(optional)</span>
          </legend>
          <ul>
            {INDICATORS.map((indicator) => (
              <li key={indicator.code}>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    name="flaggedIndicators"
                    value={indicator.code}
                    aria-describedby={`${id}-desc-${indicator.code}`}
                    checked={flagged.has(indicator.code)}
                    onChange={(event) => toggle(indicator.code, event.target.checked)}
                  />
                  <span>{indicator.name}</span>
                </label>
              </li>
            ))}
          </ul>
          <details className={styles.help}>
            <summary>What do the red flags mean?</summary>
            <dl>
              {INDICATORS.map((indicator) => (
                <div key={indicator.code}>
                  <dt>{indicator.name}</dt>
                  <dd id={`${id}-desc-${indicator.code}`}>{indicator.description}</dd>
                </div>
              ))}
            </dl>
          </details>
        </fieldset>
        <div className={styles.actions}>
          <Button
            type="submit"
            variant="primary"
            block
            disabled={verdict === null || submitting}
            aria-describedby={verdict === null ? hintId : undefined}
          >
            {submitting ? 'Submitting…' : 'Submit verdict'}
          </Button>
          {verdict === null ? (
            <p id={hintId} className={styles.hint}>
              Choose Phishing or Legitimate first.
            </p>
          ) : null}
        </div>
      </form>
    </section>
  );
}
