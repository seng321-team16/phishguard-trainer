import { z } from 'zod';

/**
 * Environment contract of the API (see `.env.example`).
 * `DATABASE_URL` and `JWT_SECRET` are validated when present; the tasks that
 * add the database and authentication make them required.
 */
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z.string().url().optional(),
    /** Never the `change-me` placeholder of `.env.example`; required in production (checked below). */
    JWT_SECRET: z
      .string()
      .min(16)
      .refine(
        (value) => !value.startsWith('change-me'),
        'must not be the placeholder of .env.example',
      )
      .optional(),
    /** The only origin CORS allows: where the web app is served (nginx in Compose). */
    CORS_ORIGIN: z.string().url().default('http://localhost:8080'),
    LOGIN_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(5),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.JWT_SECRET === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'is required in production',
      });
    }
  });

export type Config = z.infer<typeof envSchema>;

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
