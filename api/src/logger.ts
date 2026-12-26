import { pino, type DestinationStream, type Logger } from 'pino';

export type { Logger };

/**
 * Fields that may carry a secret. They are removed before a line is written,
 * so a password or token never reaches the log (NFR-18, ASVS V7.1.1).
 */
const REDACTED_PATHS: readonly string[] = [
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
];

/**
 * Builds the application logger. Tests stay quiet (`silent`); everything else
 * logs JSON lines at `info`. Only tests pass a destination (to read the lines)
 * or a level.
 */
export function createLogger(destination?: DestinationStream, level?: string): Logger {
  const options = {
    name: 'phishguard-api',
    level: level ?? (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
    redact: { paths: [...REDACTED_PATHS], remove: true },
  };
  return destination === undefined ? pino(options) : pino(options, destination);
}

/** The one application logger. */
export const logger: Logger = createLogger();
