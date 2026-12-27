import { Router } from 'express';
import { adminRouter } from './admin.js';
import { adminScenariosRouter } from './admin/scenarios.js';
import { adminStatsRouter } from './admin/stats.js';
import { authRouter } from './auth.js';
import { healthRouter } from './health.routes.js';
import { meRouter } from './me.js';
import { sessionsRouter } from './sessions.js';

/** Everything the API serves. Mounted under `/api/v1` in `app.ts`. */
export const v1Router = Router();

v1Router.use(healthRouter);
v1Router.use(authRouter);
v1Router.use(meRouter);
v1Router.use(sessionsRouter);
// The admin router first: it holds the token and role guard of every path under `/admin`.
v1Router.use(adminRouter);
v1Router.use(adminScenariosRouter);
v1Router.use(adminStatsRouter);
