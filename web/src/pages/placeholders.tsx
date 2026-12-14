import { PlaceholderPage } from './PlaceholderPage';

/*
 * Screens whose feature task comes later. Each task moves its screen into its own file
 * and replaces the placeholder; the route in App.tsx stays the same.
 */

/** SCR-10 Admin statistics (T-39). */
export function AdminStatsPage() {
  return <PlaceholderPage screenId="SCR-10" title="Statistics" />;
}
