import { z } from 'zod';

/**
 * Every placeholder in `.env.example` starts with this text. A secret that
 * still starts with it was copied, not chosen. The text is published in the
 * repository, so such a value protects nothing and is refused.
 */
export const PLACEHOLDER_PREFIX = 'change-me';

/**
 * Shortest accepted `JWT_SECRET`. The tokens are signed with HS256, whose key
 * must have at least 256 bits (RFC 7518, section 3.2): 32 characters.
 */
export const JWT_SECRET_MIN_LENGTH = 32;

/**
 * Environment contract of the API (see `.env.example`).
 * `DATABASE_URL` and `JWT_SECRET` are validated when present, so modules and
 * tests that need neither can load the configuration. The server itself
 * starts only with a signing key: see `loadServerConfig`.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url().optional(),
  JWT_SECRET: z
    .string()
    .min(JWT_SECRET_MIN_LENGTH, `must be at least ${JWT_SECRET_MIN_LENGTH} characters long`)
    // With the published example value anybody could sign an admin token (DEV-01, TD-12).
    .refine((value) => !value.startsWith(PLACEHOLDER_PREFIX), {
      message: 'still has the example value from .env.example - set a long random value in .env',
    })
    .optional(),
  /** The only origin CORS allows: where the web app is served (nginx in Compose). */
  CORS_ORIGIN: z.url().default('http://localhost:8080'),
  LOGIN_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(5),
});

export type Config = z.infer<typeof envSchema>;

/** The configuration of a running server: the signing key is always there. */
export type ServerConfig = Config & { JWT_SECRET: string };

/**
 * Reads and validates the environment. Throws an error that names the invalid
 * variables but never prints their values (they may be secrets).
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration – ${problems}`);
  }
  return result.data;
}

/**
 * The configuration the server starts with. On top of `loadConfig` it demands
 * a `JWT_SECRET`: without one the API could not issue or verify a token, and
 * every protected request would end as a 500. `server.ts` calls this before
 * the port is bound, so a missing, short or example key stops the start-up
 * (fail closed) instead of showing up with the first login.
 */
export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const config = loadConfig(env);
  const { JWT_SECRET } = config;
  if (JWT_SECRET === undefined) {
    throw new Error(
      'Invalid environment configuration – JWT_SECRET: is not set; the API cannot issue or verify tokens',
    );
  }
  return { ...config, JWT_SECRET };
}
