import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import styles from './Notice.module.css';

export type NoticeVariant = 'success' | 'error' | 'warning' | 'info';

const ICONS: Record<NoticeVariant, IconName> = {
  success: 'success',
  error: 'error',
  warning: 'clock',
  info: 'info',
};

interface NoticeProps {
  variant: NoticeVariant;
  /** Bold start of the message, for example "Account created." */
  title?: string;
  children?: ReactNode;
}

/**
 * Message that belongs to a form or a screen. Errors and rate limits interrupt
 * (`role="alert"`); success and information are announced politely (`role="status"`).
 */
export function Notice({ variant, title, children }: NoticeProps) {
  const role = variant === 'error' || variant === 'warning' ? 'alert' : 'status';
  return (
    <div role={role} className={`${styles.notice} ${styles[variant]}`}>
      <Icon name={ICONS[variant]} className={styles.icon} />
      <p>
        {title ? <span className={styles.title}>{title} </span> : null}
        {children}
      </p>
    </div>
  );
}
