import { FORBIDDEN_DETAIL, ForbiddenError, NotFoundError } from '../errors/index.js';

/** Anything that belongs to one user, for example a training session (`userId`). */
export interface Owned {
  userId: string;
}

/** Same text as the role check: the answer does not explain whose resource it is. */
export const NOT_OWNER_DETAIL = FORBIDDEN_DETAIL;

/**
 * True when the resource belongs to the caller (`TrainingSession.isOwnedBy` in
 * the UML model). `callerId` must be the user id from the verified token
 * (`req.user.id`), never a value taken from the request.
 */
export function isOwnedBy(resource: Owned, callerId: string): boolean {
  return callerId !== '' && resource.userId === callerId;
}

/**
 * Throws a 403 `ForbiddenError` unless the resource belongs to the caller
 * (FR-13, IDOR protection). There is no exception for the admin role: an
 * admin has no operation on another user's session either.
 */
export function assertOwnedBy(resource: Owned, callerId: string): void {
  if (!isOwnedBy(resource, callerId)) {
    throw new ForbiddenError(NOT_OWNER_DETAIL);
  }
}

/**
 * The first two checks of every operation on an owned resource, in the order
 * fixed by D-04: 404 when it does not exist, then 403 when it belongs to
 * someone else. Returns the resource, so a service writes
 *
 *     const session = requireOwned(await sessions.findSessionWithItems(id), caller.id);
 *
 * and reads or changes nothing else before this line. State checks (409) come
 * after it, so a user who is not the owner never learns the state.
 */
export function requireOwned<T extends Owned>(
  resource: T | null | undefined,
  callerId: string,
  notFoundDetail = 'Resource not found',
): T {
  if (resource === null || resource === undefined) {
    throw new NotFoundError(notFoundDetail);
  }
  assertOwnedBy(resource, callerId);
  return resource;
}
