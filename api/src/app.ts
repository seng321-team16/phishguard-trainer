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
  // No answer of the API may be kept by a browser or a proxy: the answers carry
  // personal data (profile, score history) and the answer keys of the scenarios.
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(
    cors({
      // A list, not a plain string: the allow header is then sent only to a request
      // whose Origin is on the list. Any other origin gets no allow header at all
      // (ASVS V14.5.3), instead of a header that names the web origin.
      origin: [options.corsOrigin ?? config.CORS_ORIGIN],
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

  // Every path without a route answers with a 404 problem, also outside the API
  // prefix (`/api/other`): Express must never send its own HTML page (NFR-23).
  app.use(notFoundHandler);

  // Contract violations become 400 problems with errors[] (field, message).
  app.use(contractErrorHandler);

  // Must stay last: every error ends here and leaves as problem+json.
  app.use(createErrorHandler(options.logger ?? defaultLogger));

  return app;
}
