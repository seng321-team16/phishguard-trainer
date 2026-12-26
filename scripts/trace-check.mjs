#!/usr/bin/env node
// Requirements trace check (task T-79).
//
// Fails (exit code 1) when a Must functional requirement of the SRS has no automated test
// and is not recorded as "verified without a test" or "not met" in the traceability matrix.
//
//   node scripts/trace-check.mjs            table of all 85 FRs and the verdict
//   node scripts/trace-check.mjs --quiet    problems and the summary only
//   node scripts/trace-check.mjs --json     machine-readable result
//   node scripts/trace-check.mjs --matrix <file>   check another copy of the matrix
//                                           (path from the repository root)
//
// What it reads
//   1. docs/sprint-2/01-Software-Requirements-Specification.md, section 4:
//      every FR-xx with its priority (M/S/C) and verification method.
//   2. Every test file under api/, web/ and e2e/ (*.test.ts, *.test.tsx, *.spec.ts).
//      It greps them for requirement tags:
//        - `FR-xx`    a direct tag,
//        - `AC-xx.y`  an acceptance-criterion tag (the naming rule of the test plan, section 5.2).
//   3. docs/final/Requirements-Traceability.md, section 3: one row per FR. The row says which
//      criteria belong to the FR, names tests that carry no tag (folder, file and a part of the
//      test title) and gives the status.
//
// A test counts for an FR when
//   (a) the file contains the tag `FR-xx`, or
//   (b) the file contains an `AC-xx.y` tag that the matrix row of the FR lists, or
//   (c) the matrix row names the file with a test title, and the file contains that title.
//
// Rules (each broken rule is one problem; any problem fails the check)
//   R1  Every FR of the SRS has exactly one row in the matrix, and the matrix has no other FR.
//   R2  Every file or folder named in a matrix row exists.
//   R3  Every `AC-xx.y` tag listed in a matrix row is found in at least one test file.
//   R4  Every test named by title is found in its file.
//   R5  The status of every row is one of the known values.
//   R6  A Must FR with the status "Met" has at least one test.
//   R7  A Must FR without a test has the status "Met (inspection)" or "Met (demonstration)" –
//       allowed only when the SRS gives that verification method, and the row must name an
//       existing evidence file – or "Partly met" / "Not met".
//   R8  Every FR that is not fully met (Partly met, Not met, Not built) is listed in section 5
//       of the matrix, and section 5 lists no FR that is fully met.
//
// The check proves that the tests exist and are traceable. That they pass is shown by the
// test run itself (npm test, the Playwright run); the matrix names the runs.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRS = 'docs/sprint-2/01-Software-Requirements-Specification.md';
const TEST_ROOTS = ['api', 'web', 'e2e'];
const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  'playwright-report',
  'test-results',
  'reports',
  'evidence',
  '.stack',
]);
const TEST_FILE = /\.(test|spec)\.tsx?$/;
const STATUSES = [
  'Met (inspection)',
  'Met (demonstration)',
  'Met',
  'Partly met',
  'Not met',
  'Not built',
];
const FULLY_MET = new Set(['Met', 'Met (inspection)', 'Met (demonstration)']);

const argv = process.argv.slice(2);
const QUIET = argv.includes('--quiet');
const JSON_OUT = argv.includes('--json');
const MATRIX = argv.includes('--matrix')
  ? (argv[argv.indexOf('--matrix') + 1] ?? '')
  : 'docs/final/Requirements-Traceability.md';

const print = (line = '') => process.stdout.write(`${line}\n`);
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const exists = (rel) => existsSync(join(ROOT, rel));
const frNumber = (id) => Number(id.slice(3));

