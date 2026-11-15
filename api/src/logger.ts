import { pino, type Logger } from 'pino';

export type { Logger };

/**
 * The one application logger. Tests stay quiet (`silent`); everything else
 * logs JSON lines at `info`. Fields that may carry a secret are removed before
 * a line is written, so a password or token never reaches the log.
 */
export const logger: Logger = pino({
  name: 'phishguard-api',
  level: process.env.NODE_ENV === 'test' ? 'silent' : 'info',
  redact: {
    paths: [
      'password',
      '*.password',
      'passwordHash',
      '*.passwordHash',
      'accessToken',
      '*.accessToken',
      'token',
      '*.token',
      'authorization',
      '*.authorization',
      'req.headers.authorization',
      'req.headers.cookie',
    ],
    remove: true,
  },
});
