import type { ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { PageTitle, useDocumentTitle } from '../components/PageTitle';
import styles from './AuthLayout.module.css';

interface AuthLayoutProps {
  /** Title of the card and of the browser tab ("Log in", "Create account"). */
  title: string;
  children: ReactNode;
}

/** Frame of SCR-01 and SCR-02: product name above one centred card, no page header. */
export function AuthLayout({ title, children }: AuthLayoutProps) {
  useDocumentTitle(title);

  return (
    <main className={styles.auth}>
      <div className={styles.brand}>
        <Icon name="shield" size="large" />
        <span>PhishGuard Trainer</span>
      </div>
      <section className={styles.card}>
        <PageTitle>{title}</PageTitle>
        {children}
      </section>
      <p className={styles.note}>A training simulator. No real email is ever sent.</p>
    </main>
  );
}