/** Cells of one Markdown table row, without the outer pipes. */
function cells(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

/** FR rows of SRS section 4: id, priority, source stories, verification method. */
function readSrs() {
  const requirements = new Map();
  for (const line of read(SRS).split(/\r?\n/)) {
    if (!/^\| FR-\d{2} \|/.test(line)) continue;
    const [id, , priority, source, method] = cells(line);
    if (!['M', 'S', 'C'].includes(priority)) continue; // not a row of section 4
    requirements.set(id, { id, priority, source, method });
  }
  return requirements;
}

/** All test files below the test roots, as repository paths with forward slashes. */
function findTestFiles() {
  const found = [];
  const walk = (rel) => {
    for (const name of readdirSync(join(ROOT, rel))) {
      const child = `${rel}/${name}`;
      if (statSync(join(ROOT, child)).isDirectory()) {
        if (!SKIP_DIRS.has(name)) walk(child);
      } else if (TEST_FILE.test(name)) {
        found.push(child);
      }
    }
  };
  for (const root of TEST_ROOTS) if (exists(root)) walk(root);
  return found.sort();
}

/** Test level of a file, from where it lives (test plan, section 5.2). */
function levelOf(file) {
  if (file.startsWith('e2e/') || file.startsWith('web/test/visual/')) return 'E2E';
  if (file.startsWith('api/test/integration/')) return 'integration';
  return 'unit';
}

/** tag -> set of files, for `FR-xx` (not `NFR-xx`) and `AC-xx.y`. */
function indexTags(files) {
  const index = new Map();
  const texts = new Map();
  for (const file of files) {
    const text = read(file);
    texts.set(file, text);
    for (const match of text.matchAll(/(?<![A-Za-z])(FR-\d{2}|AC-\d{2}\.\d)(?!\d)/g)) {
      if (!index.has(match[1])) index.set(match[1], new Set());
      index.get(match[1]).add(file);
    }
  }
  return { index, texts };
}

/**
 * Paths of a matrix cell. A path is written as a code span; a long one is written as two
 * code spans, the folder (ending in "/") and the file name, so that it can wrap in the PDF.
 */
function pathsIn(cell) {
  const paths = [];
  const spans = [...cell.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
  for (let i = 0; i < spans.length; i += 1) {
    const span = spans[i];
    if (!span.includes('/') && !/\.[a-z]{2,5}$/i.test(span)) continue; // a word, not a path
    if (/\s/.test(span)) continue; // a command or a sentence, not a path
    if (span.endsWith('/') && spans[i + 1] && !spans[i + 1].includes('/')) {
      paths.push(span + spans[i + 1]);
      i += 1;
    } else {
      paths.push(span); // a full path, or a file in the repository root such as README.md
    }
  }
  return paths;
}

/** Tests named by title: `folder/` `file` › "part of the title". */
function namedTestsIn(cell) {
  const named = [];
  for (const match of cell.matchAll(/`([^`]+\/)`\s*`([^`/]+)`\s*›\s*"([^"]+)"/g)) {
    named.push({ file: match[1] + match[2], title: match[3] });
  }
  return named;
}

/** Section 3 (one row per FR) and section 5 (FRs that are not fully met) of the matrix. */
function readMatrix() {
  const rows = new Map();
  const duplicates = [];
  const notMetSection = new Set();
  let section = '';
  for (const line of read(MATRIX).split(/\r?\n/)) {
    const heading = /^## (\d+)\b/.exec(line);
    if (heading) section = heading[1];
    const row = /^\| (FR-\d{2})\b/.exec(line);
    if (!row) continue;
    if (section === '5') notMetSection.add(row[1]);
    if (section !== '3') continue;
    const [, , code, tests, status] = cells(line);
    if (rows.has(row[1])) duplicates.push(row[1]);
    rows.set(row[1], {
      id: row[1],
      code: code ?? '',
      tests: tests ?? '',
      status: STATUSES.find((value) => (status ?? '').replace(/\*/g, '').startsWith(value)),
      statusText: status ?? '',
    });
  }
  return { rows, duplicates, notMetSection };
}

function main() {
  const problems = [];
  const requirements = readSrs();
  const testFiles = findTestFiles();
  const { index, texts } = indexTags(testFiles);
  const { rows, duplicates, notMetSection } = readMatrix();

  // R1
  for (const id of requirements.keys()) {
    if (!rows.has(id)) problems.push(`R1 ${id}: no row in section 3 of ${MATRIX}`);
  }
  for (const id of rows.keys()) {
    if (!requirements.has(id)) problems.push(`R1 ${id}: row in the matrix, but not in the SRS`);
  }
  for (const id of duplicates) problems.push(`R1 ${id}: more than one row in section 3`);

  const results = [];
  for (const requirement of [...requirements.values()].sort(
    (a, b) => frNumber(a.id) - frNumber(b.id),
  )) {
    const row = rows.get(requirement.id);
    if (!row) continue;
    const { id, priority, method } = requirement;

    // R2
    const codePaths = pathsIn(row.code);
    const evidencePaths = pathsIn(row.tests);
    for (const path of [...codePaths, ...evidencePaths]) {
      if (!exists(path)) problems.push(`R2 ${id}: ${path} does not exist`);
    }

    // (a) direct tag, (b) criterion tag, (c) test named by title
    const direct = new Set(index.get(id) ?? []);
    const viaCriterion = new Set();
    const criteria = [...new Set(row.tests.match(/AC-\d{2}\.\d/g) ?? [])];
    for (const criterion of criteria) {
      const files = index.get(criterion);
      if (!files) {
        problems.push(`R3 ${id}: ${criterion} is listed in the matrix but tags no test file`);
        continue;
      }
      for (const file of files) viaCriterion.add(file);
    }
    const named = new Set();
    for (const { file, title } of namedTestsIn(row.tests)) {
      if (!texts.has(file)) {
        problems.push(`R4 ${id}: ${file} is not a test file under ${TEST_ROOTS.join(', ')}`);
      } else if (!texts.get(file).includes(title)) {
        problems.push(`R4 ${id}: no test with "${title}" in ${file}`);
      } else {
        named.add(file);
      }
    }
    const tests = new Set([...direct, ...viaCriterion, ...named]);
    const levels = { unit: 0, integration: 0, E2E: 0 };
    for (const file of tests) levels[levelOf(file)] += 1;

    // R5
    if (!row.status) {
      problems.push(`R5 ${id}: unknown status "${row.statusText}"`);
    }

    // R6, R7
    if (priority === 'M' && row.status) {
      if (row.status === 'Met' && tests.size === 0) {
        problems.push(`R6 ${id}: Must requirement with the status "Met" but no test was found`);
      }
      const withoutTest = /^Met \((inspection|demonstration)\)$/.exec(row.status);
      if (withoutTest && tests.size === 0) {
        if (method.toLowerCase() !== withoutTest[1]) {
          problems.push(
            `R7 ${id}: status "${row.status}" but the SRS asks for verification by ${method}`,
          );
        }
        const documents = evidencePaths.filter((path) => !TEST_FILE.test(path));
        if (documents.length === 0) {
          problems.push(`R7 ${id}: verified without a test, but the row names no evidence file`);
        }
      }
      if (row.status === 'Not built') {
        problems.push(`R7 ${id}: a Must requirement cannot be "Not built"; use "Not met"`);
      }
    }

    // R8
    if (row.status && !FULLY_MET.has(row.status) && !notMetSection.has(id)) {
      problems.push(`R8 ${id}: status "${row.status}" but not listed in section 5 of the matrix`);
    }
    if (row.status && FULLY_MET.has(row.status) && notMetSection.has(id)) {
      problems.push(`R8 ${id}: listed in section 5 but its status is "${row.status}"`);
    }

    results.push({
      id,
      priority,
      method,
      status: row.status ?? row.statusText,
      criteria,
      direct: direct.size,
      viaCriterion: viaCriterion.size,
      named: named.size,
      tests: [...tests].sort(),
      levels,
    });
  }

  const must = results.filter((result) => result.priority === 'M');
  const summary = {
    requirements: requirements.size,
    must: must.length,
    testFiles: testFiles.length,
    mustWithTest: must.filter((result) => result.tests.length > 0).length,
    mustByInspectionOrDemonstration: must.filter(
      (result) => result.tests.length === 0 && FULLY_MET.has(result.status),
    ).length,
    mustNotFullyMet: must.filter((result) => !FULLY_MET.has(result.status)).length,
    mustUncovered: must
      .filter((result) => result.tests.length === 0 && result.status === 'Met')
      .map((result) => result.id),
    withDirectTag: results.filter((result) => result.direct > 0).length,
    problems: problems.length,
  };

  if (JSON_OUT) {
    print(JSON.stringify({ summary, problems, results }, null, 2));
  } else {
    if (!QUIET) {
      print('FR     Pri  SRS method     Tests (unit/integration/E2E)  FR tag  Status');
      for (const result of results) {
        const { unit, integration, E2E } = result.levels;
        print(
          [
            result.id.padEnd(6),
            result.priority.padEnd(4),
            result.method.padEnd(14),
            `${String(result.tests.length).padStart(2)} (${unit}/${integration}/${E2E})`.padEnd(29),
            (result.direct > 0 ? 'yes' : '-').padEnd(7),
            result.status,
          ].join(' '),
        );
      }
      print('');
    }
    print(`Functional requirements in the SRS : ${summary.requirements}`);
    print(`Test files searched                : ${summary.testFiles}`);
    print(`FRs with a direct FR-xx tag        : ${summary.withDirectTag}`);
    print(`Must FRs                           : ${summary.must}`);
    print(`  with at least one test           : ${summary.mustWithTest}`);
    print(`  met by inspection/demonstration  : ${summary.mustByInspectionOrDemonstration}`);
    print(`  not fully met (matrix section 5) : ${summary.mustNotFullyMet}`);
    if (problems.length > 0) {
      print(`\n${problems.length} problem(s):`);
      for (const problem of problems) print(`  - ${problem}`);
      print('\nTRACE CHECK FAILED');
    } else {
      print('\nTRACE CHECK PASSED: every Must FR has a test or is recorded in the matrix.');
    }
  }
  process.exit(problems.length > 0 ? 1 : 0);
}

main();
