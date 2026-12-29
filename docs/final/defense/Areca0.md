# Personal Defence Notes – Furkan Berkay Öztürk

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.2 |
| Date | 2026-12-30 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Team | SENG 321 – Team 16 |
| Related tasks | T-86 (this document); the 11 other tasks of the owner, listed in section 2; T-83 ([demo script](../Demo-Script.md) and [defence outline](../Defense-Outline.md)) |
| Related stories | Process; the tasks described here serve US-06 and US-15 |

---

## 1 How to use these notes

- Read this document before the jury. It is the preparation itself.
- Section 2 is the list of all my tasks. Section 3 explains each one: what was built, the key files, the main decision, and the "Defense" questions of the task file with a short answer.
- Section 4 has the four questions of the defence outline that I answer first. Section 5 has five more questions I may get about my area. Section 6 lists the weak points that I say openly, before somebody asks.
- **Version 1.0 described the working copy on 16 November 2026. Version 1.1 brings the statements to the state of the official repository (`seng321-team16/phishguard-trainer`) on 26 December 2026.** Where a statement still describes 16 November, it says so. File paths are given from the repository root. Numbers are quoted from the code, the tests or the reports and name their source. If a document is updated before the defence, the document wins.
- The four tasks that were not done on 16 November (T-66, T-72, T-52-F, T-89) have been delivered. Release `v1.0.0` is published, NFR-17 is met, and contribution PR #199 was merged on 27 December. T-83 is under review in PR #201. T-86 is prepared for transfer. The presentation plan and Q32 answer are agreed; rehearsal and fallback recording remain unverified.
- My parts on the defence day (from the outline and the demo script):

| Part | What I do |
|---|---|
| Slides 1, 12, 13 and 14 (planned) | Introduction (0:20), Scrum process (0:50), AI use (0:40), limitations and conclusion (0:45). Total: 2:35. |
| Demo block 4 (3:45 – 4:45) | Admin scenario management: create, preview, save and delete with confirmation (1:00). |
| During the whole demo | Timekeeper with a visible stopwatch; I decide when the team goes one fallback level down |
| Jury questions Q28, Q29, Q30, Q32 | Division of work; balance of contribution; what went wrong; AI tools (section 4 of these notes) |
| My personal contribution statement | "As Scrum Master I ran the stand-ups, retrospectives and sprint submissions, reviewed the scenario content, and built the admin screens for scenario management." Say it only for what is true on the defence day: see section 6, first two rows. |

---

## 2 My tasks at a glance

12 tasks: 2 in Sprint 2, 6 in Sprint 3, 4 in the Final sprint. On 26 December 2026, 10 of them are in the official repository; T-83 is under review in official PR #201, and T-86 is prepared for transfer to the official repository. The `CONTRIBUTIONS.md` update of each sprint (T-68-S2, T-68-S3, T-68-F) is owned by "each member" and is not counted here; my contribution update was merged in pull request #199 on 27 December 2026.

| Task | Title | Sprint | Story | State on 30 December 2026 (official repository) |
|---|---|---|---|---|
| T-52-S2 | Sprint 2 stand-up log and retrospective | 2 | Process | Delivered, pull request #81 |
| T-66 | Sprint 2 submission document | 2 | Process | Delivered, pull request #75 |
| T-17 | Review the scenarios for fictional domains and realism | 3 | US-06 | Delivered, pull request #160 |
| T-35 | Build the admin scenario table view | 3 | US-15 | Delivered, pull request #162 |
| T-36 | Build the admin create/edit scenario form | 3 | US-15 | Delivered, pull request #164 |
| T-37 | Implement delete confirmation | 3 | US-15 | Delivered, pull request #166 |
| T-52-S3 | Sprint 3 stand-up log and retrospective | 3 | Process | Delivered, pull request #149; both files still contain incomplete `TODO(SM)` fields |
| T-72 | Sprint 3 submission document | 3 | Process | Delivered, pull request #168 |
| T-83 | Demo script and defence presentation outline | Final | Process | Official PR #201 open; review, rehearsal and video pending |
| T-86 | Personal defence notes | Final | Process | This document; prepared for official repository submission |
| T-52-F | Final stand-up log and project retrospective | Final | Process | Delivered, pull request #196; reworded in pull request #198 to rest on the GitHub records |
| T-89 | Final submission document | Final | Process | Delivered: `docs/final/00-Final-Submission.md`, added with pull request #197 |

---

## 3 Task by task

Each task has the same four parts. **Built** – what exists. **Key files** – where to point. **Decision** – the main design decision. **Defense** – the questions of the task file with my short answer.

### 3.1 Sprint 2: process records and submission

#### T-52-S2 – Sprint 2 stand-up log and retrospective

