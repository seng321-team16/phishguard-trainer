import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Icon } from './Icon';
import styles from './Toast.module.css';

/** A toast disappears by itself after 5 seconds (UI specification, section 4). */
export const TOAST_DURATION_MS = 5000;

interface ToastContextValue {
  /**
   * Shows a short confirmation of a finished action ("Scenario saved.").
   * Never use it for an error or for anything the user must act on: use a `Notice`.
   */
  showToast: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

interface ToastState {
  id: number;
  message: string;
}

/** Provides `useToast()` and renders the toast: top right on a laptop, bottom on a phone. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string) => {
    // A new id restarts the 5 seconds when a second toast replaces the first.
    setToast((previous) => ({ id: (previous?.id ?? 0) + 1, message }));
  }, []);

  useEffect(() => {
    if (toast === null) return undefined;
    const timer = setTimeout(() => setToast(null), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* The live region is always in the page, so that a new message is announced. */}
      <div role="status" className={toast === null ? undefined : styles.toast}>
        {toast === null ? null : (
          <>
            <Icon name="success" className={styles.icon} />
            <span>{toast.message}</span>
          </>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (value === null) {
    throw new Error('useToast must be used inside <ToastProvider>');
  }
  return value;
}
