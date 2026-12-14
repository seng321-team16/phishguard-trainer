/**
 * A paging value of the query string. The contract validator has already checked it (whole
 * number inside the range); it is a number after coercion or still the text of the query.
 */
export function pagingValue(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value), 10);
  return Number.isSafeInteger(parsed) ? parsed : fallback;
}