**Built.** *State on 26 December 2026 (official repository, pull request #81).* Two documents. The stand-up log records the Sprint 2 closing stand-up of 24 November 2026, held asynchronously in WhatsApp with me as facilitator: one row per member with *Completed*, *Next steps* and *Blockers*, and closing notes. Three of five members answered; the two missing answers are written as "Not reported", and the log says that earlier formal stand-up records are not available. The retrospective of the same day has the meeting information, "what went well" and "what did not go well" per member, five proposed improvement actions for Sprint 3 with a proposed owner each, and a summary. *History:* version 1.0 of these notes described the draft 0.1 of the working copy (progress snapshot, actions A-01 … A-07, `TODO(SM)` marks); the official files are the later, shorter version described here.

**Key files.** `docs/process/sprint-2-standups.md`, `docs/process/sprint-2-retrospective.md`. Rules: `docs/sprint-1/05-Repository-Workflow-and-Git-Flow.md` (section 8).

**Decision.** Only what members answered is recorded. A missing answer is written as "Not reported", not filled in by me, and the documents say who answered and who did not.

**Defense.**

| Question | Short answer |
|---|---|
| How did the team track blockers? | Every stand-up row has a *Blockers* column; in the Sprint 2 closing stand-up the three members who answered reported none. A blocker gets an identifier `B-xx` in a blocker register with its status: B-01 … B-04 in the Sprint 3 log (section 4), B-01 … B-06 with their final status in the [Final stand-up log](../../process/final-standups.md), section 4. On 26 December: B-01 (Figma link), B-02 (CI not run, no required checks), B-03 (Node versions) and B-04 (placeholder `JWT_SECRET`) are closed; B-06 (load test not measured) is closed; B-05 (no usability session) is open. Honest limit: the blockers were found in the repository and its reports, not reported by a member at a stand-up. |
| Name one process change decided in the retrospective. | The Sprint 2 retrospective **proposed** five actions for Sprint 3, for example "Establish the CI pipeline early" (owner Ali Kaan Demiralp) and mine, "Document Scrum ceremonies regularly and collect team responses earlier". Honest result from the [project retrospective](../../process/project-retrospective.md): CI runs on GitHub since 13 December with required checks (A-08 done), but filling the stand-up logs on the day was not reached (A-02), and spreading the pull requests over the sprint was not reached either (A-01). |

#### T-66 – Sprint 2 submission document

**Built.** *State on 26 December 2026.* Delivered in the official repository with pull request #75 (issue #68), merged on 24 November 2026: `docs/sprint-2/00-Sprint-2-Submission.md` with its PDF. It has the project information, the team and responsibilities, the Sprint 2 deliverables with the Figma prototype links, and the issues and pull requests per member. *History:* on 16 November nothing existed yet, because the task runs in the official repository.

**Key files.** `docs/sprint-2/00-Sprint-2-Submission.md` (official repository). Inputs: the files of `docs/sprint-2/`, `CONTRIBUTIONS.md`, `docs/process/sprint-2-retrospective.md`.

**Decision.** The submission document is written last and in the official repository, so that every link in it opens. It must be merged before the release `v0.2.0` (T-67).

**Defense.**

| Question | Short answer |
|---|---|
| Where does each Sprint 2 deliverable live in the repository? | All of them are Markdown with a PDF next to it. **SRS:** `docs/sprint-2/01-Software-Requirements-Specification.md`. **NFR and quality measures:** `docs/sprint-2/02-Non-Functional-Requirements-and-Quality-Measures.md`. **Refined backlog:** `docs/sprint-2/03-Refined-Product-Backlog.md`. **UI/UX prototypes:** `docs/sprint-2/04-UI-UX-Prototypes.md`, with the HTML screens in `design/screens/`, the PNG exports in `design/exports/` and the tokens in `design/tokens.css`; the Figma links are in that document since its version 1.2 (blocker B-01 closed). **User flows:** `docs/sprint-2/05-User-Flows.md`. **C4:** `docs/sprint-2/06-Architecture-C4.md`. **UML:** `docs/sprint-2/07-UML-Models.md`. **ADRs:** `docs/adr/`. **Test plan:** `docs/qa/Test-Plan.md`. **Decision log:** `docs/process/decision-log.md`. The four Teams deliverables map to them as: SRS and backlog (01, 03), NFR (02), prototypes and flows (04, 05), architecture (06, 07). |

### 3.2 Sprint 3: scenario review and the admin screens

#### T-17 – Review the scenarios for fictional domains and realism

**Built.** A review record of all 30 seed scenarios, each read in full, and 13 small wording fixes in the seed file. Result: 17 pass, 13 fix, 0 open problems after the fixes; 6 findings F-01 … F-06, four fixed and two accepted with a reason. No scenario was added, removed or reordered, and no subject, verdict, difficulty or indicator list was changed.

**Key files.** `docs/product/scenario-review.md` (checklist per scenario in section 3, findings in section 4, fixes X-01 … X-13 in section 5), `api/prisma/seed/scenarios.json`. The automated half of the same rule: `api/prisma/seed/scenarios.schema.test.ts` (owner Murat Yatağan).

**Decision.** Only wording was changed, never the answer key. Example: three phishing messages had a greeting without a name, but `generic_greeting` was not in their indicator list. I put a name into the greeting and did not add the indicator, because a change of the answer key is larger than a wording fix. Subjects were not touched because the seed script builds each scenario's identifier from its subject.

**Defense.**

| Question | Short answer |
|---|---|
| What did you check, and what were the main issues? | Four things per scenario (section 2 of the review). **Domains:** every address, link label and link target on `example.com`, `example.org` or `.test`. **Brands:** every organisation, product and person invented; no logo, no working link. **Indicators:** every tagged red flag can be seen in the message, and no visible red flag is left out; a legitimate message has an empty list and is really harmless. **Explanation:** correct, plain, and based only on what the learner can see. Main issues: **F-01** three scenarios used `example.net`, which is reserved but outside the project list (fixed to `example.org`); **F-02** three greetings without a name did not match the answer key; **F-03** five explanations argued with facts the learner cannot see ("you did not place an order"); **F-04** two clumsy wordings. Accepted without a change: **F-05** soft pressure that is not tagged as urgent language (it is weaker than the vocabulary's definition), and **F-06** no trademark search was done. After the fixes the seed test still passes (20 of 20 on 16 November) and the file has no `example.net`. |

#### T-35 – Build the admin scenario table view

**Built.** The screen SCR-08 at `/admin/scenarios`: a table of the scenario library with the columns *Subject*, *Sender*, *Verdict* (a badge with the word), *Difficulty*, *Updated* (day and "by you" or a short admin identifier) and *Actions* (*Edit*, *Delete*, each named after its scenario for a screen reader). A search box, paging with 20 rows per page, the button *New scenario*, and three states: empty library, no search match with *Clear search*, failure with *Retry*.

**Key files.** `web/src/features/admin/ScenarioListPage.tsx`, `web/src/features/admin/scenarioList.ts` (`loadScenarioLibrary`, `filterScenarios`, `updatedByLabel`), `web/src/features/admin/ScenarioListPage.test.tsx`; the route in `web/src/App.tsx`.

**Decision.** The search and the paging run in the browser. The contract (`adminListScenarios`) has a `limit` and an `offset` but no search parameter, and a contract change belongs to the Lead Architect. So the screen reads the whole library once, 100 scenarios per request, and filters subject, sender name and sender address locally; the search therefore covers every scenario and not just the page on the screen.

**Defense.**

| Question | Short answer |
|---|---|
| How is the admin route protected in the UI and in the API? | Twice, and only the second one is security. **UI:** the four admin routes sit inside `<RequireRole roles={['admin']}>` in `web/src/App.tsx`. The guard (`web/src/auth/guards.tsx`) sends a visitor to the login screen and shows a learner the "forbidden" state **in place of** the screen, so the screen is never rendered and calls no operation; the navigation shows no admin entry to a learner. A guard in the browser only decides what is shown. **API:** `api/src/routes/admin.ts` mounts `requireAuth` and `requireRole('admin')` once on everything under `/admin`. No valid token gives 401; a valid token with another role gives 403 as problem details, before any controller runs. The role is read only from the verified token, never from the request. Because the guard sits on the router, a new admin route cannot forget it. Evidence: `ScenarioListPage.test.tsx` ("does not show the route to a learner and calls no admin operation"), `web/src/auth/guards.test.tsx`, `api/src/middleware/requireRole.test.ts`, the end-to-end test `e2e/tests/access-control.spec.ts`, and command S2 of the demo (a learner token on `GET /api/v1/admin/scenarios` → 403). |

#### T-36 – Build the admin create/edit scenario form

**Built.** The screen SCR-09 at `/admin/scenarios/new` and `/admin/scenarios/:scenarioId/edit`. Three groups hold every field of `ScenarioInput`: *Message* (subject, sender name, sender address, reply-to, body), *Links* (up to five pairs of text and real target) and *Answer key* (verdict, a checklist of the nine indicators with their descriptions, difficulty, explanation). A live preview shows the message as a learner will see it. Saving leads back to the table with the toast "Scenario saved."; a scenario that no longer exists (404) leads back with the notice "This scenario no longer exists."

**Key files.** `web/src/features/admin/ScenarioFormPage.tsx`, `web/src/features/admin/scenarioForm.ts` (`validateScenario`, `errorsFromProblem`, `errorSummary`, `toScenarioInput`, `toPreviewScenario`), `web/src/features/admin/ScenarioFormPage.test.tsx`. The preview uses `web/src/features/training/ScenarioMessage.tsx`; the indicator list comes from `web/src/features/training/indicators.ts`.

**Decision.** The preview is the learner's own component, not a copy: `ScenarioMessage` got a `preview` prop, and `toPreviewScenario` builds a value without the answer key. So what the admin sees is what the learner gets, and markup typed into the body appears as text in both places.

**Defense.**

| Question | Short answer |
|---|---|
| How do validation errors reach the right field? | Through one record, `errors`, whose key is the **field name** – the same name the API uses. Two sources fill it. (1) The browser check `validateScenario` runs first and mirrors the limits of the contract (required fields, lengths, at most five links); if it finds something, nothing is sent. (2) If the server answers 400, its problem details carry `errors[]`, each entry with `field` and `message` (decision D-12). The API builds the field name from the path below the body (`fieldNameOf` in `api/src/middleware/validation.ts`), for example `explanation` or `displayedLinks.0.label`. `errorsFromProblem` puts each message under that key; a deeper path such as `indicators.2` goes to the control it belongs to; the first message of a field wins. Every control reads its own entry and shows it below itself. A summary at the top lists the invalid fields in screen order, receives the focus, and each line moves the focus to its control. An entry that names no field of the form is counted, and a general message is shown, so no error is swallowed. The values the admin typed stay. Tests: "puts each message of errors[] under its field and keeps the values" and "maps errors[] to form fields: first message wins, deeper paths go to their control". |

#### T-37 – Implement delete confirmation

**Built.** A confirmation dialog that opens from *Delete* on a table row. It names the scenario by its subject and says that the delete cannot be undone. Nothing is sent before *Delete scenario* is chosen. After a 204 the toast "Scenario deleted." appears and the table is read again. After a 404 (somebody else deleted it first) the table shows "This scenario no longer exists." Any other failure stays in the dialog as an error, so the admin can try again or cancel. A double click sends one request.

**Key files.** `web/src/features/admin/DeleteScenarioDialog.tsx`, `web/src/features/admin/DeleteScenarioDialog.test.tsx`, `web/src/components/Modal.tsx` (the shared dialog, built with the app shell), the wiring in `web/src/features/admin/ScenarioListPage.tsx`.

**Decision.** The focus starts on *Cancel*, the safe choice, and a click outside the dialog does nothing. A destructive action therefore needs a deliberate second step and cannot happen by pressing Enter twice or by a stray click.

**Defense.**

| Question | Short answer |
|---|---|
| How is the modal accessible? | (1) **Role and name:** it is an `alertdialog` with `aria-modal`, named by its title "Delete this scenario?" and described by its text, which contains the subject of the scenario; a screen reader announces all three. (2) **Focus goes in:** it starts on *Cancel*. (3) **Focus stays in:** Tab and Shift+Tab cycle between the two buttons (`handleKeyDown` in `Modal.tsx`). (4) **Esc closes** and deletes nothing. (5) **Focus comes back** to the *Delete* button of the row; after a successful delete that row is gone, so the focus moves to the page title instead of being lost. (6) While the request runs, both buttons stay focusable and are announced as unavailable (`aria-disabled`), not removed from the reading order. (7) The red colour of the delete button is never the only signal; both buttons carry words. Evidence: 10 unit tests, for example "starts on Cancel, the safe choice, and keeps the Tab key inside the dialog" and "Esc closes the dialog, does not call the API and returns focus to the row"; the keyboard-only admin journey in `e2e/tests/keyboard.spec.ts`; and the axe scans of `e2e/tests/accessibility.spec.ts`, which cover the dialog states at two viewports: 0 serious or critical violations in 46 scans ([Integration and E2E Test Report](../Integration-and-E2E-Test-Report.md), sections 4 and 5). |

#### T-52-S3 – Sprint 3 stand-up log and retrospective

**Built.** Two documents, both version 0.1 (draft), with the structure of Sprint 2 and two new sections: the follow-up of every Sprint 2 action item, and the CI and coverage status. The log has the snapshot of 15 November, the block filled from the task list, a prepared scope check (action A-05) and the blocker register B-01 … B-04. The retrospective lists the 47 planned tasks (44 delivered on that day), the proposed velocity (63 of 79 points; the final number waits for the Product Owner), the status of A-01 … A-07, the local result of each CI job, the coverage, eight new actions A-08 … A-15 and the planned review matrix. `TODO(SM)` marks: 25 in the log, 22 in the retrospective. *State on 26 December 2026:* both files are in the official repository (pull request #149), still as version 0.1, and they **still contain these incomplete `TODO(SM)` fields**. The [project retrospective](../../process/project-retrospective.md) gives the final points of Sprint 3 as 79 of 79 implemented (section 3).

**Key files.** `docs/process/sprint-3-standups.md`, `docs/process/sprint-3-retrospective.md` (follow-up in section 5, CI in section 6). Sources: `docs/sprint-3/Unit-Test-and-Coverage-Report.md`, `docs/sprint-3/MVP-Acceptance-Walkthrough.md`.

**Decision.** The CI section reports only what was seen. The table has a column for the local result and a column *On GitHub*, and that column says "Not run yet" in every row. Checks that were not repeated on the day are marked as not repeated.

**Defense.**

| Question | Short answer |
|---|---|
| How did the team keep CI green? | Five habits (retrospective, section 6.3). (1) **Local gate before every commit:** a task is committed only when lint, tests and build pass on the working copy; the Sprint 3 history had no correction commit until the fix of T-25 on 17 November (defect E2E-D01). (2) **Tests travel with the code:** every code task adds its unit tests in the same commit, so the coverage never came near the 50 % gate (96.38 % lines in the unit run of 15 November). (3) **The contract is checked by a machine:** requests are validated against `api/openapi.yaml`, the web types are generated from it and Spectral lints it. (4) **The gate does not depend on the database:** the unit tests alone carry it. (5) **One task, one commit:** a failing check points at one small change. **The limit, said in the same breath:** in the Sprint 3 records "green" meant green on a developer machine. Since then CI runs on GitHub (since 13 December), and the six jobs and one approval are required before a merge into `develop` and `main` (blocker B-02 and action A-08 closed). The coverage gate is now 80 % in each workspace; on 26 December the line coverage is 98.82 % for the API and 98.31 % for the web application ([Integration and E2E Test Report](../Integration-and-E2E-Test-Report.md), section 1). |

#### T-72 – Sprint 3 submission document

**Built.** *State on 26 December 2026.* Delivered in the official repository with pull request #168: `docs/sprint-3/00-Sprint-3-Submission.md` with its PDF. It has the team, the MVP feature list, the CI pipeline, the test report with CI run #49376328690 on commit `0577f1b`, the coverage (96.42 %), the issues and pull requests per member, the run instructions and the open items. *History:* on 16 November nothing existed yet, because the task runs in the official repository.

**Key files.** `docs/sprint-3/00-Sprint-3-Submission.md` (CI in section 4, test report in section 5, coverage in section 6, open items in section 10). Inputs: the files of `docs/sprint-3/`, `CONTRIBUTIONS.md`.

**Decision.** The document may only quote a CI run and a coverage number that exist (its own "done when"). Action A-12 of the Sprint 3 retrospective is mine: link the run and the coverage. The project retrospective records it as done (section 4 of the Sprint 3 submission); the `coverage` artefact came with pull request #197.

**Defense.**

| Question | Short answer |
|---|---|
| Where are the CI evidence and the coverage report? | **Pipeline definition:** `.github/workflows/ci.yml`. **Coverage report:** `docs/sprint-3/Unit-Test-and-Coverage-Report.md` (numbers in section 4). **The Sprint 3 run:** CI run #49376328690, linked in `docs/sprint-3/00-Sprint-3-Submission.md`, sections 4 to 6 (coverage 96.42 %). **Reproduce it:** `npm run test:coverage` at the repository root writes `coverage/` with the lcov output; the gate is now `thresholds: { lines: 80 }` in `api/vitest.config.ts` and `web/vite.config.ts` (it was 50 % in Sprint 3). **Status per job in Sprint 3:** `docs/process/sprint-3-retrospective.md`, section 6.1. **The Final numbers:** the [Integration and E2E Test Report](../Integration-and-E2E-Test-Report.md), section 1, from the [CI run](https://github.com/seng321-team16/phishguard-trainer/actions/runs/51986798427) of pull request #194: 1,679 unit, component and integration tests passed with 1 `todo`, 36 end-to-end tests passed; line coverage API 98.82 %, web 98.31 %. |

### 3.3 Final sprint: demo, defence and closing documents

#### T-83 – Demo script and defence presentation outline

**Built.** Two documents. The revised demo script contains six blocks lasting 6 minutes and 40 seconds, with presenter assignments, setup commands, API recovery, learner and admin journeys, security checks, automated testing, fallback procedures and a rehearsal checklist. The defence outline plans 14 slides, an 18-minute presentation and a 2-minute buffer, with project evidence and 32 likely jury questions.

**Key files.** `docs/final/Demo-Script.md` (sections 5–7), `docs/final/Defense-Outline.md` (sections 3, 5 and 6). Version 1.3 follows the revised team presentation plan. Both documents are submitted to the official repository through PR #201, which is awaiting review and merge.

**Decision.** Every member speaks about their own work, and the demo shows the shipped product, with nothing mocked. Where a live step would be fragile, the script avoids it: the stack is already running (the first build takes about three minutes), the session has 3 scenarios and not 10, and the 403 is shown from the command line, because typing an admin address in the browser reloads the page and ends the login.

**Defense.**

| Question | Short answer |
|---|---|
| What is the demo flow? | Six blocks in 6:40. **1** Startup and API recovery (Ali, 1:10). **2** Learner journey (Duhan, 2:00). **3** Admin statistics (Murat, 0:35). **4** Admin scenario management (me, 1:00). **5** Security controls (Ali, 1:05). **6** Automated testing (Erol, 0:50). I keep the time and coordinate fallback decisions. Never reload the page while logged in because the token lives in memory only. |
| What is the fallback plan? | Three levels, and one rule: **if a problem is not solved within 30 seconds, go one level down.** I decide and say it aloud; the speaker keeps talking. **Level 1 – repair:** log in again after a reload; `docker compose up -d --wait` (about 20 seconds) if the API is down; another account or the countdown after a 429; the HTML report if the test of block 6 does not start. **Level 2 – recorded video** of the same steps with the same timings, three copies (laptop, my USB stick, team cloud folder); the speakers narrate live. **Level 3 – screenshots** of the acceptance walkthrough in `docs/sprint-3/evidence/` (there is none of the statistics screen yet). Section 7.4 names who takes over a block when a speaker is missing. Honest state on 26 December 2026: the video is **pending** (not recorded, no link), the rehearsal is **pending** (action A-19, open until the defence), and all timings are planned values that no rehearsal has measured. |

#### T-86 – Personal defence notes

**Built.** This document. **Key file.** `docs/final/defense/Areca0.md`. **Decision.** Only what is in the repository is described; drafts are called drafts, and what is not confirmed is marked as pending. Version 1.1 checks every statement against the official repository on 26 December 2026.

#### T-52-F – Final stand-up log and project retrospective

**Built.** *State on 26 December 2026.* Delivered in the official repository with pull request #196 and reworded in pull request #198, so that both files rest on the GitHub records. Two documents. The [Final stand-up log](../../process/final-standups.md) says openly that the GitHub records contain no notes of stand-up meetings for the Final sprint; it reports the progress the records show (the 11 pull requests merged on 26 December, per member), the optional scope and the blocker register B-01 … B-06. The [project retrospective](../../process/project-retrospective.md) covers all four sprints: goals and results, planned and delivered points, pull requests and reviews per sprint and member, what went well (W-1 … W-5), what we would do differently (N-1 … N-6) and a final status for every action item A-01 … A-21. It is **based on repository evidence, not on meeting minutes**, and its numbers cover all pull requests up to #196. *History:* on 16 November the task was not run.

**Key files.** `docs/process/final-standups.md`, `docs/process/project-retrospective.md` (numbers in section 4, findings in section 6, actions in section 7).

**Decision.** Every earlier action item must be closed or carried with a reason (the task's "done when"), so nothing from A-01 … A-21 may silently disappear; and nothing is written as a meeting result that no meeting record supports.

**Defense.**

| Question | Short answer |
|---|---|
| How did the process improve across sprints? | From the project retrospective. **Improved:** (1) the checks became stricter – five CI jobs in Sprint 3, then the end-to-end job and required checks before a merge in the Final sprint (W-3; A-08 done); (2) every product change of the Final sprint came with its tests (W-4, A-13); (3) the median time to the first review fell from 2.6 h in Sprint 2 to 33 min in Sprint 3 and 12 min in the Final sprint, and every merged pull request was approved by a member who did not open it; (4) the problems found in Sprint 3 were closed on record – the placeholder signing key is refused (A-11, B-04), the Node versions are a decision (ADR-0007, A-09, B-03), the load test was measured (A-17, B-06). **Did not improve, and I say it myself:** pull requests were transferred late – 22 merged on 24 November, 32 on 14 December and all 11 of the Final sprint on 26 December (N-1, A-01 not reached); reviews were fast but came on the last day, with only one change request (N-2); the workload was uneven (N-3); the stand-up records are incomplete (N-5, A-02 not reached). |

#### T-89 – Final submission document

**Built.** Delivered: `docs/final/00-Final-Submission.md` and its PDF, added through PR #197. The document covers the required deliverables, one-command deployment, project results, evidence, limitations and Final sprint pull requests. Release `v1.0.0` is published. The release-day defect query documented in Requirements-Traceability.md confirms that NFR-17 is met: zero open Critical or High defects on 27 December 2026.

**Key files.** `docs/final/00-Final-Submission.md` (official repository). Inputs: the files of `docs/final/`, `CONTRIBUTIONS.md`, `README.md`.

**Decision.** One table from deliverable to document, so the jury finds each item with one click, and "local Docker" is written where there is no deployed link.

**Defense.**

| Question | Short answer |
|---|---|
| Where is each final deliverable? | All in `docs/final/` unless said otherwise; the overview is the [final submission](../00-Final-Submission.md), section 1. **Single-command Docker run:** `docker-compose.yml` at the repository root, with the [Deployment Guide](../Deployment-Guide.md) (start in section 4). **Integration and end-to-end tests:** [Integration and E2E Test Report](../Integration-and-E2E-Test-Report.md); tests in `api/test/integration/` and `e2e/tests/`, load and restart checks in `e2e/perf/`. **Static analysis and technical debt:** [Static analysis](../Static-Analysis.md), screenshot `docs/final/evidence/sonar-overview.png`, configuration in `sonar-project.properties`. **Architecture as built:** [Architecture – As Built](../Architecture-As-Built.md) and `docs/adr/`. **Requirements:** [Requirements Traceability](../Requirements-Traceability.md) and the SRS in `docs/sprint-2/`. **Security:** [Security Review](../Security-Review.md). **Usability:** [Usability Evaluation](../Usability-Evaluation.md) – still version 0.1 without results on 26 December – and the kit in `docs/final/usability/`. **Defence:** [Demo Script](../Demo-Script.md), [Defence Outline](../Defense-Outline.md), and the personal notes in `docs/final/defense/` – T-83 is under review in PR #201, and the personal notes are being transferred. **Deployed link:** none; the product is delivered as a local Docker deployment. |

---

## 4 The outline questions I answer first

The [defence outline](../Defense-Outline.md), section 6.4, gives me Q28, Q29, Q30 and Q32. My answers in my own words:

| # | Question | Answer | Where to point |
|---|---|---|---|
| Q28 | How did you divide the work? | By role and area, as fixed in Sprint 1. The work is cut into small tasks; each has exactly one owner, a list of dependencies and a "done when" checklist. One task is one commit that names the task, the story and the owner, so the history shows who did what. Reviews follow a fixed rotation, so nobody reviews their own work: Ali Kaan Demiralp reviews mine, and I review the work of Erol Yağız Gemalmaz. The records confirm the rule: every merged pull request was approved by a member who did not open it. | `docs/sprint-1/04-Team-Roles-and-RACI.md`; `docs/process/sprint-3-retrospective.md`, section 9.1; [project retrospective](../../process/project-retrospective.md), section 4 |
| Q29 | One member owns 34 tasks, another 8. Is the contribution balanced? | No, and our own records say so. The project retrospective calls the load uneven (N-3): in its **snapshot through pull request #196**, one member opened 40 of the team's 80 merged pull requests and gave 41 of the 88 approvals; I opened 12 and gave 12 approvals. The Final sprint was not more even: 7 of its 11 pull requests came from the same member. The tasks differ in size, and the Lead Architect owns the areas with the most tasks (API, security, Docker, CI). Next time: split the API and infrastructure work at the first planning. I own 12 tasks: the admin screens, the scenario review and the process and submission documents. | [Project retrospective](../../process/project-retrospective.md), sections 4 and 6; [Final stand-up log](../../process/final-standups.md), section 2 |
| Q30 | What went wrong, and what did you change? | From the project retrospective, which I say is based on the repository records and not on meeting minutes. **Late pull-request transfers:** 22 pull requests were merged on 24 November, 32 on 14 December and all 11 of the Final sprint on 26 December (N-1); my action A-01, to spread them over the sprint, was not reached. **Review timing:** reviews were fast, but they came on the last day and only one pull request had changes requested (N-2). **Uneven workload** (N-3, see Q29). **Incomplete stand-up records:** no stand-up notes for the Final sprint and open fields in the Sprint 3 log (N-5); my action A-02 was not reached. From the reports: the API accepted the published example signing key until the acceptance walkthrough found it; the security review fixed it (W-2). | [Project retrospective](../../process/project-retrospective.md), sections 5, 6 and 7 |
| Q32 | Did you use AI tools? | Yes, we used AI tools throughout the project. We take responsibility for the results, and each team member can explain their own contribution. | Outline, section 6.4, Q32 |

---

## 5 Questions I may get

Five more likely jury questions about my area that are not among the questions above.

| # | Question | Answer | Where to point |
|---|---|---|---|
| 1 | The pull requests were merged on a few days. Were the stand-ups really held? | The repository cannot prove a meeting, and I do not use it to pretend one. What exists: for Sprint 2, the asynchronous closing stand-up and retrospective of 24 November in WhatsApp, with the answers of three of five members and "Not reported" for the others; for Sprint 3, a log and retrospective that still contain incomplete `TODO(SM)` fields; for the Final sprint, a log that says the records contain no stand-up notes and reports only what GitHub shows. The project retrospective names the problem itself (N-5, A-02 not reached). What I can defend is the method – three questions, one row per member, blockers with an identifier – and the facts in the tables, which come from the GitHub records. | `docs/process/sprint-2-standups.md`; `docs/process/sprint-3-standups.md`; `docs/process/final-standups.md`, section 1; `docs/process/project-retrospective.md`, section 6 |
| 2 | Your search runs in the browser. What happens with 10 000 scenarios? | The screen would read 100 requests of 100 scenarios before it shows the table, and keep them all in memory. That is a known trade-off, not an oversight: the contract has no search parameter, and for a library of 30 to a few hundred scenarios one read is faster and simpler than a request per key press. For a large library the right fix is a search parameter on `adminListScenarios`, which is a contract change owned by the Lead Architect; the screen would then page on the server. A test covers a library of more than 100 scenarios. | `web/src/features/admin/scenarioList.ts` (`loadScenarioLibrary`, `SCENARIO_FETCH_LIMIT`); `api/openapi.yaml` (`adminListScenarios`) |
| 3 | Two admins edit the same scenario at the same time. What happens? | The last save wins. `adminUpdateScenario` replaces every field and the contract has no version check, so the second save overwrites the first without a warning. Three things limit the damage: the form always loads the stored scenario when it opens and never an old copy; a scenario that was deleted in between gives 404 and the admin is led back with "This scenario no longer exists."; and the API records an audit event for each change, with the admin and the time shown in the *Updated* column. A warning for a concurrent edit would need a version field in the contract. | `web/src/features/admin/ScenarioFormPage.tsx` (`EditScenario`, `handleFailure`); `api/openapi.yaml` (`adminUpdateScenario`) |
| 4 | The dialog says "This cannot be undone", but the delete is a soft delete. Is that not a contradiction? | No. For the admin it cannot be undone: the contract has no restore operation and the screens offer none. In the database the row stays and gets a deletion time, for one reason only: completed sessions and audit events that point to the scenario stay valid, so a learner's old result does not break. The scenario is not listed any more and is not drawn for new sessions. The soft delete is part of the API (task T-32 of the Lead Architect); my part is the confirmation in front of it. | `web/src/features/admin/DeleteScenarioDialog.tsx`; `api/src/services/scenarioService.ts` and its test ("soft-deletes: the row stays and gets deletedAt from the clock") |
| 5 | The admin form only *asks* for reserved domains in a hint. Can an admin enter a real brand or a real address? | Yes. The rule "invented brands, reserved domains" is enforced for the **seed** library, by a test and by my review. For a scenario that an admin types, the form shows the hint "Use only example.com, example.org or .test domains", and neither the form nor the contract rejects another domain. What the product guarantees in every case is that a link is shown as text with its real target and can never be opened, that the body is never rendered as markup, and that the system sends no email. Whether the API should reject other domains is a product decision and a contract change, not something the form can decide alone. | `web/src/features/admin/ScenarioFormPage.tsx` (hint of *Sender address*); `docs/product/scenario-review.md`, section 1 |

---

## 6 What I say openly

Points in my area that are not done or not proven. I name them before the jury finds them.

| Point | The honest sentence | Source |
|---|---|---|
| Stand-up records are incomplete | Sprint 2: the closing stand-up and retrospective exist, with answers from three of five members. Sprint 3: the log and the retrospective still contain incomplete `TODO(SM)` fields (25 and 22). Final: there are no stand-up notes; the log and the project retrospective are written from the GitHub records, not from meeting minutes. | `docs/process/`; project retrospective, N-5 |
| Late transfers and review timing | Pull requests were merged in batches before each deadline – all 11 of the Final sprint on 26 December – and reviews came on the last day. My action A-01 was not reached. | Project retrospective, N-1, N-2 and section 7 |
| Review numbers | The numbers per member in the project retrospective are a **snapshot through pull request #196**; later pull requests are not in them. My update of `CONTRIBUTIONS.md` is pull request #199, merged on 27 December 2026. | `docs/process/project-retrospective.md`, sections 1 and 4 |
| Project board | Moving the issues on the GitHub Projects board was my action A-06. The project retrospective records it as not evaluated, because the board has no record of it. | Project retrospective, section 7 |
| Blockers | The blockers were found in the repository, not raised at a stand-up. On 26 December B-01 … B-04 and B-06 are closed; B-05 (no usability session) is open. | `docs/process/final-standups.md`, section 4 |
| Release and defect query | Release `v1.0.0` is published. NFR-17 is met: zero open Critical or High defects on 27 December 2026. The High defect DEV-01 (#178) was fixed and closed. | [Traceability](../Requirements-Traceability.md), sections 5.2 and 8 |
| Demo rehearsal | Timings are planned. The fallback recording, statistics screenshot, API recovery demonstration, test command of block 6 and startup from release `v1.0.0` remain subject to rehearsal verification. | [Demo Script](../Demo-Script.md), sections 7, 9 and 10 |
| Pending points in the outline and the script | The 18+2 minute presentation plan and Q32 answer are agreed. Rehearsal, fallback recording and final slide alignment remain to be verified. | [Defence Outline](../Defense-Outline.md); [Demo Script](../Demo-Script.md) |
| Search and paging in the browser | See question 2 of section 5. | `web/src/features/admin/scenarioList.ts` |
| "Updated by" shows no name | The contract returns the identifier of the admin only, so the table shows "by you" or "by admin" with the first eight characters of the identifier. | `web/src/features/admin/scenarioList.ts` (`updatedByLabel`) |
| Concurrent edits | Last save wins. See question 3 of section 5. | `api/openapi.yaml` |
| No domain check in the admin form | See question 5 of section 5. | `web/src/features/admin/ScenarioFormPage.tsx` |
| Limits of my scenario review | One reviewer read the 30 scenarios; no trademark search was done (F-06). The follow-up I gave to the test's owner is still open: the seed test still accepts `example.net` as a reserved domain, although the seed file has none. | `docs/product/scenario-review.md`, sections 4 and 7; `api/prisma/seed/scenarios.schema.test.ts` (`RESERVED_DOMAIN`) |
| Database that was seeded before my review | The seed leaves existing rows untouched, so such a database keeps the old wording until it is created again. The demo starts from a clean database. | `docs/product/scenario-review.md`, section 7 |

---

## 7 Check against the task (T-86)

| Requirement of the task | Result |
|---|---|
| Every task of the member is covered. | 12 rows in `playbook/MANIFEST.md` with the owner Furkan Berkay Öztürk; 12 tasks in section 2 and 12 headings in section 3. In version 1.0 four tasks (T-66, T-72, T-52-F, T-89) were marked as not done; in version 1.1 they are described as delivered in the official repository. |
| For each task: what was built, key files, main decision, the Defense questions with short answers. | Section 3. All 12 "Defense notes" lines of the 11 other task files have an answer (the line of T-83 is answered in two rows); the line of T-86 itself ("read it before the jury") is section 1. |
| A section "Questions I may get" with 5 questions and answers. | Section 5; the four outline questions are in section 4 in addition. |
| Factual: only what is in the repository. | Statements were read from the code, the tests and the documents of the working copy on 16 November 2026. The unit tests of the files named in section 3.2 were run on that day: web 75 passed (the three admin screen test files and `guards.test.tsx`), seed validation test 20 passed. Version 1.1 was checked against the official repository on 26 December 2026; its numbers are quoted from the official reports, and no test was run for it. |
| Answers point to real files. | Version 1.1: every file path in back-quotes and every relative link was checked with a script against the official repository on 26 December 2026. The only paths that do not exist there are the documents of T-83 and T-86 themselves (`docs/final/Demo-Script.md`, `docs/final/Defense-Outline.md`, `docs/final/defense/Areca0.md`), whose transfer is pending, and the `playbook/` files of this table, which belong to the working repository. |
| Markdown renders; PDF generated where listed. | The task lists only this Markdown file under *Produce*, so no PDF is committed. The file was rendered once with `playbook/tools/md2pdf.sh` as a check. |

## Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-11-16 | Furkan Berkay Öztürk | First version for the Final sprint (task T-86). |
| 1.1 | 2026-12-26 | Furkan Berkay Öztürk | Brought to the state of the official repository on 26 December 2026: T-66, T-72, T-52-F and T-89 delivered (pull requests named in section 2); Sprint 2 process files described as they are in the official repository; Sprint 3 files still with open `TODO(SM)` fields; Final log and project retrospective based on the GitHub records. Test numbers, coverage and 80 % gate from the Integration and E2E Test Report; links to the removed reports replaced. Q29, Q30 and section 6 use the project retrospective (numbers as a snapshot through pull request #196); `CONTRIBUTIONS.md` pull request #199 open. Release `v1.0.0`, rehearsal, video and the answer about AI tools marked as pending. |
| 1.2 | 2026-12-30 | Furkan Berkay Öztürk | Prepared for official repository submission. Updated T-83 PR status, six-block demo, presentation allocation, release v1.0.0, NFR-17, merged contribution PR #199 and the agreed Q32 answer. Historical retrospective figures retained. Rehearsal and fallback recording remain unverified. |
