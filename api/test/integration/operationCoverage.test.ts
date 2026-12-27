import { describe, expect, it } from 'vitest';
import {
  isErrorStatus,
  isSuccessStatus,
  readContractOperations,
  readOperationTags,
} from './contractOperations.js';

/**
 * Operation-coverage check (T-74, US-20): proves from the contract that every API operation
 * is tested.
 *
 * The list of operations is read from `api/openapi.yaml`, never written down here. For each
 * operationId the check looks for operation tags (`[op:<operationId>:<status>]` in a test
 * title) in the files of this folder and fails when
 *
 * - an operation has no tagged test with a success status (2xx),
 * - an operation whose contract declares an error status has no tagged test with one,
 * - a declared status has no tagged test and is not listed under NOT_IMPLEMENTED below,
 * - a tag names an operation or a status the contract does not have (typing mistake, or the
 *   contract changed).
 *
 * So a new operation, or a new status of an existing one, fails this file until a test is
 * tagged for it. The tagged tests themselves are in `operations.test.ts`, which checks for
 * each tag that the request really belongs to the operation and really gets the status.
 *
 * Needs no database: it reads files only and therefore also runs in a plain `npm test`.
 */

const OPERATIONS = readContractOperations();
const TAGS = readOperationTags();

/**
 * Statuses the contract declares but the API does not produce yet, so no test can get them.
 * Each entry is a known gap between contract and code, reported in
 * docs/final/Integration-and-E2E-Test-Report.md (section 6). When the status is built, the tagged
 * test is added and the entry is removed; the last test of this file fails if an entry stays
 * although a tagged test exists.
 */
const NOT_IMPLEMENTED: Record<string, string> = {
  // FR-16, Should part of US-04 (AC-04.5): no registration limit is built. TC-19 is a `todo`
  // in rateLimit.test.ts.
  'registerUser:429': 'registration rate limit not built (FR-16, AC-04.5, TC-19)',
  // The contract lists 429 for startSession, but no limiter is mounted on POST /sessions and
  // no requirement asks for one.
  'startSession:429': 'no rate limit on POST /sessions',
};

function taggedStatuses(operationId: string): string[] {
  return TAGS.filter((tag) => tag.operationId === operationId).map((tag) => tag.status);
}

describe('operation coverage of the integration suite (api/openapi.yaml)', () => {
  it('reads the operations of the contract', () => {
    const ids = OPERATIONS.map((operation) => operation.operationId);

    // Not the exact number, so that a new operation is not a reason to edit this test; but
    // an empty or half-read contract must not make the checks below pass with nothing.
    expect(ids.length).toBeGreaterThanOrEqual(14);
    expect(new Set(ids).size).toBe(ids.length);
    for (const operation of OPERATIONS) {
      expect(operation.statuses.length, operation.operationId).toBeGreaterThan(0);
      expect(operation.statuses.some(isSuccessStatus), operation.operationId).toBe(true);
    }
    // The contract counts are stated in its own reviews: 14 operations today.
    expect(ids).toContain('getHealth');
    expect(ids).toContain('adminGetStats');
  });

  // `%s` prints the name as it is; `$operationId` would put it in quotes in the reports.
  const named = OPERATIONS.map(
    (operation) =>
      [
        `${operation.operationId} (${operation.method.toUpperCase()} ${operation.path})`,
        operation,
      ] as const,
  );

  describe.each(named)('%s', (_name, operation) => {
    const tagged = taggedStatuses(operation.operationId);
    const declaredErrors = operation.statuses.filter(isErrorStatus);

    it('has at least one tagged test with a success status', () => {
      expect(tagged.filter(isSuccessStatus)).not.toEqual([]);
    });

    // An operation that declares no error status has none to test.
    it.skipIf(declaredErrors.length === 0)(
      'has at least one tagged test with an error status',
      () => {
        expect(tagged.filter(isErrorStatus)).not.toEqual([]);
      },
    );

    it('has a tagged test for every declared status that is implemented', () => {
      const missing = operation.statuses.filter(
        (status) =>
          !tagged.includes(status) && !(`${operation.operationId}:${status}` in NOT_IMPLEMENTED),
      );

      expect(missing).toEqual([]);
    });
  });

  it('has only tags that name an operation and a declared status of the contract', () => {
    const unknown = TAGS.filter((tag) => {
      const operation = OPERATIONS.find((item) => item.operationId === tag.operationId);
      return operation === undefined || !operation.statuses.includes(tag.status);
    }).map((tag) => `${tag.file}: [op:${tag.operationId}:${tag.status}]`);

    expect(unknown).toEqual([]);
  });

  it('lists as not implemented only declared statuses that have no tagged test', () => {
    const stale = Object.keys(NOT_IMPLEMENTED).filter((key) => {
      const [operationId = '', status = ''] = key.split(':');
      const operation = OPERATIONS.find((item) => item.operationId === operationId);
      return (
        operation === undefined ||
        !operation.statuses.includes(status) ||
        taggedStatuses(operationId).includes(status)
      );
    });

    expect(stale).toEqual([]);
  });
});
