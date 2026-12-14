import { Router, type RequestHandler } from 'express';
import { requireAuth as defaultRequireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';

/**
 * The router of everything under `/admin`. The guard is mounted once, on the
 * router, in front of every admin path: a valid token (401 otherwise) whose
 * role is `admin` (403 otherwise). A route added below it cannot forget the
 * check, and a path that has no route yet is refused for a learner all the
 * same (AC-03.1).
 *
 * The admin operations themselves are added to this router by their own
 * tasks (scenario CRUD, statistics). Tests pass a middleware built on a test
 * token service.
 */
export function createAdminRouter(requireAuth: RequestHandler = defaultRequireAuth): Router {
  const router = Router();

  router.use('/admin', requireAuth, requireRole('admin'));

  return router;
}

export const adminRouter = createAdminRouter();
