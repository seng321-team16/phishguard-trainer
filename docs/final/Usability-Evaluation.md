# Usability Evaluation

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 0.1 (draft – method and kit ready, **sessions not held yet, no results**) |
| Date | 2026-11-16 |
| Owner | Duhan Kaan Şenol (`ThatsKafiBRO`) – Requirements & UX Engineer |
| Team | SENG 321 – Team 16 |
| Related tasks | T-80 (this document and `docs/final/usability/`), T-56 (NFR-07, NFR-08, QM-07, QM-08), T-59 (user flows), T-47 (end-to-end test report, defect E2E-D01), T-79 (traceability: NFR-07 and NFR-08 open), T-89 (final submission) |
| Related stories | Process task; the evaluated journey covers US-01, US-02, US-08 … US-13 |

---

## 1 Summary

| Question | Answer |
|---|---|
| What is evaluated? | Whether a first-time user can register, complete a first training session and find the score history, and how usable they judge the product (System Usability Scale). |
| Which requirements does it verify? | **NFR-07** (first session within 5 minutes, without help) and **NFR-08** (SUS score of at least 70 from at least 5 classmates). |
| Is the evaluation done? | **No.** The sessions need people and have not been held on the date of this version. This version fixes the method and delivers the material in [`usability/`](usability/README.md). |
| What are the results? | **None yet.** Sections 5 to 8 are empty on purpose. No score, time or finding in this document is estimated or invented; they are written only from the filled-in `usability/results.csv` and the observation sheets. |
| Status of NFR-07 and NFR-08 | **Open – not measured.** They must not be reported as met in the final submission until version 1.0 of this document exists. |

---

## 2 Goals and targets

The targets are those of `docs/sprint-2/02-Non-Functional-Requirements-and-Quality-Measures.md` (sections 2.3 and 3.2). They were fixed in Sprint 2, before any measurement.

| NFR | Measure | Formula | Target |
|---|---|---|---|
| NFR-07 learnability | QM-07 median time on task | Median of the participants' times from the registration screen being opened to the score being shown | ≤ 5 min |
| NFR-07 learnability | QM-07 share without help | Participants who finished without a hint ÷ all participants × 100 | ≥ 80 % |
| NFR-08 operability | QM-08 mean SUS score | Per participant: (Σ odd items (answer − 1) + Σ even items (5 − answer)) × 2.5; then the mean over participants | ≥ 70 |
| NFR-08 operability | Number of participants | Classmates who are not team members | ≥ 5 |

Finding the history (task T3) is timed for information only; the NFR document sets no target for it.

When a target is missed, the action of QM-07 and QM-08 applies: list where participants lost time, fix the top problems, and re-test the changed step with 2 users. The score and the findings are reported even when the target is missed.

---

## 3 Method

| Item | Choice |
|---|---|
| Type | Moderated usability test, one participant at a time, followed by the SUS questionnaire |
| Participants | At least 5 classmates outside Team 16 who have not seen the product; identified only as `P1`, `P2`, … |
| Environment | Demo laptop, complete stack from `docker compose up`, `http://localhost:8080`, Chrome, private window, 1366×768 or larger, zoom 100 % |
| Tasks | T1 register and log in (FLOW-01); T2 complete one session until the score is shown (FLOW-03); T3 find the history and read the score of the session just finished (FLOW-04) |
| Timing | One stopwatch with lap times. The clock for NFR-07 starts when the registration screen is opened and stops when the session summary shows the score (T1 + T2). |
| Help | The facilitator does not help. A hint that names an area or a control counts as help; repeating the task does not. A participant finished "without help" when T1 and T2 were completed with no such hint. |
| Questionnaire | The standard 10-item SUS, unchanged, on paper, directly after the tasks |
| Qualitative data | Observation sheet per participant (errors, detours, quotes) and three closing questions |
| Calculation | `node docs/final/usability/sus-score.mjs` reads `usability/results.csv`. It rejects missing and out-of-range values instead of filling them. |

The complete facilitator guide, the form and the sheets are in the kit:

