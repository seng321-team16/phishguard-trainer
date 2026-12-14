/** Rows per page of SCR-07 (`limit` of `listMyResults`, UI specification). */
export const HISTORY_PAGE_SIZE = 20;

const COMPLETED_AT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/**
 * Completion time as on the prototype, "21 Nov 2026, 16:05", in the time zone of the
 * browser. A value that is not a date is shown as it came instead of "Invalid Date".
 */
export function formatCompletedAt(completedAt: string): string {
  const date = new Date(completedAt);
  if (Number.isNaN(date.getTime())) return completedAt;
  const parts = Object.fromEntries(
    COMPLETED_AT.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return `${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute}`;
}

/** Numbers *a* and *b* of "Showing a–b of total" for the rows of one page (pages count from 0). */
export function pageRange(page: number, rowCount: number): { from: number; to: number } {
  const from = page * HISTORY_PAGE_SIZE + 1;
  return { from, to: from + rowCount - 1 };
}
