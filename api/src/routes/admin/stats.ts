import { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { requireRole } from '../../middleware/requireRole.js';
import { createStatsRepository } from '../../repositories/statsRepository.js';
import { createStatsService, type StatsService } from '../../services/statsService.js';
import { asyncHandler } from '../../utils/async-handler.js';

/**
 * The statistics operation of the admin (`GET /admin/stats`, operationId `adminGetStats`),
 * behind `requireRole('admin')`.
 *
 * Mount it after the admin router (`../admin.ts`), which verifies the token for every path
 * under `/admin`. The role check is repeated here on purpose: mounted alone, without the
 * authentication in front, the route answers 401 instead of being open (fails closed).
 *
 * The operation has no parameters and no request body, and the answer holds aggregate
 * figures only (FR-66): nothing of the request, not even the caller, goes into the query.
 */
export function createAdminStatsRouter(statsService: StatsService): Router {
  const router = Router();

  router.use('/admin/stats', requireRole('admin'));

  // operationId `adminGetStats`
  router.get(
    '/admin/stats',
    asyncHandler(async (_req, res) => {
      res.status(200).json(await statsService.getStats());
    }),
  );

  return router;
}

let defaultService: StatsService | undefined;

/**
 * The statistics service on the real database. It is built on the first request, so
 * importing the routes opens no database connection.
 */
function getDefaultService(): StatsService {
  defaultService ??= createStatsService({ stats: createStatsRepository(new PrismaClient()) });
  return defaultService;
}

/** The statistics service of the running API. */
const defaultStatsService: StatsService = {
  getStats: () => getDefaultService().getStats(),
};

export const adminStatsRouter = createAdminStatsRouter(defaultStatsService);
