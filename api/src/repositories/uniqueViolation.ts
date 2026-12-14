import { Prisma } from '@prisma/client';

/** Prisma reports a broken unique constraint with the error code P2002. */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
