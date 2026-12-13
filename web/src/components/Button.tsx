import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'dangerOutline' | 'onDark';

interface ButtonStyleProps {
  /** `primary`: the one next step of a screen (P6). `danger`: deleting only. */
  variant?: ButtonVariant;
  /** `small` is for table rows and the page header. */
  size?: 'medium' | 'small';
  /** Takes the full width of its container. */
  block?: boolean;
}

function buttonClassName(
  { variant = 'secondary', size = 'medium', block = false }: ButtonStyleProps,
  className?: string,
): string {
  return [
    styles.button,
    styles[variant],
    size === 'small' ? styles.small : '',
    block ? styles.block : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & ButtonStyleProps;

/** An action. `type` is `button` unless set, so a button never submits a form by accident. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, block, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={buttonClassName({ variant, size, block }, className)}
      {...rest}
    />
  );
});

export type ButtonLinkProps = LinkProps & ButtonStyleProps;

/** Navigation that looks like a button (for example "Back to home"). An action is a `Button`. */
export function ButtonLink({ variant, size, block, className, ...rest }: ButtonLinkProps) {
  return <Link className={buttonClassName({ variant, size, block }, className)} {...rest} />;
}
