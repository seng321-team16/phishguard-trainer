import { Link, NavLink } from 'react-router-dom';
import { useAuth, type Role, type User } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { ROUTES } from '../routes';
import styles from './Header.module.css';

interface NavEntry {
  label: string;
  to: string;
  /** Active for this address only, not for the addresses below it. */
  end?: boolean;
  /** Entry for these roles only; for every logged-in user when not set. */
  roles?: readonly Role[];
}

const NAV_ENTRIES: readonly NavEntry[] = [
  { label: 'Home', to: ROUTES.home, end: true },
  { label: 'History', to: ROUTES.history },
  { label: 'Scenarios', to: ROUTES.adminScenarios, roles: ['admin'] },
  { label: 'Statistics', to: ROUTES.adminStats, roles: ['admin'] },
];

const ROLE_LABELS: Record<Role, string> = { learner: 'Learner', admin: 'Admin' };

/** The navigation entries of a role. The admin entries are not rendered for a learner at all (FR-61). */
export function navEntriesFor(role: Role): readonly NavEntry[] {
  return NAV_ENTRIES.filter((entry) => entry.roles === undefined || entry.roles.includes(role));
}

/** Page header of SCR-03 … SCR-11: product name, role-aware navigation, user, role, log out. */
export function Header({ user }: { user: User }) {
  const { logout } = useAuth();

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link className={styles.brand} to={ROUTES.home}>
          <Icon name="shield" />
          <span>PhishGuard Trainer</span>
        </Link>
        <nav className={styles.nav} aria-label="Main">
          <ul>
            {navEntriesFor(user.role).map((entry) => (
              <li key={entry.to}>
                {/* NavLink marks the current entry with aria-current="page". */}
                <NavLink to={entry.to} end={entry.end}>
                  {entry.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.account}>
          <span className={styles.accountName}>
            <span className="sr-only">Logged in as </span>
            {user.username}
          </span>
          <span className={styles.roleBadge}>{ROLE_LABELS[user.role]}</span>
          <Button variant="onDark" size="small" onClick={logout}>
            Log out
          </Button>
        </div>
      </div>
    </header>
  );
}
