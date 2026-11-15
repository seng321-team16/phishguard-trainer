import express, { type Express } from 'express';
import { createErrorHandler, notFoundHandler, type ErrorLogger } from './errors/index.js';
import { logger as defaultLogger } from './logger.js';
import { v1Router } from './routes/index.js';

export const API_PREFIX = '/api/v1';

export interface AppOptions {
  /** Where unexpected errors are logged. Tests pass a spy. */
  logger?: ErrorLogger;
}

/**
 * Builds the Express app without binding a port, so tests can drive it
 * in-process with Supertest. `server.ts` is the only place that listens.
 */
export function createApp(options: AppOptions = {}): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.use(API_PREFIX, v1Router);

  // Unknown routes under the API prefix answer with a 404 problem.
  app.use(API_PREFIX, notFoundHandler);

  // Must stay last: every error ends here and leaves as problem+json.
  app.use(createErrorHandler(options.logger ?? defaultLogger));

  return app;
}
