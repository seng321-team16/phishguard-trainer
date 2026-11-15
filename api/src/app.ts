import cors from 'cors';
import express, { type Express, type Router } from 'express';
import helmet from 'helmet';
import { loadConfig } from './config.js';
import { createErrorHandler, notFoundHandler, type ErrorLogger } from './errors/index.js';
import { logger as defaultLogger } from './logger.js';
import { contractErrorHandler, createContractValidator } from './middleware/validation.js';
import { v1Router } from './routes/index.js';

export const API_PREFIX = '/api/v1';

export interface AppOptions {
  /** Where unexpected errors are logged. Tests pass a spy. */
  logger?: ErrorLogger;
  /** Origin allowed by CORS. Default: `CORS_ORIGIN` from the environment. */
  corsOrigin?: string;
  /** Check responses against the contract too. Default: everywhere except production. */
  validateResponses?: boolean;
  /** Routes served under the API prefix. Tests pass stub controllers. */
  router?: Router;
}

/**
 * Builds the Express app without binding a port, so tests can drive it
 * in-process with Supertest. `server.ts` is the only place that listens.
 */
export function createApp(options: AppOptions = {}): Express {
  const config = loadConfig();
  const app = express();

  app.disable('x-powered-by');
  // The API runs behind exactly one proxy (nginx in the web container), which
  // sets X-Forwarded-For. Trusting that one hop makes `req.ip` the address of
  // the client; without it the login rate limit would see the web container
  // for everyone (C4, AR-6). Never `true`: that would trust a forged header.
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: options.corsOrigin ?? config.CORS_ORIGIN,
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  // Contract first: a request that does not match api/openapi.yaml is
  // rejected here and never reaches a controller.
  app.use(
    createContractValidator({
      validateResponses: options.validateResponses ?? config.NODE_ENV !== 'production',
    }),
  );

  app.use(API_PREFIX, options.router ?? v1Router);

  // Unknown routes under the API prefix answer with a 404 problem.
  app.use(API_PREFIX, notFoundHandler);

  // Contract violations become 400 problems with errors[] (field, message).
  app.use(contractErrorHandler);

  // Must stay last: every error ends here and leaves as problem+json.
  app.use(createErrorHandler(options.logger ?? defaultLogger));

  return app;
}
