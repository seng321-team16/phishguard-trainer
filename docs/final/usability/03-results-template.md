# Usability test – results template

| Field | Value |
|---|---|
| Version | 1.0 |
| Date | 2026-11-16 |
| Owner | Duhan Kaan Şenol (`ThatsKafiBRO`) – Requirements & UX Engineer |
| Related tasks | T-80; measures QM-07 (NFR-07) and QM-08 (NFR-08) |

Section 1 is the paper sheet for one participant. Section 2 says how the sheets become rows of `results.csv`. Section 3 is the place for the observation notes that the report needs.

---

## 1 Observation sheet (print one per participant)

Participant code: `P__`  Date: `____-__-__`  Facilitator: `________`

Browser and version: `________`  Screen size: `________`  Laptop: `________`

Confirmed by the participant: not a member of Team 16 ☐  has not seen the product before ☐  agrees to take part ☐

### Stopwatch (one clock, lap times as `mm:ss`)

| Lap | Moment | Clock |
|---|---|---|
| t0 | Registration screen opened (clock starts) | `00:00` |
| 1 | Home screen shown after login (end of T1) | `__:__` |
| 2 | Session summary with the score shown (end of T2) | `__:__` |
| 3 | Facilitator finished reading task T3 (start of T3) | `__:__` |
| 4 | Participant reads the correct score from the history (end of T3) | `__:__` |

### Tasks

| Task | Completed | Level 1 hints | Level 2 hints | Errors and detours (what, where) |
|---|---|---|---|---|
| T1 Register and log in | yes ☐ no ☐ | `__` | `__` | |
| T2 Complete one session | yes ☐ no ☐ | `__` | `__` | |
| T3 Find the history | yes ☐ no ☐ | `__` | `__` | |

Registration attempts until the account was created: `__`  Scenarios in the session: `__`  Score shown on the summary: `__`

### Observations (screen, what happened, what the participant said)

| # | Screen (`SCR-xx`) | Observation |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |
| 4 | | |

### Closing questions

| Question | Answer |
|---|---|
| What was the hardest part? | |
| Was anything surprising or unclear? | |
| What would you change first? | |

SUS form collected and complete (ten items, one mark each): yes ☐ no ☐

---

## 2 From the sheets to `results.csv`

One row per participant, in the order of the sessions. The file is plain comma-separated text with a header row; do not add, remove or rename columns. Text in `notes` must not contain a comma or a line break.

| Column | Value | From |
|---|---|---|
| `participant` | `P1`, `P2`, … | Sheet |
| `date` | `YYYY-MM-DD` | Sheet |
| `browser` | For example `Chrome 142` | Sheet |
| `t1_register_login_s` | Seconds from t0 to lap 1 | Lap 1 |
| `t2_session_s` | Seconds from lap 1 to lap 2 | Lap 2 − lap 1 |
| `t3_history_s` | Seconds from lap 3 to lap 4 | Lap 4 − lap 3 |
| `t1_completed`, `t2_completed`, `t3_completed` | `yes` or `no` | Tasks table |
| `t1_hints`, `t2_hints`, `t3_hints` | Number of level 1 and level 2 hints together (level 0 is not counted) | Tasks table |
| `scenarios` | Number of scenarios in the session (10 unless the participant changed it) | Sheet |
| `sus1` … `sus10` | The marked box, `1` to `5` | SUS form |
| `notes` | Short remark, optional | Sheet |

Rules:

- Convert `mm:ss` to seconds (`03:25` → `205`). Whole seconds.
- **A task that was not completed:** write `no` and leave its time cell **empty**. Do not write the time at which the task was stopped.
- **An incomplete SUS form** (an item without a mark or with two marks): leave **all ten** `sus` cells of that row empty. The participant still counts for the times, but not for the SUS mean.
- Never fill an empty cell with a guess, an average or a value remembered later. An empty cell is a result.
- The practice run with a team member is not entered.

What the script derives from a row:

| Figure | Formula |
|---|---|
| Time on task for NFR-07 | `t1_register_login_s + t2_session_s`, only when T1 and T2 were both completed |
| Finished without help | T1 and T2 completed **and** `t1_hints + t2_hints = 0` |
| SUS score | (Σ odd items (answer − 1) + Σ even items (5 − answer)) × 2.5 |

## 3 Observation notes for the report

After the sessions, copy the observations of all sheets into this table (or paste them into the chat when running `/task T-80` again). One row per problem; if several participants had the same problem, list their codes. The report builds its findings and fixes from this table.

| # | Screen | Problem observed | Participants | Task affected | Quote or detail |
|---|---|---|---|---|---|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |
| 4 | | | | | |
| 5 | | | | | |

Session facts for the report:

| Fact | Value |
|---|---|
| Dates of the sessions | |
| Place | |
| Facilitator(s) | |
| Laptop (model, processor, memory, operating system) | |
| Browser and version | |
| Screen size and zoom | |
| Product version (commit or tag) | |
| Number of participants; how they were recruited | |
