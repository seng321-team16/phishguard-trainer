#!/usr/bin/env node
// Computes the usability figures of task T-80 from results.csv:
//   - SUS score per participant and the mean (QM-08, NFR-08: mean >= 70 with >= 5 participants)
//   - time on task and share without help (QM-07, NFR-07: median <= 300 s, >= 80 % without help)
//
//   node docs/final/usability/sus-score.mjs [path/to/results.csv]
//   node docs/final/usability/sus-score.mjs --self-test
//
// The script never fills a gap: a missing or out-of-range value is an error,
// except the documented empty cells (time of a task that was not completed,
// all ten SUS cells of an incomplete form).

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const COLUMNS = [
  'participant',
  'date',
  'browser',
  't1_register_login_s',
  't2_session_s',
  't3_history_s',
  't1_completed',
  't2_completed',
  't3_completed',
  't1_hints',
  't2_hints',
  't3_hints',
  'scenarios',
  ...Array.from({ length: 10 }, (_, i) => `sus${i + 1}`),
  'notes',
];

export const TARGETS = { susMean: 70, participants: 5, medianSeconds: 300, withoutHelpPercent: 80 };

/** SUS score of one participant from ten answers (1..5). */
export function susScore(answers) {
  if (answers.length !== 10 || answers.some((a) => !Number.isInteger(a) || a < 1 || a > 5)) {
    throw new Error('a SUS form needs ten whole-number answers from 1 to 5');
  }
  const sum = answers.reduce((acc, a, i) => acc + (i % 2 === 0 ? a - 1 : 5 - a), 0);
  return sum * 2.5;
}

export function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function mean(values) {
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
}

/** Parses the CSV text into validated participant rows. Throws with every problem found. */
export function parseResults(text) {
  const lines = text
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '');
  if (lines.length === 0) throw new Error('the file is empty');
  const header = lines[0].split(',').map((cell) => cell.trim());
  if (header.join(',') !== COLUMNS.join(',')) {
    throw new Error(`the header row must be exactly:\n${COLUMNS.join(',')}`);
  }

  const problems = [];
  const seen = new Set();
  const rows = lines.slice(1).map((line, index) => {
    const where = `row ${index + 2}`;
    const cells = line.split(',').map((cell) => cell.trim());
    if (cells.length !== COLUMNS.length) {
      problems.push(
        `${where}: ${cells.length} cells, expected ${COLUMNS.length} (no commas inside notes)`,
      );
      return null;
    }
    const raw = Object.fromEntries(COLUMNS.map((name, i) => [name, cells[i]]));
    const fail = (message) => problems.push(`${where} (${raw.participant || '?'}): ${message}`);

    if (!/^P\d+$/.test(raw.participant)) fail('participant must be P1, P2, …');
    if (seen.has(raw.participant)) fail('participant code is used twice');
    seen.add(raw.participant);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) fail('date must be YYYY-MM-DD');

    const count = (name) => {
      if (!/^\d+$/.test(raw[name])) {
        fail(`${name} must be a whole number`);
        return null;
      }
      return Number(raw[name]);
    };

    const tasks = ['t1', 't2', 't3'].map((task) => {
      const timeName = COLUMNS.find((c) => c.startsWith(`${task}_`) && c.endsWith('_s'));
      const done = raw[`${task}_completed`];
      if (done !== 'yes' && done !== 'no') fail(`${task}_completed must be yes or no`);
      let seconds = null;
      if (done === 'yes') {
        if (!/^\d+$/.test(raw[timeName]) || Number(raw[timeName]) === 0) {
          fail(`${timeName} must be a whole number of seconds greater than 0`);
        } else {
          seconds = Number(raw[timeName]);
        }
      } else if (raw[timeName] !== '') {
        fail(`${timeName} must be empty because the task was not completed`);
      }
      return { completed: done === 'yes', seconds, hints: count(`${task}_hints`) };
    });

    const scenarios = count('scenarios');
    if (scenarios !== null && (scenarios < 1 || scenarios > 20)) fail('scenarios must be 1 to 20');

    const susCells = Array.from({ length: 10 }, (_, i) => raw[`sus${i + 1}`]);
    let sus = null;
    if (susCells.every((cell) => cell === '')) {
      sus = null; // incomplete form, documented case
    } else if (susCells.every((cell) => /^[1-5]$/.test(cell))) {
      sus = susScore(susCells.map(Number));
    } else {
      fail('sus1 … sus10 must all be 1 to 5, or all empty for an incomplete form');
    }

    const [t1, t2, t3] = tasks;
    const journeyDone = t1.completed && t2.completed;
    return {
      participant: raw.participant,
      date: raw.date,
      browser: raw.browser,
      t1,
      t2,
      t3,
      scenarios,
      journeySeconds:
        journeyDone && t1.seconds !== null && t2.seconds !== null ? t1.seconds + t2.seconds : null,
      withoutHelp: journeyDone && t1.hints === 0 && t2.hints === 0,
      sus,
      notes: raw.notes,
    };
  });

  if (problems.length > 0) throw new Error(problems.join('\n'));
  return rows;
}