| File | Content |
|---|---|
| [`usability/01-task-script.md`](usability/01-task-script.md) | Preparation, introduction text, the three tasks, hint rules, what to watch for |
| [`usability/02-sus-questionnaire.md`](usability/02-sus-questionnaire.md) | The SUS form and the scoring rule |
| [`usability/03-results-template.md`](usability/03-results-template.md) | Observation sheet, rules for `results.csv`, table for the observation notes |
| [`usability/results.csv`](usability/results.csv) | Raw data; header row only in this version |
| [`usability/sus-score.mjs`](usability/sus-score.mjs) | The calculation, with a self-test of the formula |

### 3.1 Rules that protect the result

- **Real answers only.** A row is entered only from a paper sheet of a session that took place. Empty cells stay empty: the time of a task that was not completed is not used, and an incomplete SUS form is not scored.
- **No personal data.** No names, student numbers or email addresses are stored. Participants register with invented data and an `@example.com` address.
- **Targets do not move.** The thresholds of section 2 are not changed after the data is seen.

### 3.2 Limits of the method

- Five to eight participants find the frequent problems but give a wide range for the SUS mean; the score is an indication, not a precise measurement.
- Classmates of a software engineering course are more used to web applications than the primary user of the SRS (a person without security training). The result is therefore more likely too good than too bad.
- A participant who is watched works more carefully than alone. Times are those of a first use under observation.

---

## 4 What the automated checks already say

The usability test is the only check with real users. Before it, the following facts are known from the end-to-end test report (`docs/final/E2E-Test-Report.md`); they are places to watch, not results of this evaluation.

| Known fact | Source | What to watch in the sessions |
|---|---|---|
| For 3 of the 30 seed scenarios the *Next scenario* button lay below the visible part of the feedback panel at 1366×768 (defect E2E-D01, severity Low). It was fixed on 2026-11-17; the button is now visible without scrolling for all 30 seed scenarios. | E2E report, section 8 | Is the button found at once on SCR-05? A participant who has to look for it is a new observation, not E2E-D01. |
| After a successful registration the user is sent to the login screen and must log in (design choice of FLOW-01). | User flows, FLOW-01 | Is the second step expected? It is inside the NFR-07 clock. |
| The password must have 12 to 128 characters. | SRS FR-01, FLOW-01 step 3 | How many registration attempts are needed? |
| Automated accessibility scan: 0 violations; keyboard-only journey passes. | E2E report | No action; reported under NFR-10 … NFR-14, not here. |

---

## 5 Sessions and participants

*Not available – the sessions have not been held.* To be filled from `usability/03-results-template.md`, section 3 (dates, place, facilitator, laptop, browser, product version, number of participants).

## 6 Results

*Not available – no data.* `usability/results.csv` contains no participant row; `sus-score.mjs` refuses to compute on it. This section will hold the per-participant table and the comparison with the targets, as printed by the script.

| Measure | Result | Target | Verdict |
|---|---|---|---|
| Participants | not measured | ≥ 5 | open |
| QM-07 median time, registration screen → score | not measured | ≤ 5 min | open |
| QM-07 finished without help | not measured | ≥ 80 % | open |
| QM-08 mean SUS score | not measured | ≥ 70 | open |
| T3 median time to find the history | not measured | none (for information) | – |

## 7 Findings

*Not available.* To be written from the observation sheets: one row per problem with the screen, the number of participants affected, the task and a severity.

## 8 Fixes

*Not available.* For each finding of section 7: what is changed, in which task or issue, and whether the changed step was re-tested with 2 users (action of QM-07).

---

## 9 Next steps

| # | Step | Who |
|---|---|---|
| 1 | Hold the sessions with at least 5 classmates, following `usability/01-task-script.md`. | Duhan Kaan Şenol |
| 2 | Enter one row per participant in `usability/results.csv`; copy the observations into `usability/03-results-template.md`, section 3. | Duhan Kaan Şenol |
| 3 | Run `/task T-80` again: sections 5 to 8 are completed from the data, the version becomes 1.0, the PDF is regenerated, and the change is committed as a `fix:` of T-80. | Duhan Kaan Şenol |
| 4 | Set NFR-07 and NFR-08 in the traceability matrix (`Requirements-Traceability.md`) and in the final submission (T-89) to the measured result. | Duhan Kaan Şenol, Furkan Berkay Öztürk |

---

## Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 0.1 | 2026-11-16 | Duhan Kaan Şenol | Method, targets and evaluation kit (task T-80, automated part). No results: the sessions are the manual part of the task. |
