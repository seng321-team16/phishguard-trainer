import type { ReactNode } from 'react';
import { ROUTES } from '../routes';
import { Button, ButtonLink } from './Button';
import { Icon, type IconName } from './Icon';
import { PageTitle, useDocumentTitle } from './PageTitle';
import styles from './StateBlock.module.css';

interface StateBlockProps {
  icon: IconName;
  title: string;
  /** One sentence in plain words: no status code, no technical text (FR-19). */
  children: ReactNode;
  /** The one next useful action. */
  action?: ReactNode;
  /**
   * The state replaces the whole page (forbidden, not found): its title is the `h1` of
   * the page and receives focus. Otherwise the block sits inside a screen with an `h2`.
   */
  page?: boolean;
  /** `alert` for a failure that is shown inside a screen ("something went wrong"). */
  role?: 'alert';
}

/** SCR-11: the one pattern for every case in which a screen cannot show its normal content. */
export function StateBlock({ icon, title, children, action, page = false, role }: StateBlockProps) {
  return (
    <div className={styles.state} role={role}>
      <span className={styles.icon}>
        <Icon name={icon} size="large" />
      </span>
      {page ? (
        <PageTitle focusOnMount className={styles.title}>
          {title}
        </PageTitle>
      ) : (
        <h2 className={styles.title}>{title}</h2>
      )}
      <p className={styles.text}>{children}</p>
      {action}
    </div>
  );
}

function BackToHome() {
  return (
    <ButtonLink variant="primary" to={ROUTES.home}>
      Back to home
    </ButtonLink>
  );
}

/** State 1 – forbidden: a 403 answer, or a learner who opens an admin route. */
export function ForbiddenState() {
  const title = 'You are not allowed to open this page';
  useDocumentTitle(title);
  return (
    <StateBlock page icon="lock" title={title} action={<BackToHome />}>
      This page is for administrators. If you think this is a mistake, ask an administrator.
    </StateBlock>
  );
}

/** State 2 – not found: a 404 answer, or an unknown route. */
export function NotFoundState() {
  const title = 'We could not find that page';
  useDocumentTitle(title);
  return (
    <StateBlock page icon="search" title={title} action={<BackToHome />}>
      It may have been removed, or the address is not correct.
    </StateBlock>
  );
}

/** State 3 – something went wrong: a network error or a status the screen does not handle. */
export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <StateBlock
      role="alert"
      icon="warning"
      title="Something went wrong"
      action={
        <Button variant="primary" onClick={onRetry}>
          <Icon name="retry" />
          Retry
        </Button>
      }
    >
      We could not load this. Check your connection and try again.
    </StateBlock>
  );
}