/** Aggregates validated rows into the figures of QM-07 and QM-08. */
export function summarise(rows) {
  const n = rows.length;
  const susScores = rows.filter((r) => r.sus !== null).map((r) => r.sus);
  const journeyTimes = rows.filter((r) => r.journeySeconds !== null).map((r) => r.journeySeconds);
  const historyTimes = rows.filter((r) => r.t3.seconds !== null).map((r) => r.t3.seconds);
  const withoutHelp = rows.filter((r) => r.withoutHelp).length;
  const susMean = mean(susScores);
  const journeyMedian = median(journeyTimes);
  const withoutHelpPercent = n === 0 ? null : (withoutHelp / n) * 100;
  return {
    participants: n,
    susForms: susScores.length,
    susMean,
    susMin: susScores.length ? Math.min(...susScores) : null,
    susMax: susScores.length ? Math.max(...susScores) : null,
    journeyCompleted: journeyTimes.length,
    journeyMedian,
    journeyMin: journeyTimes.length ? Math.min(...journeyTimes) : null,
    journeyMax: journeyTimes.length ? Math.max(...journeyTimes) : null,
    historyCompleted: historyTimes.length,
    historyMedian: median(historyTimes),
    withoutHelp,
    withoutHelpPercent,
    nfr07:
      n >= TARGETS.participants &&
      journeyMedian !== null &&
      journeyMedian <= TARGETS.medianSeconds &&
      withoutHelpPercent >= TARGETS.withoutHelpPercent,
    nfr08: susScores.length >= TARGETS.participants && susMean >= TARGETS.susMean,
    enoughParticipants: n >= TARGETS.participants,
  };
}

