import { useId, type HTMLAttributes, type ReactNode } from 'react';
import styles from './Card.module.css';

interface CardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** With a title the card is a section with that heading, so a screen reader can jump to it. */
  title?: ReactNode;
}

/** White surface that groups one topic. */
export function Card({ title, className, children, ...rest }: CardProps) {
  const titleId = useId();
  const classes = [styles.card, className ?? ''].filter(Boolean).join(' ');

  if (title === undefined) {
    return (
      <div className={classes} {...rest}>
        {children}
      </div>
    );
  }
  return (
    <section className={classes} aria-labelledby={titleId} {...rest}>
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      {children}
    </section>
  );
}
