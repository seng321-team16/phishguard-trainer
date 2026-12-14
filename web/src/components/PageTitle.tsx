import { useEffect, useRef, type ReactNode } from 'react';
import styles from './PageTitle.module.css';

const PRODUCT_NAME = 'PhishGuard Trainer';

/** Sets the title of the browser tab to "<title> – PhishGuard Trainer". */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} – ${PRODUCT_NAME}`;
  }, [title]);
}

interface PageTitleProps {
  children: ReactNode;
  /** Moves focus to the heading when the screen opens, so that it is read first. */
  focusOnMount?: boolean;
  className?: string;
}

/** The one `h1` of a screen. */
export function PageTitle({ children, focusOnMount = false, className }: PageTitleProps) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusOnMount) ref.current?.focus();
  }, [focusOnMount]);

  return (
    <h1
      ref={ref}
      tabIndex={-1}
      className={[styles.title, className ?? ''].filter(Boolean).join(' ')}
    >
      {children}
    </h1>
  );
}
