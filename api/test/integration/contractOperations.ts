import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Helpers of the operation-coverage check (T-74): the operations of `api/openapi.yaml` and
 * the operation tags in the titles of the integration tests.
 *
 * A tag is the text `[op:<operationId>:<status>]` in a test title. It says: this test sends
 * one request of that operation and gets that status. `operations.test.ts` checks both parts
 * for each of its tagged tests; `operationCoverage.test.ts` compares the tags with the
 * contract.
 */

const CONTRACT_PATH = fileURLToPath(new URL('../../openapi.yaml', import.meta.url));
const INTEGRATION_DIR = fileURLToPath(new URL('.', import.meta.url));

const METHODS = ['get', 'post', 'put', 'delete', 'patch'] as const;
export type HttpMethod = (typeof METHODS)[number];

export interface ContractOperation {
  operationId: string;
  method: HttpMethod;
  /** Path template of the contract, for example `/sessions/{sessionId}/answers`. */
  path: string;
  /** Declared response statuses in the order of the contract, for example `['200', '401']`. */
  statuses: string[];
}

export interface OperationTag {
  operationId: string;
  status: string;
  /** File name of the test file that holds the tag. */
  file: string;
}

/**
 * Reads the operations from the contract. The file is read line by line with the fixed
 * indentation the contract is written in (path: 2 spaces, method: 4, `operationId` and
 * `responses`: 6, status: 8), so the tests need no YAML library of their own. The contract
 * itself is validated by Spectral and by `express-openapi-validator`; a layout this reader
 * does not understand gives an operation without statuses and fails the coverage check.
 */
export function readContractOperations(contractPath: string = CONTRACT_PATH): ContractOperation[] {
  const operations: ContractOperation[] = [];
  let inPaths = false;
  let path = '';
  let method: HttpMethod | undefined;
  let current: ContractOperation | undefined;
  let inResponses = false;

  for (const line of readFileSync(contractPath, 'utf8').split(/\r?\n/)) {
    if (/^\S/.test(line)) {
      inPaths = line.startsWith('paths:');
      current = undefined;
      continue;
    }
    if (!inPaths) continue;

    const pathLine = /^ {2}(\/[^\s:]*):\s*$/.exec(line);
    if (pathLine) {
      path = pathLine[1] ?? '';
      method = undefined;
      current = undefined;
      continue;
    }
    const methodLine = /^ {4}([a-z]+):\s*$/.exec(line);
    if (methodLine) {
      method = METHODS.find((name) => name === methodLine[1]);
      current = undefined;
      inResponses = false;
      continue;
    }
    if (method === undefined) continue;

    const operationLine = /^ {6}operationId:\s*(\w+)\s*$/.exec(line);
    if (operationLine) {
      current = { operationId: operationLine[1] ?? '', method, path, statuses: [] };
      operations.push(current);
      continue;
    }
    if (/^ {6}\S/.test(line)) {
      inResponses = /^ {6}responses:\s*$/.test(line);
      continue;
    }
    const statusLine = /^ {8}'(\d{3})':/.exec(line);
    if (statusLine && inResponses && current) current.statuses.push(statusLine[1] ?? '');
  }
  return operations;
}

/** True for 4xx and 5xx. */
export function isErrorStatus(status: string): boolean {
  return status.startsWith('4') || status.startsWith('5');
}

/** True for 2xx. */
export function isSuccessStatus(status: string): boolean {
  return status.startsWith('2');
}

const TAG = /\[op:(\w+):(\d{3})\]/g;

/** Every operation tag in the `*.test.ts` files of `api/test/integration/`. */
export function readOperationTags(directory: string = INTEGRATION_DIR): OperationTag[] {
  const tags: OperationTag[] = [];
  const files = readdirSync(directory)
    .filter((name) => name.endsWith('.test.ts'))
    .sort();
  for (const file of files) {
    const source = readFileSync(`${directory}/${file}`, 'utf8');
    for (const match of source.matchAll(TAG)) {
      tags.push({ operationId: match[1] ?? '', status: match[2] ?? '', file });
    }
  }
  return tags;
}

/** The parts of one tag, for example `[op:login:401]` → `login`, `401`. */
export function parseOperationTag(tag: string): { operationId: string; status: number } {
  const match = /^\[op:(\w+):(\d{3})\]$/.exec(tag);
  if (!match) throw new Error(`Not an operation tag: ${tag}`);
  return { operationId: match[1] ?? '', status: Number(match[2]) };
}

/**
 * The operation of the contract a request belongs to, by method and path (without the API
 * prefix and the query string). A path parameter matches exactly one path segment.
 */
export function findOperation(
  operations: ContractOperation[],
  method: string,
  path: string,
): ContractOperation | undefined {
  return operations.find((operation) => {
    if (operation.method !== method.toLowerCase()) return false;
    const pattern = operation.path
      .split('/')
      .map((segment) =>
        /^\{\w+\}$/.test(segment) ? '[^/]+' : segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      )
      .join('/');
    return new RegExp(`^${pattern}$`).test(path);
  });
}
