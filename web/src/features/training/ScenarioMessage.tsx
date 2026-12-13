import { useEffect, useId, useRef } from 'react';
import styles from './ScenarioMessage.module.css';
import type { ScenarioPublic } from './trainingSession';

/** Paragraphs of a plain-text body: blank lines separate them, single line breaks stay (CSS `pre-wrap`). */
function paragraphsOf(body: string): string[] {
  return body
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .filter((paragraph) => paragraph.trim() !== '');
}

/** First letter of the sender name, for the avatar. Decoration only. */
function initialOf(senderName: string): string {
  return [...senderName.trim()][0]?.toUpperCase() ?? '?';
}

/**
 * One scenario shown like a message in an inbox (SCR-04, FR-44): subject, sender name and
 * address, reply-to when present, body and the links of the message.
 *
 * Everything that comes from the scenario is rendered as a React text node, so markup in
 * it is shown as text and never executed (FR-20); there is no `dangerouslySetInnerHTML`.
 * A link is two lines of text – what it says and where it really goes – with no anchor
 * element and no click or key action (FR-45, D-10).
 */
export function ScenarioMessage({
  scenario,
  focusSubject = false,
}: {
  scenario: ScenarioPublic;
  /** Moves focus to the subject when the message opens: the next scenario after SCR-05. */
  focusSubject?: boolean;
}) {
  const subjectId = useId();
  const subjectRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusSubject) subjectRef.current?.focus();
  }, [focusSubject]);

  const linksTitleId = useId();
  const links = scenario.displayedLinks ?? [];

  return (
    <article className={styles.email} aria-labelledby={subjectId}>
      <header className={styles.head}>
        <h1
          id={subjectId}
          ref={subjectRef}
          tabIndex={focusSubject ? -1 : undefined}
          className={styles.subject}
        >
          {scenario.subject}
        </h1>
        <div className={styles.from}>
          <span className={styles.avatar} aria-hidden="true">
            {initialOf(scenario.senderName)}
          </span>
          <dl className={styles.meta}>
            <div>
              <dt>From</dt>
              <dd>
                <span className={styles.senderName}>{scenario.senderName}</span>{' '}
                <span className={styles.mono}>&lt;{scenario.senderAddress}&gt;</span>
              </dd>
            </div>
            {scenario.replyTo ? (
              <div>
                <dt>Reply-to</dt>
                <dd>
                  <span className={styles.mono}>{scenario.replyTo}</span>
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      </header>
      {/* Focusable, so that a long message can be scrolled with the keyboard (NFR-11). */}
      <div className={styles.scroll} tabIndex={0} role="group" aria-label="Message text">
        <div className={styles.body}>
          {paragraphsOf(scenario.body).map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
        {links.length > 0 ? (
          <section className={styles.links} aria-labelledby={linksTitleId}>
            <h3 id={linksTitleId}>Links in this message (shown as text, they cannot be opened)</h3>
            <ul>
              {links.map((link, index) => (
                <li key={index}>
                  <span>
                    <span className={styles.caption}>Link text:</span>{' '}
                    <span className={styles.linkLabel}>{link.label}</span>
                  </span>
                  <span>
                    <span className={styles.caption}>Really goes to:</span>{' '}
                    <span className={styles.mono}>{link.target}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </article>
  );
}
