import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import styles from './Modal.module.css';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface ModalProps {
  open: boolean;
  /** Names the object and the question, for example "Delete this scenario?". */
  title: string;
  /** Says what happens. Read out as the description of the dialog. */
  children: ReactNode;
  /** The buttons: the safe choice (Cancel) first, then the action. */
  actions: ReactNode;
  /** Called for `Esc`. The caller also calls it from its Cancel button. */
  onClose: () => void;
  /** `alertdialog` for a confirmation that interrupts the user (delete, leave session). */
  role?: 'dialog' | 'alertdialog';
  /** Element that receives focus when the dialog opens; the first button when not set. */
  initialFocusRef?: RefObject<HTMLElement>;
}

/**
 * Modal dialog. Focus moves into the dialog and is kept there; `Esc` closes it; when it
 * closes, focus returns to the control that opened it (NFR-11). A click on the scrim does
 * nothing, so a confirmation is never dismissed by accident.
 */
export function Modal({
  open,
  title,
  children,
  actions,
  onClose,
  role = 'dialog',
  initialFocusRef,
}: ModalProps) {
  const titleId = useId();
  const textId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const target =
      initialFocusRef?.current ?? dialog?.querySelector<HTMLElement>(FOCUSABLE) ?? dialog;
    target?.focus();
    return () => opener?.focus();
  }, [open, initialFocusRef]);

  if (!open) return null;

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (first === undefined || last === undefined) {
      event.preventDefault();
      return;
    }
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialogRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return createPortal(
    <div className={styles.scrim}>
      <div
        ref={dialogRef}
        className={styles.dialog}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <div id={textId}>{children}</div>
        <div className={styles.actions}>{actions}</div>
      </div>
    </div>,
    document.body,
  );
}
