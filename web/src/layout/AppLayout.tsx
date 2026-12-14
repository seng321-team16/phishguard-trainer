import { Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import styles from './AppLayout.module.css';
import { Header } from './Header';

/**
 * Frame of SCR-03 … SCR-11: skip link, page header and the main region. The header stays
 * when the content is replaced by an error state, so the user can always navigate away.
 * A visitor (unknown address, not logged in) gets the frame without the header.
 */
export function AppLayout() {
  const { user } = useAuth();

  return (
    <>
      {/* The first focusable element of every page. */}
      <a className={styles.skipLink} href="#main">
        Skip to main content
      </a>
      {user === null ? null : <Header user={user} />}
      <main id="main" tabIndex={-1} className={styles.main}>
        <Outlet />
      </main>
    </>
  );
}
