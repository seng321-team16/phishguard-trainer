import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Icon } from './Icon';
import styles from './Input.module.css';

interface FieldProps {
  /** Always visible above the control; a placeholder is never the label. */
  label: string;
  /** Helper text under the control. */
  hint?: string;
  /** Message of an invalid value. It says how to fix the value (P7). */
  error?: string;
  /** Adds "(optional)" to the label. */
  optional?: boolean;
}

interface ControlProps {
  id: string;
  className: string;
  'aria-invalid': true | undefined;
  'aria-describedby': string | undefined;
}

interface FieldShellProps extends FieldProps {
  id?: string;
  className?: string;
  children: (control: ControlProps) => ReactNode;
}

/**
 * Label, control, error message and hint of one form field. The error sits directly under
 * the control and is tied to it with `aria-describedby`, before the hint.
 */
function Field({ id, label, hint, error, optional, className, children }: FieldShellProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const errorId = error ? `${controlId}-error` : undefined;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ');

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={controlId}>
        {label}
        {optional ? <span className={styles.optional}> (optional)</span> : null}
      </label>
      {children({
        id: controlId,
        className: [styles.input, className ?? ''].filter(Boolean).join(' '),
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy === '' ? undefined : describedBy,
      })}
      {error ? (
        <p id={errorId} className={styles.error}>
          <Icon name="error" className={styles.errorIcon} />
          <span>{error}</span>
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export type InputProps = InputHTMLAttributes<HTMLInputElement> & FieldProps;

/** Single-line text field (text, password, email …). */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, optional, id, className, type = 'text', ...rest },
  ref,
) {
  return (
    <Field {...{ id, label, hint, error, optional, className }}>
      {(control) => <input ref={ref} type={type} {...rest} {...control} />}
    </Field>
  );
});

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & FieldProps;

/** Native select; the options are passed as children. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, hint, error, optional, id, className, children, ...rest },
  ref,
) {
  return (
    <Field {...{ id, label, hint, error, optional, className }}>
      {(control) => (
        <select ref={ref} {...rest} {...control}>
          {children}
        </select>
      )}
    </Field>
  );
});

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps;

/** Multi-line plain text. */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, optional, id, className, ...rest },
  ref,
) {
  return (
    <Field {...{ id, label, hint, error, optional, className }}>
      {(control) => <textarea ref={ref} {...rest} {...control} />}
    </Field>
  );
});
