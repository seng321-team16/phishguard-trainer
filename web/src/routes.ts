/**
 * Route of every screen (docs/sprint-2/05-User-Flows.md, section 2).
 * Screens link to each other through this table, never with a path written by hand.
 */
export const ROUTES = {
  /** SCR-01 */
  login: '/login',
  /** SCR-02 */
  register: '/register',
  /** SCR-03 */
  home: '/',
  /** SCR-04, with the feedback panel SCR-05 */
  training: '/training',
  /** SCR-06 */
  summary: '/training/summary',
  /** SCR-07 */
  history: '/history',
  /** SCR-08 */
  adminScenarios: '/admin/scenarios',
  /** SCR-09, new scenario */
  adminScenarioNew: '/admin/scenarios/new',
  /** SCR-09, edit a scenario (route pattern) */
  adminScenarioEdit: '/admin/scenarios/:scenarioId/edit',
  /** SCR-10 */
  adminStats: '/admin/stats',
  /** SCR-11, state "forbidden" */
  forbidden: '/forbidden',
} as const;

/** Address of the edit form of one scenario. */
export function adminScenarioEditPath(scenarioId: string): string {
  return ROUTES.adminScenarioEdit.replace(':scenarioId', encodeURIComponent(scenarioId));
}
