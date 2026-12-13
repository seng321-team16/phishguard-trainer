import { PlaceholderPage } from './PlaceholderPage';

/*
 * Screens whose feature task comes later. Each task moves its screen into its own file
 * and replaces the placeholder; the route in App.tsx stays the same.
 */

/** SCR-04 Inbox scenario view with the feedback panel SCR-05 (T-22, T-25). */
export function TrainingPage() {
  return <PlaceholderPage screenId="SCR-04" title="Training session" />;
}

/** SCR-06 Session summary (T-29). */
export function SummaryPage() {
  return <PlaceholderPage screenId="SCR-06" title="Session complete" />;
}

/** SCR-07 Score history (T-31). */
export function HistoryPage() {
  return <PlaceholderPage screenId="SCR-07" title="Score history" />;
}

/** SCR-08 Admin scenario list (T-35). */
export function AdminScenariosPage() {
  return <PlaceholderPage screenId="SCR-08" title="Scenarios" />;
}

/** SCR-09 Admin scenario form, new or edit (T-36). */
export function AdminScenarioFormPage({ mode }: { mode: 'new' | 'edit' }) {
  return (
    <PlaceholderPage screenId="SCR-09" title={mode === 'new' ? 'New scenario' : 'Edit scenario'} />
  );
}

/** SCR-10 Admin statistics (T-39). */
export function AdminStatsPage() {
  return <PlaceholderPage screenId="SCR-10" title="Statistics" />;
}
