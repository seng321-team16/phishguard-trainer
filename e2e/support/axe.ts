import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page, type TestInfo } from '@playwright/test';
import { REPORTS_DIR } from './env.js';

/** The rule tags of NFR-14: WCAG 2.0 and 2.1, levels A and AA. */
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] as const;

/** Impacts that fail a test (NFR-14). `moderate` and `minor` are reported, not gated. */
const BLOCKING = new Set(['serious', 'critical']);

export interface AxeViolation {
  id: string;
  impact: string | null;
  help: string;
  helpUrl: string;
  nodes: number;
  /** CSS selectors of the first elements, enough to find the problem. */
  targets: string[];
}

export interface AxeScreenResult {
  screen: string;
  project: string;
  path: string;
  axeVersion: string;
  rulesPassed: number;
  rulesIncomplete: number;
  /** Rules axe could not decide by itself ("needs review"); reported, not gated. */
  incomplete: { id: string; nodes: number; targets: string[] }[];
  violations: AxeViolation[];
}

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Scans the screen that is shown with axe and fails the test (softly, so the remaining
 * screens are still scanned) on a violation of impact *serious* or *critical*.
 *
 * The result of every scan is attached to the test and written to
 * `e2e/reports/axe/<project>/<screen>.json`; the E2E report is written from these files.
 */
export async function scanScreen(
  page: Page,
  testInfo: TestInfo,
  screen: string,
): Promise<AxeScreenResult> {
  const results = await new AxeBuilder({ page }).withTags([...WCAG_TAGS]).analyze();

  const result: AxeScreenResult = {
    screen,
    project: testInfo.project.name,
    path: new URL(page.url()).pathname,
    axeVersion: results.testEngine.version,
    rulesPassed: results.passes.length,
    rulesIncomplete: results.incomplete.length,
    incomplete: results.incomplete.map((rule) => ({
      id: rule.id,
      nodes: rule.nodes.length,
      targets: rule.nodes.slice(0, 5).map((node) => node.target.join(' ')),
    })),
    violations: results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact ?? null,
      help: violation.help,
      helpUrl: violation.helpUrl,
      nodes: violation.nodes.length,
      targets: violation.nodes.slice(0, 5).map((node) => node.target.join(' ')),
    })),
  };

  const json = JSON.stringify(result, null, 2);
  const folder = path.join(REPORTS_DIR, 'axe', testInfo.project.name);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, `${slug(screen)}.json`), json, 'utf8');
  await testInfo.attach(`axe – ${screen}`, { body: json, contentType: 'application/json' });

  const blocking = result.violations.filter(
    (violation) => violation.impact !== null && BLOCKING.has(violation.impact),
  );
  expect.soft(blocking, `serious or critical axe violations on "${screen}" (NFR-14)`).toEqual([]);
  return result;
}
