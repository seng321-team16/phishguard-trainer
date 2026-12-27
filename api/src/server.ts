import { bootstrapAdmin } from './bootstrap/admin.js';
import { loadServerConfig } from './config.js';
import { logger } from './logger.js';

try {
  // First of all: a missing, short or example JWT_SECRET stops the start-up here,
  // before the database is touched and before the port is bound.
  const config = loadServerConfig();

  // Loaded only now: the routes read the configuration while they are imported, so
  // an invalid value would otherwise end the process before this block could log it.
  const { API_PREFIX, createApp } = await import('./app.js');

  // Before the port is bound: with unusable first-admin values (for example the
  // example password of .env.example) the API must not start at all.
  await bootstrapAdmin({ logger });

  const app = createApp();

  app.listen(config.PORT, () => {
    logger.info({ port: config.PORT, prefix: API_PREFIX }, 'API listening');
  });
} catch (error) {
  // Only the message: it names the failing step or variable, never a secret value.
  const reason = error instanceof Error ? error.message : 'unknown error';
  logger.fatal({ reason }, 'API failed to start');
  process.exit(1);
}
