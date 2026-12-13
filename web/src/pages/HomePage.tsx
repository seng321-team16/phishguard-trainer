import { useAuth } from '../auth/AuthContext';
import { PlaceholderPage } from './PlaceholderPage';

/** SCR-03 Home / Dashboard. The cards (start a session, last session, administration) come with the feature tasks. */
export function HomePage() {
  const { user } = useAuth();

  return (
    <PlaceholderPage screenId="SCR-03" title="Home">
      {user === null ? null : <p>You are logged in as {user.username}.</p>}
    </PlaceholderPage>
  );
}
