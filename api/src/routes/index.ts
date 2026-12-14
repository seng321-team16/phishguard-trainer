import { Router } from 'express';
import { adminRouter } from './admin.js';
import { authRouter } from './auth.js';
import { healthRouter } from './health.routes.js';
import { meRouter } from './me.js';

/** Everything the API serves. Mounted under `/api/v1` in `app.ts`. */
export const v1Router = Router();

v1Router.use(healthRouter);
v1Router.use(authRouter);
v1Router.use(meRouter);
v1Router.use(adminRouter);