const clock = (seconds) =>
  seconds === null
    ? '–'
    : `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;
const num = (value, digits = 1) => (value === null ? '–' : value.toFixed(digits));

export function report(rows, s) {
  const out = [];
  out.push(
    '| Participant | T1 register + login | T2 session | T1 + T2 (NFR-07) | Without help | T3 history | SUS |',
  );
  out.push('|---|---|---|---|---|---|---|');
  for (const r of rows) {
    const cell = (t) =>
      t.completed
        ? `${clock(t.seconds)}${t.hints ? ` (${t.hints} hint${t.hints > 1 ? 's' : ''})` : ''}`
        : 'not completed';
    out.push(
      `| ${r.participant} | ${cell(r.t1)} | ${cell(r.t2)} | ${clock(r.journeySeconds)} | ${r.withoutHelp ? 'yes' : 'no'} | ${cell(r.t3)} | ${r.sus === null ? 'form incomplete' : num(r.sus)} |`,
    );
  }
  out.push('');
  out.push('| Measure | Result | Target | Verdict |');
  out.push('|---|---|---|---|');
  const verdict = (ok) =>
    !s.enoughParticipants ? 'Not valid: fewer than 5 participants' : ok ? 'Pass' : 'Fail';
  out.push(
    `| Participants | ${s.participants} (${s.susForms} complete SUS forms) | ≥ ${TARGETS.participants} | ${s.enoughParticipants && s.susForms >= TARGETS.participants ? 'Pass' : 'Fail'} |`,
  );
  out.push(
    `| QM-07 median time, registration screen → score (${s.journeyCompleted} of ${s.participants} completed; min ${clock(s.journeyMin)}, max ${clock(s.journeyMax)}) | ${clock(s.journeyMedian)} (${num(s.journeyMedian, 0)} s) | ≤ 5:00 | ${verdict(s.journeyMedian !== null && s.journeyMedian <= TARGETS.medianSeconds)} |`,
  );
  out.push(
    `| QM-07 finished without help | ${s.withoutHelp} of ${s.participants} (${num(s.withoutHelpPercent, 0)} %) | ≥ ${TARGETS.withoutHelpPercent} % | ${verdict(s.withoutHelpPercent !== null && s.withoutHelpPercent >= TARGETS.withoutHelpPercent)} |`,
  );
  out.push(
    `| QM-08 mean SUS score (min ${num(s.susMin)}, max ${num(s.susMax)}) | ${num(s.susMean)} | ≥ ${TARGETS.susMean} | ${s.susForms >= TARGETS.participants ? (s.susMean >= TARGETS.susMean ? 'Pass' : 'Fail') : 'Not valid: fewer than 5 complete forms'} |`,
  );
  out.push(
    `| T3 median time to find the history (${s.historyCompleted} of ${s.participants} completed) | ${clock(s.historyMedian)} | none (for information) | – |`,
  );
  out.push('');
  out.push(`NFR-07: ${s.nfr07 ? 'met' : 'not met'}. NFR-08: ${s.nfr08 ? 'met' : 'not met'}.`);
  return out.join('\n');
}

function selfTest() {
  const header = COLUMNS.join(',');
  const checks = [
    ['all answers 3 give 50', susScore(Array(10).fill(3)) === 50],
    ['best answers give 100', susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]) === 100],
    ['worst answers give 0', susScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5]) === 0],
    ['4/2 pattern gives 75', susScore([4, 2, 4, 2, 4, 2, 4, 2, 4, 2]) === 75],
    ['mixed form gives 72.5', susScore([4, 2, 4, 1, 3, 2, 5, 2, 4, 4]) === 72.5],
    ['median of an even list', median([4, 1, 3, 2]) === 2.5],
    ['median of an odd list', median([9, 1, 5]) === 5],
    ['header only gives no rows', parseResults(`${header}\n`).length === 0],
    [
      'answer 6 is rejected',
      (() => {
        try {
          parseResults(
            `${header}\nP1,2026-12-01,X,60,120,20,yes,yes,yes,0,0,0,10,6,2,4,2,4,2,4,2,4,2,\n`,
          );
          return false;
        } catch {
          return true;
        }
      })(),
    ],
    [
      'time of a failed task must be empty',
      (() => {
        try {
          parseResults(
            `${header}\nP1,2026-12-01,X,60,120,20,yes,no,yes,0,0,0,10,4,2,4,2,4,2,4,2,4,2,\n`,
          );
          return false;
        } catch {
          return true;
        }
      })(),
    ],
    [
      'row arithmetic (synthetic row, not participant data)',
      (() => {
        const [r] = parseResults(
          `${header}\nP1,2026-12-01,X,60,120,20,yes,yes,yes,0,1,0,10,4,2,4,2,4,2,4,2,4,2,\n`,
        );
        const s = summarise([r]);
        return (
          r.journeySeconds === 180 &&
          r.withoutHelp === false &&
          r.sus === 75 &&
          s.nfr08 === false &&
          s.nfr07 === false
        );
      })(),
    ],
  ];
  let failed = 0;
  for (const [name, ok] of checks) {
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
    if (!ok) failed += 1;
  }
  console.log(
    failed === 0 ? `self-test passed (${checks.length} checks)` : `self-test FAILED (${failed})`,
  );
  return failed === 0 ? 0 : 1;
}

function main(argv) {
  if (argv.includes('--self-test')) return selfTest();
  const here = dirname(fileURLToPath(import.meta.url));
  const file = argv.find((a) => !a.startsWith('--')) ?? join(here, 'results.csv');
  let rows;
  try {
    rows = parseResults(readFileSync(file, 'utf8'));
  } catch (error) {
    console.error(`Cannot use ${file}:\n${error.message}`);
    return 1;
  }
  if (rows.length === 0) {
    console.error(
      `${file} has no participant rows yet. Nothing is computed: scores come from real answers only.`,
    );
    return 2;
  }
  const summary = summarise(rows);
  console.log(report(rows, summary));
  if (!summary.enoughParticipants) {
    console.error(
      `\nOnly ${rows.length} participant(s): NFR-07 and NFR-08 need at least ${TARGETS.participants}.`,
    );
  }
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exitCode = main(process.argv.slice(2));
}
