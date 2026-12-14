import { API_PREFIX, createApp } from './app.js';
import { bootstrapAdmin } from './bootstrap/admin.js';
import { loadConfig } from './config.js';
import { logger } from './logger.js';

try {
  const config = loadConfig();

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
