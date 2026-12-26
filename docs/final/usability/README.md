# Usability evaluation kit

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.0 |
| Date | 2026-11-16 |
| Owner | Duhan Kaan Şenol (`ThatsKafiBRO`) – Requirements & UX Engineer |
| Related tasks | T-80 (this kit and the report), T-56 (NFR-07, NFR-08), T-59 (user flows), T-47 (end-to-end tests) |
| Related stories | Process task; the evaluated journey covers US-01, US-02, US-08 … US-13 |

This folder holds everything needed to run the usability evaluation of the Final sprint and to turn the answers into numbers. The report is [`../Usability-Evaluation.md`](../Usability-Evaluation.md).

## Files

| File | What it is | Who uses it |
|---|---|---|
| [`01-task-script.md`](01-task-script.md) | Facilitator guide: preparation, what to say, the three tasks, what to time, when a hint counts as help | Facilitator |
| [`02-sus-questionnaire.md`](02-sus-questionnaire.md) | The standard 10-item System Usability Scale form; print one per participant | Participant |
| [`03-results-template.md`](03-results-template.md) | Observation sheet per participant and the rules for filling in `results.csv` | Facilitator |
| [`results.csv`](results.csv) | The raw data: one row per participant. Committed with the header row only until the sessions are held | Facilitator |
| [`sus-score.mjs`](sus-score.mjs) | Computes the SUS scores and the time-on-task figures from `results.csv` and compares them with the NFR targets | Report author |

## What is measured

| NFR | Metric | Target | Source |
|---|---|---|---|
| NFR-07 | Median time from the registration screen being opened to the score being shown; share of participants who get there without help | ≤ 5 min; ≥ 80 % | Stopwatch laps in `results.csv` (QM-07) |
| NFR-08 | Mean SUS score; number of participants | ≥ 70; ≥ 5 classmates who are not team members | SUS answers in `results.csv` (QM-08) |

The third task (find the history) is timed for information. It has no target in the NFR document.

## How to use the kit

1. Read `01-task-script.md` and prepare the laptop as described there.
2. Run one session per participant (about 15 minutes). Fill in one observation sheet from `03-results-template.md` and collect one SUS form.
3. Type one row per participant into `results.csv`.
4. Run the calculation from the repository root:

   ```bash
   node docs/final/usability/sus-score.mjs
   ```

   It prints a Markdown table per participant and the comparison with the targets. It stops with an error when a value is missing or out of range, so a typing mistake cannot become a score.
5. Run `/task T-80` again. The report is then completed from `results.csv` and the observation notes.

`node docs/final/usability/sus-score.mjs --self-test` checks the formula against known SUS values. It uses no participant data.

## Rules

- **Real answers only.** No row of `results.csv` may be estimated, completed from memory or invented. A participant who did not answer every SUS item is left out of the SUS mean and counted as such.
- **No personal data.** Participants are `P1`, `P2`, … Names, student numbers and email addresses are not written down anywhere in the repository. In the test the participant registers with an invented user name and an `@example.com` address.
- **Not team members.** NFR-08 asks for classmates outside Team 16 who have not seen the product before.
