# MVP Acceptance Walkthrough

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.0 |
| Date | 2026-11-15 |
| Owner | Duhan Kaan Şenol (`ThatsKafiBRO`) – Requirements & UX Engineer |
| Team | SENG 321 – Team 16 |
| Related tasks | T-71 (this document), T-58 (refined backlog), T-53 (SRS), T-70 (unit-test and coverage report), T-72 (Sprint 3 submission), T-47 (end-to-end tests), T-76 (security hardening), T-79 (as-built traceability) |
| Related stories | The 18 Must stories: US-01 … US-06, US-08 … US-15, US-17 … US-20 |

---

## 1 Summary

Every acceptance criterion of every Must story of the refined backlog ([`03-Refined-Product-Backlog.md`](../sprint-2/03-Refined-Product-Backlog.md), version 2.0) was walked against the running MVP on 15 November 2026. The system was started with Docker Compose from the code of branch `develop` at commit `41b4427`, and each criterion was checked in the way it says: in the browser, through the API, in the data store, or by reading a file.

| Question | Answer |
|---|---|
| How many criteria were walked? | **80** criteria of 18 Must stories. 78 of them are Must; two are the Should and Could parts inside Must stories (AC-04.5, AC-13.5). |
| How many Must criteria pass? | **75 of 78.** |
| How many fail? | **1** – AC-20.3: the security table of the test plan names three test files that do not exist under those names (documentation, low severity, section 5, DEV-03). |
| How many are open? | **2** – AC-19.2 (branch protection) and AC-20.4 (evidence of the sprint submission). Both can only be shown on GitHub after the pull requests are merged; nothing in the code is missing (section 6). |
| What is not delivered? | The Should part AC-04.5 (registration rate limit) and the Could part AC-13.5 (history chart). Neither is needed for the MVP. |
| Does the core loop work? | **Yes.** Register, log in, start a session, judge each message, read the feedback, see the summary, see the history; an admin adds, edits and deletes scenarios. Shown in Microsoft Edge, Chromium and Firefox at 1366×768 and, for the learner screens, at 390×844. |
| What else was found? | One security observation outside the criteria: the API starts with the placeholder signing key of `.env.example` (DEV-01). One wording problem in AC-18.1 (DEV-02). |

No Must criterion fails in the product itself. The five deviations are written as issue-ready entries in section 5.

---

## 2 How the walkthrough was done

### 2.1 Environment

| Item | Value |
|---|---|
| Code | Branch `develop`, commit `41b4427` (all Sprint 3 tasks up to T-70) |
| Start | `docker compose up --build` (services `db`, `api`, `web`), reached at `http://localhost:8080` |
| Machine | Windows 11 Pro, Docker 29.9.3, Node.js 24.16.0 |
| Browsers | Microsoft Edge 157.0.4341.46 (all screenshots), Chromium 159.0.8154.6 and Firefox 159.0 (journey of AC-09.4); driven by Playwright 1.65.1, headless |
| Viewports | 1366×768 (laptop) and 390×844 (phone), decision D-10 |
| Data | A new, empty data volume: the 30 seed scenarios and the bootstrap admin. All other accounts, sessions and scenarios were created during the walkthrough and use `example.com`, `example.org` and `.test` only. |

Two choices were made for the start, and both are part of the findings:

1. **Separate Compose project.** The stack ran as the Compose project `phishguard-t71` (`docker compose -p phishguard-t71 up --build`). The compose file is unchanged; the project name only gives the walkthrough its own containers and its own empty data volume, so the start is a real clean start and the developer's existing data is not touched. The stack and its volume were removed afterwards.
2. **First-admin password.** The `.env` of the machine was an unchanged copy of `.env.example`. With it the first start stopped: the API refuses the placeholder password (`ADMIN_BOOTSTRAP_PASSWORD still has the example value from .env.example`). This is the documented behaviour (README, section *First administrator*). For the walkthrough a random password was given to the `api` service through a Compose override file that is not in the repository. See DEV-02 for the wording of AC-18.1.

### 2.2 Method

- **"Manually" with a script as the hands.** Each Given / When / Then was carried out once against the running system. The steps were typed as small Node.js scripts (HTTP calls with `fetch`, SQL through `psql` in the `db` container, the browser through Playwright), so that the observed values in this document are copied from real output and not from memory. The scripts are not part of the repository; section 8 says how to repeat every check by hand.
- **One criterion, one observation or more.** Criteria about the API were checked through nginx on port 8080, the same path the browser uses. Criteria about stored data were checked in the data store. Criteria marked *inspection* in the backlog were checked by reading the named file.
- **Automated tests are not the evidence here.** The unit and integration tests are reported in [`Unit-Test-and-Coverage-Report.md`](Unit-Test-and-Coverage-Report.md) (T-70). This walkthrough looks at the running product. The test suite was run once more only for US-19 and US-20, whose criteria are about the tests themselves.
- **Things that change the system were done last:** deleting scenarios until the pool is too small (AC-08.5) and stopping the data store to force an internal error (AC-05.2).

### 2.3 Result values

| Result | Meaning |
|---|---|
| **Pass** | The *Then* of the criterion was observed. |
| **Fail** | The *Then* was not observed. A deviation entry exists in section 5. |
| **Open** | The criterion cannot be judged on a local clone yet (it needs GitHub settings or the sprint submission). Section 6 says who closes it and when. |
| **Not delivered** | A Should or Could part inside a Must story that is not built. It does not count against the MVP. |

### 2.4 Evidence

All evidence is in [`evidence/`](evidence/): 39 screenshots of the application (`AC-xx.y-*.png`) and one table per story with every recorded check and its observed values (`US-xx-checks.png`, 19 files, plus `OBS-1-checks.png`). The most important screenshots are also shown in Appendix A.

### 2.5 Limits

- The walkthrough ran on one machine. The clean-machine check on a second machine is task T-43 (Final sprint).
- Google Chrome is not installed on the machine. AC-09.4 was run in Chromium (the open-source build of the Chrome engine), Firefox and Edge.
- The GitHub Actions workflow has not run on GitHub yet, because the workflow file arrives with the pull request of T-44. Everything the workflow does was run locally (US-19).
- One first version of the domain check for AC-06.3 counted attachment file names such as `invoice_7731.pdf.exe` as host names. The check was corrected and repeated; only the corrected result is reported.

---

## 3 Result per story

| Story | Title | Criteria | Pass | Fail | Open | Not delivered | Verdict |
|---|---|---|---|---|---|---|---|
| US-01 | Register an account | 5 | 5 | 0 | 0 | 0 | Accepted |
| US-02 | Log in and out | 5 | 5 | 0 | 0 | 0 | Accepted |
| US-03 | Role-based access control | 4 | 4 | 0 | 0 | 0 | Accepted |
| US-04 | Rate limiting on auth endpoints | 5 | 4 | 0 | 0 | 1 (Should) | Accepted; Should part open |
| US-05 | Request validation and safe errors | 3 | 3 | 0 | 0 | 0 | Accepted |
| US-06 | Seed scenario library | 4 | 4 | 0 | 0 | 0 | Accepted |
| US-08 | Start a session | 5 | 5 | 0 | 0 | 0 | Accepted |
| US-09 | View a scenario in the UI | 4 | 4 | 0 | 0 | 0 | Accepted |
| US-10 | Submit a verdict and get feedback | 6 | 6 | 0 | 0 | 0 | Accepted |
| US-11 | Scoring and session result | 5 | 5 | 0 | 0 | 0 | Accepted |
| US-12 | Session summary screen | 2 | 2 | 0 | 0 | 0 | Accepted |
| US-13 | Score history | 5 | 4 | 0 | 0 | 1 (Could) | Accepted; Could part open |
| US-14 | Scenario data model and CRUD API | 7 | 7 | 0 | 0 | 0 | Accepted |
| US-15 | Admin scenario management UI | 4 | 4 | 0 | 0 | 0 | Accepted |
| US-17 | Bootstrap first admin | 5 | 5 | 0 | 0 | 0 | Accepted |
| US-18 | One-command Docker deployment | 4 | 4 | 0 | 0 | 0 | Accepted (wording of AC-18.1: DEV-02) |
| US-19 | CI pipeline | 3 | 2 | 0 | 1 | 0 | Open until the branch protection is set |
| US-20 | Test suite and test plan | 4 | 2 | 1 | 1 | 0 | Open: fix DEV-03, attach the CI evidence |
| **Total** | | **80** | **75** | **1** | **2** | **2** | |

"Accepted" is the proposal of the Requirements & UX Engineer; the Product Owner accepts the stories at the Sprint 3 review.

---

## 4 Walkthrough: story → criterion → result → evidence

The column *What was done* is the *When* of the criterion in the concrete form that was used; *What was observed* is the *Then*. Evidence files are in [`evidence/`](evidence/). `SCR-xx` are the screens of the UI specification.

### 4.1 E1 Accounts and security

#### US-01 Register an account

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-01.1 | `POST /auth/register` with a free username, a free email address and a 22-character password; the same on screen SCR-02 | 201; the body has exactly `id`, `username`, `email`, `role`, `createdAt`; role `learner`; no password and no hash in the body. On the screen: login screen with the notice "Account created. Log in to start." | **Pass** | [AC-01.1-register-success.png](evidence/AC-01.1-register-success.png), [US-01-checks.png](evidence/US-01-checks.png) |
| AC-01.2 | Register again with the same username, then with the same email address | 409 and 409; the number of accounts is 3 before and 3 after. On the screen: "This username or email address is already in use." | **Pass** | [AC-01.2-register-duplicate.png](evidence/AC-01.2-register-duplicate.png), [US-01-checks.png](evidence/US-01-checks.png) |
| AC-01.3 | Register with the email `not-an-email` and a 5-character password; then with a 2-character username | 400 `application/problem+json`; `errors[]` has one entry for `email` and one for `password`, each with a message; second request: one entry for `username`. No account is created. On the screen both fields are marked with their message. | **Pass** | [AC-01.3-register-validation.png](evidence/AC-01.3-register-validation.png), [US-01-checks.png](evidence/US-01-checks.png) |
| AC-01.4 | Two accounts registered with the same password; `password_hash` read from the data store | Both values start with `$argon2id$`; the two hashes are different | **Pass** | [US-01-checks.png](evidence/US-01-checks.png) |
| AC-01.5 | A known password sent in 5 registration requests and 2 login requests; then a search in every response body and in the API container log | 0 hits in the responses, 0 hits in the log | **Pass** | [US-01-checks.png](evidence/US-01-checks.png) |

#### US-02 Log in and out

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-02.1 | `POST /auth/login` with the right username and password; the same on SCR-01 | 200 with `accessToken`, `tokenType` = `Bearer`, `expiresIn` = 3600; in the token `exp − iat` = 3600 s. On the screen the home screen opens. | **Pass** | [AC-02.1-learner-home.png](evidence/AC-02.1-learner-home.png), [US-02-checks.png](evidence/US-02-checks.png) |
| AC-02.2 | Login with an unknown username, then with a wrong password for a known username | 401 and 401; the two bodies are identical (`"detail":"Invalid credentials"`). On the screen the message is "Username or password is wrong." both times. | **Pass** | [AC-02.2-login-wrong-credentials.png](evidence/AC-02.2-login-wrong-credentials.png), [US-02-checks.png](evidence/US-02-checks.png) |
| AC-02.3 | `GET /me` without a token, with the token `not.a.token`, and with a correctly signed token that expired one hour ago; `POST /sessions` and `GET /me/results` without a token | 401 five times, each as problem details | **Pass** | [US-02-checks.png](evidence/US-02-checks.png) |
| AC-02.4 | `GET /me` with a valid token | 200 with `id`, `username`, `email`, `role`, `createdAt` of that user | **Pass** | [US-02-checks.png](evidence/US-02-checks.png) |
| AC-02.5 | Logged in on SCR-03, then *Log out*; afterwards `/history` and `/training` are opened in the same tab | *Log out* sends 0 requests; the login screen is shown; `/history` and `/training` both lead back to `/login`. While logged in, `localStorage`, `sessionStorage` and cookies hold nothing: the token is in memory only. | **Pass** | [AC-02.5-after-logout.png](evidence/AC-02.5-after-logout.png), [US-02-checks.png](evidence/US-02-checks.png) |

#### US-03 Role-based access control

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-03.1 | A logged-in learner calls the six operations under `/admin` (list, create, read, replace, delete, statistics) | 403 six times, as problem details; no answer key in any response; scenarios and audit events unchanged | **Pass** | [US-03-checks.png](evidence/US-03-checks.png) |
| AC-03.2 | Learner token with extra role claims: headers `X-Role`, `Role`, `X-User-Role: admin`; query `?role=admin`; body field `role: "admin"`; a token whose payload was changed to `admin` without a new signature; registration with `role: "admin"` | 403 (headers); 400 (query and body: the unknown field is rejected by the contract check); 401 (changed token); 400 with `errors[].field` = `role` (registration). Still exactly 1 admin account and no new scenario. | **Pass** | [US-03-checks.png](evidence/US-03-checks.png) |
| AC-03.3 | Learner B answers and completes a session of learner A; learner A does the same with B's open session | 403 every time; no answer is stored; the sessions keep their state | **Pass** | [US-03-checks.png](evidence/US-03-checks.png) |
| AC-03.4 | `GET /me/results` of learner A while 11 completed sessions of other users exist | 1 item, and it belongs to A | **Pass** | [US-03-checks.png](evidence/US-03-checks.png) |

AC-03.2 depends on the signing key being secret. See the observation DEV-01.

#### US-04 Rate limiting on auth endpoints

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-04.1 | Seven logins with a wrong password for one username, then one with the right password, inside one minute; the same six times on SCR-01 | 401 five times, then 429, 429; the right password in the same window also gets 429. The 6th answer is problem details with `Retry-After: 60`. On the screen: "Too many failed attempts. Try again in 57 seconds." and the button is disabled. | **Pass** | [AC-04.1-login-rate-limited.png](evidence/AC-04.1-login-rate-limited.png), [US-04-checks.png](evidence/US-04-checks.png) |
| AC-04.2 | While that pair is limited: a failed login for another username and a correct login of another account, from the same address | 401 and 200 | **Pass** | [US-04-checks.png](evidence/US-04-checks.png) |
| AC-04.3 | Waited 62 s, then: wrong password, right password, five more wrong passwords | 401; 200; 401, 401, 401, 401, 429. The new window starts at attempt 1, and the successful login is not counted and does not reset the counter (D-02). | **Pass** | [US-04-checks.png](evidence/US-04-checks.png) |
| AC-04.4 | API restarted with `LOGIN_RATE_LIMIT_PER_MINUTE=3`; five failed logins for one username | 401, 401, 401, 429, 429 – the first 429 is attempt 4 | **Pass** | [US-04-checks.png](evidence/US-04-checks.png) |
| AC-04.5 *(Should part)* | 40 registration requests in a row from one address | No 429. The registration limit (FR-16) is not built; the test suite holds it as a `todo`. | **Not delivered** | [US-04-checks.png](evidence/US-04-checks.png), DEV-04 |

#### US-05 Request validation and safe errors

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-05.1 | `scenarioCount: "ten"`; registration with the unknown field `nickname`; a username of 33 characters; a password of 129 characters; the verdict `maybe`; a body that is not valid JSON | 400 every time; `errors[]` names `scenarioCount`, `nickname`, `username`, `password`, `verdict`; accounts and sessions unchanged | **Pass** | [US-05-checks.png](evidence/US-05-checks.png) |
| AC-05.2 | Eight error answers of different kinds (400, 401, 403, 404, unknown path, wrong method, an id with SQL text in it). Then a forced internal error: the data-store container is stopped and five operations are called. | Every answer is `application/problem+json` with `title` and `status`. With the data store stopped: 500 five times, body `{"title":"Internal Server Error","status":500,"detail":"An unexpected error occurred",…}`; no stack trace, no SQL, no data-store message in any body. The home screen shows "Something went wrong. Try again." | **Pass** | [AC-05.2-internal-error-in-the-ui.png](evidence/AC-05.2-internal-error-in-the-ui.png), [US-05-checks.png](evidence/US-05-checks.png) |
| AC-05.3 | An admin saves a scenario whose body contains `<script>alert(1)</script>`, `<b>…</b>` and `<img src=x onerror=alert(2)>`; a learner gets it in a session (SCR-04) | The text is shown letter by letter. Inside the message there are 0 `script`, 0 `img` and 0 `b` elements, and no alert dialog opened, neither in the admin preview nor in the session. | **Pass** | [AC-09.1-inbox-message-laptop.png](evidence/AC-09.1-inbox-message-laptop.png), [AC-05.3-admin-form-preview.png](evidence/AC-05.3-admin-form-preview.png), [US-05-checks.png](evidence/US-05-checks.png) |

### 4.2 E2 Scenario library

#### US-06 Seed scenario library

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-06.1 | Scenarios counted in the data store right after the clean start | 30 in total; 18 phishing, 12 legitimate; 10 easy, 10 medium, 10 hard | **Pass** | [US-06-checks.png](evidence/US-06-checks.png) |
| AC-06.2 | The 30 scenarios read with their answer key through `GET /admin/scenarios` | 0 scenarios with an empty required field; 0 indicator codes outside the nine codes of the vocabulary; every phishing scenario has at least one indicator | **Pass** | [US-06-checks.png](evidence/US-06-checks.png) |
| AC-06.3 | Every sender address, reply-to address, link label, link target (16 links) and every host name written in a body or an explanation | 36 different host names, all under `example.com`, `example.org` or `.test`; 0 anchors, images or URLs outside these domains. The 22 sender names are invented (for example Velmora Bank, Tarvelo IT Helpdesk, Quillpost Delivery). The realism review is T-17. | **Pass** | [US-06-checks.png](evidence/US-06-checks.png) |
| AC-06.4 | `docker compose down -v`, then `docker compose up`; later a restart, which runs the seed a second time | 30 scenarios after the first start without a manual step (log: `Scenarios: 30 added, 0 already present`); still 30 after the restart (log: `0 added, 30 already present`) | **Pass** | [US-06-checks.png](evidence/US-06-checks.png) |

### 4.3 E3 Training session

#### US-08 Start a session

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-08.1 | `POST /sessions` without a body | 201 with a session id, a start time and 10 different scenarios | **Pass** | [US-08-checks.png](evidence/US-08-checks.png) |
| AC-08.2 | `scenarioCount` 1 and 20; then 0, 21, 2.5, `"5"` and −1 | 201 with 1 and with 20 different scenarios; 400 five times with `errors[].field` = `scenarioCount`; no session created by the rejected requests | **Pass** | [US-08-checks.png](evidence/US-08-checks.png) |
| AC-08.3 | The rule is about the selection logic with a seeded random source, which the running system does not expose (D-14). Read and run: `api/src/services/scenarioSelector.test.ts`. On the running system: three sessions of 5 in a row, and a search for a repeated scenario inside any session. | The unit tests "returns the same scenarios in the same order for the same seed and pool (AC-08.3)" and "never returns an item twice, for many seeds and every count" pass. Running system: 3 different selections; 0 repeated scenarios in all sessions of the walkthrough. | **Pass** | [US-08-checks.png](evidence/US-08-checks.png) |
| AC-08.4 | Fields of the scenarios in the `startSession` answer | `id`, `subject`, `senderName`, `senderAddress`, `replyTo`, `body`, `displayedLinks` only; no `isPhishing`, `indicators` or `explanation` | **Pass** | [US-08-checks.png](evidence/US-08-checks.png) |
| AC-08.5 | An admin deletes 12 of the 31 scenarios, 19 are left; then a session of 20 is requested, and one of 19 | 422 as problem details ("Not enough scenarios are available for this request"); no session created (101 before, 101 after); 19 → 201 with 19 scenarios, none of them deleted. Home screen: "Not enough scenarios are available. Choose a smaller number." | **Pass** | [AC-08.5-not-enough-scenarios.png](evidence/AC-08.5-not-enough-scenarios.png), [US-08-checks.png](evidence/US-08-checks.png) |

#### US-09 View a scenario in the UI

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-09.1 | A scenario with sender name, sender address, reply-to address, subject, body and two links is shown on SCR-04 | The message looks like an inbox message: subject as heading, *From* with name and address, *Reply-to*, the body, and the block "Links in this message" | **Pass** | [AC-09.1-inbox-message-laptop.png](evidence/AC-09.1-inbox-message-laptop.png), [US-09-checks.png](evidence/US-09-checks.png) |
| AC-09.2 | Same message, link targets `http://tarvelo.example.com.mailbox-check.test/login` and `javascript:alert(3)`: the DOM of the message is read; every link label and target is clicked, double-clicked and given the Enter key | Each link is shown as "Link text: …" and "Really goes to: …" as text. The message holds 0 anchor elements, 0 buttons, 0 link roles and 0 click handlers. The address did not change, no navigation happened, no new tab and no dialog opened. | **Pass** | [AC-09.1-inbox-message-laptop.png](evidence/AC-09.1-inbox-message-laptop.png), [US-09-checks.png](evidence/US-09-checks.png) |
| AC-09.3 | The learner screens SCR-03 … SCR-07 at 1366×768 and at 390×844: page width compared with the window width | 0 px of horizontal overflow on all five screens at both sizes | **Pass** | [AC-09.3-home-phone.png](evidence/AC-09.3-home-phone.png), [AC-09.3-inbox-message-phone.png](evidence/AC-09.3-inbox-message-phone.png), [AC-09.3-feedback-phone.png](evidence/AC-09.3-feedback-phone.png), [AC-09.3-summary-phone.png](evidence/AC-09.3-summary-phone.png), [AC-09.3-history-phone.png](evidence/AC-09.3-history-phone.png) |
| AC-09.4 | The main learner journey (log in, session of 3, one wrong verdict, summary, history, log out) in three browsers | Works in Chromium 159, Firefox 159 and Microsoft Edge 157: "2 of 3 correct", score 67, one history row, back on the login screen. Google Chrome itself is not installed on the machine; it is shown at the Sprint 3 review, and all three browsers are tested by the end-to-end tests (T-47). | **Pass** | [AC-09.4-summary-chromium.png](evidence/AC-09.4-summary-chromium.png), [AC-09.4-summary-firefox.png](evidence/AC-09.4-summary-firefox.png), [AC-09.4-summary-edge.png](evidence/AC-09.4-summary-edge.png), [US-09-checks.png](evidence/US-09-checks.png) |

#### US-10 Submit a verdict and get feedback

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-10.1 | The right verdict without indicators for one scenario; a wrong verdict with one ticked indicator for the next | 200 both times with `correct`, `correctVerdict`, `correctIndicators`, `missedIndicators`, `explanation`, `pointsAwarded`. First: correct, 1 point, indicators equal to the answer key. Second: not correct, 0 points, the ticked indicator is not in the missed list. | **Pass** | [US-10-checks.png](evidence/US-10-checks.png) |
| AC-10.2 | A second, opposite verdict for the scenario answered first | 409 ("This scenario has already been answered"); the stored answer is unchanged | **Pass** | [US-10-checks.png](evidence/US-10-checks.png) |
| AC-10.3 | Another learner submits a verdict to this session | 403; no answer stored (2 before, 2 after) | **Pass** | [US-10-checks.png](evidence/US-10-checks.png) |
| AC-10.4 | A verdict for a session id that does not exist; for a library scenario that is not part of the session; for a scenario id that does not exist | 404, 404, 404 | **Pass** | [US-10-checks.png](evidence/US-10-checks.png) |
| AC-10.5 | A verdict submitted to the completed session | 409 ("This session has already been completed") | **Pass** | [US-10-checks.png](evidence/US-10-checks.png) |
| AC-10.6 | SCR-04: the controls beside the message; then *Phishing* with two ticked red flags and *Submit verdict* | Two choices *Phishing* and *Legitimate*, an optional checklist of nine red flags, *Submit verdict* disabled until a choice is made. After submitting, the feedback takes the place of the controls beside the same message: "Correct – This message is phishing", +1 point, both verdicts, the five red flags of the scenario with "You spotted it" (2) or "You missed it" (3), and the explanation. | **Pass** | [AC-10.6-verdict-controls.png](evidence/AC-10.6-verdict-controls.png), [AC-10.6-feedback-panel.png](evidence/AC-10.6-feedback-panel.png), [US-10-checks.png](evidence/US-10-checks.png) |

#### US-11 Scoring and session result

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-11.1 | A session of 3 with every scenario answered (2 right) is completed | 200 with `sessionId`, `completedAt`, `totalScenarios` 3, `correctCount` 2, `score` 67; the stored row says the same; the session is listed by `GET /me/results` and on the history screen | **Pass** | [AC-11.1-history-after-sessions.png](evidence/AC-11.1-history-after-sessions.png), [US-11-checks.png](evidence/US-11-checks.png) |
| AC-11.2 | Seven sessions played through the API with the numbers of the table of AC-11.2 (the admin answer key tells which verdict is right) | 0/10 → 0; 1/3 → 33; 1/8 → 13; 3/8 → 38; 2/3 → 67; 7/8 → 88; 10/10 → 100. All seven equal the table. | **Pass** | [US-11-checks.png](evidence/US-11-checks.png) |
| AC-11.3 | A session of 3 is completed with 2 scenarios answered; then the last one is answered and it is completed again | 409 with the detail "This session cannot be completed because unanswered scenarios remain"; the session stays `in_progress` without score and is not in the history; afterwards 200 | **Pass** | [US-11-checks.png](evidence/US-11-checks.png) |
| AC-11.4 | The same session is completed a second time | 409 ("This session has already been completed"); the stored result is unchanged | **Pass** | [US-11-checks.png](evidence/US-11-checks.png) |
| AC-11.5 | Complete: a session id that does not exist; another user's open session with unanswered scenarios; another user's completed session | 404; 403; 403. So 404 comes before 403, and 403 comes before both 409 cases. | **Pass** | [US-11-checks.png](evidence/US-11-checks.png) |

#### US-12 Session summary screen

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-12.1 | A session of 20 with 3 wrong verdicts; *See results* after the last scenario | SCR-06 shows "85 / 100", "17 of 20 correct" and, under "Scenarios you got wrong", exactly the three scenarios that were answered wrongly, each with both verdicts and the explanation. Stored result: 20 scenarios, 17 correct, score 85. | **Pass** | [AC-12.1-session-summary.png](evidence/AC-12.1-session-summary.png), [US-12-checks.png](evidence/US-12-checks.png) |
| AC-12.2 | A session of 3 with every verdict right | "100 / 100", "3 of 3 correct", no scenario listed, and the text "You got every scenario right. Nothing was missed." | **Pass** | [AC-12.2-summary-nothing-missed.png](evidence/AC-12.2-summary-nothing-missed.png), [US-12-checks.png](evidence/US-12-checks.png) |

### 4.4 E4 Progress

#### US-13 Score history

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-13.1 | `GET /me/results` after four completed sessions, with `limit` and `offset`; SCR-07 of a learner with 22 completed sessions, then *Next* | API: 4 items, newest first, each with completion time and score; `limit=3` gives 3 items and then 1; `limit=0` gives 400. Screen: 20 rows, "Showing 1–20 of 22 sessions", newest first, then 2 rows on page 2. | **Pass** | [AC-13.1-history-page-1.png](evidence/AC-13.1-history-page-1.png), [AC-13.1-history-page-2.png](evidence/AC-13.1-history-page-2.png), [US-13-checks.png](evidence/US-13-checks.png) |
| AC-13.2 | The history of one learner while completed sessions of other users are stored; a request with `?userId=<other user>` | Only own sessions are listed (0 of 11 foreign sessions; empty state for a new learner while 61 foreign sessions exist); the extra parameter is rejected with 400 | **Pass** | [AC-13.4-history-empty.png](evidence/AC-13.4-history-empty.png), [US-13-checks.png](evidence/US-13-checks.png) |
| AC-13.3 | One learner completes sessions with the scores 70, 80, 80 and 79 (7/10, 8/10, 8/10, 15/19) and starts an open session between each pair | 70 → no trend ("First session"); 80 → improving; 80 → flat; 79 → declining. The open sessions change nothing. | **Pass** | [AC-13.3-history-trend.png](evidence/AC-13.3-history-trend.png), [US-13-checks.png](evidence/US-13-checks.png) |
| AC-13.4 | SCR-07 of a learner without a completed session | No table; "You have not completed a session yet – Finish a session and your scores appear here." and the link *Start session* | **Pass** | [AC-13.4-history-empty.png](evidence/AC-13.4-history-empty.png), [US-13-checks.png](evidence/US-13-checks.png) |
| AC-13.5 *(Could part)* | SCR-07 with four completed sessions searched for a chart | No chart. FR-51 is not built. | **Not delivered** | [AC-13.3-history-trend.png](evidence/AC-13.3-history-trend.png), DEV-05 |

### 4.5 E5 Admin dashboard

#### US-14 Scenario data model and CRUD API

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-14.1 | `POST /admin/scenarios` with a valid scenario | 201 with the stored scenario, its `id`, `createdAt` and `createdBy` equal to the id of the admin | **Pass** | [US-14-checks.png](evidence/US-14-checks.png) |
| AC-14.2 | `GET /admin/scenarios?limit=10&offset=0`, then `offset=30`; `GET /admin/scenarios/{id}` | 200 with 10 items of 31, every item with `isPhishing`, `indicators` and `explanation`; 1 item at offset 30; the single scenario also carries the answer key | **Pass** | [US-14-checks.png](evidence/US-14-checks.png) |
| AC-14.3 | `PUT` with a new subject and difficulty; `PUT` and `GET` for an id that does not exist | 200 with the new subject and difficulty `hard`; 404; 404 | **Pass** | [US-14-checks.png](evidence/US-14-checks.png) |
| AC-14.4 | `DELETE`; then `DELETE` again and `GET`; the list; twelve new sessions of 20 from a pool of 30; later one session that uses the whole pool of 19 | 204 with an empty body; 404; 404; the scenario is not in the list; it is offered in 0 of the 12 sessions; none of 12 deleted scenarios is in the 19-scenario session | **Pass** | [US-14-checks.png](evidence/US-14-checks.png) |
| AC-14.5 | Create with: no explanation; a subject of 201 characters; a body of 5001 characters; six links; the unknown field `notes`; the indicator code `looks_odd`. Replace with an unknown code and without a subject. | 400 eight times; `errors[]` names `explanation`, `subject`, `body`, `displayedLinks`, `notes`, `indicators.0`, `indicators.0`, `subject`; the number of scenarios is unchanged and the stored scenario is unchanged | **Pass** | [US-14-checks.png](evidence/US-14-checks.png) |
| AC-14.6 | The `audit_events` rows of one scenario are read after its create, update and delete | Exactly 3 new rows, one per action, all with the admin as actor and a UTC time. `create`: the nine fields that were set; `update`: `subject`, `difficulty` (the two that changed); `delete`: empty list. The table has no column for field values. | **Pass** | [US-14-checks.png](evidence/US-14-checks.png) |
| AC-14.7 | Audit events counted before and after 8 requests answered 400, one answered 403 and three answered 404. Read: the contract and `api/src` for an operation that changes or deletes an audit event. | 2 events before, 2 after. The contract has no audit path; no source file updates or deletes an audit event; the repository only offers `create` and two read functions. | **Pass** | [US-14-checks.png](evidence/US-14-checks.png) |

#### US-15 Admin scenario management UI

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-15.1 | The admin opens *Scenarios* (SCR-08), then *Next* | A table with subject, sender, verdict, difficulty, last change and actions: 20 rows, "Showing 1–20 of 30 scenarios"; page 2 has 10 rows | **Pass** | [AC-15.1-scenario-table-page-1.png](evidence/AC-15.1-scenario-table-page-1.png), [AC-15.1-scenario-table-page-2.png](evidence/AC-15.1-scenario-table-page-2.png), [US-15-checks.png](evidence/US-15-checks.png) |
| AC-15.2 | SCR-09 *New scenario*: *Save scenario* with every field empty; then with valid values; then an edit (difficulty Medium → Hard) | Empty: the summary "6 fields need your attention" and a message next to each invalid field; nothing is saved (31 scenarios before and after). Valid: back on SCR-08 with the toast "Scenario saved." and the new row. Edit: the row shows *Hard*, and so does the data store. | **Pass** | [AC-15.2-form-validation.png](evidence/AC-15.2-form-validation.png), [AC-15.2-scenario-saved.png](evidence/AC-15.2-scenario-saved.png), [AC-15.2-scenario-edited.png](evidence/AC-15.2-scenario-edited.png), [US-15-checks.png](evidence/US-15-checks.png) |
| AC-15.3 | *Delete* on a row: first *Cancel*, then *Delete* again and *Delete scenario* | The dialog "Delete this scenario? “T71 delete me” will be removed from the library. This cannot be undone." appears. After *Cancel* the row is still there and still stored. After the confirmation the row has left the table and the scenario is deleted. | **Pass** | [AC-15.3-delete-confirmation.png](evidence/AC-15.3-delete-confirmation.png), [AC-15.3-after-delete.png](evidence/AC-15.3-after-delete.png), [US-15-checks.png](evidence/US-15-checks.png) |
| AC-15.4 | A learner is logged in: the entries of the main navigation; then `/admin/scenarios`, `/admin/scenarios/new`, `/admin/scenarios/{id}/edit` and `/admin/stats` are opened directly | Navigation: *Home*, *History* only; no *Administration* card on the home screen. Each of the four addresses shows "You are not allowed to open this page" and no administration screen. Typed into a new tab, the address leads to the login screen. | **Pass** | [AC-15.4-learner-navigation.png](evidence/AC-15.4-learner-navigation.png), [AC-15.4-learner-opens-admin-address.png](evidence/AC-15.4-learner-opens-admin-address.png), [US-15-checks.png](evidence/US-15-checks.png) |

#### US-17 Bootstrap first admin

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-17.1 | Clean volume, both first-admin values set, start | One account with the configured username, the role `admin` and an `$argon2id$` hash; log: `First admin account created` with the username and without the password; login with the configured values: 200 | **Pass** | [US-17-checks.png](evidence/US-17-checks.png), [AC-18.2-admin-home.png](evidence/AC-18.2-admin-home.png) |
| AC-17.2 | `docker compose restart api` | Still 1 admin account; id, hash and change time of the row are identical; log: `First-admin bootstrap skipped: an admin account already exists` | **Pass** | [US-17-checks.png](evidence/US-17-checks.png) |
| AC-17.3 | Clean volume, both first-admin values empty, start | The stack starts and is healthy; 0 admin accounts; log: `First-admin bootstrap skipped: values not set, no admin account is created`, naming the two variables; no secret in the log | **Pass** | [US-17-checks.png](evidence/US-17-checks.png) |
| AC-17.4 | Inspection: the source files, both images and `.env.example` | No line assigns an administrator password. The API image has no `.env` file; the web image names no secret. `.env.example` holds the placeholder `change-me-to-a-strong-password`; the code knows the text `change-me` only as the marker of a value that is refused. | **Pass** | [US-17-checks.png](evidence/US-17-checks.png) |
| AC-17.5 | Inspection: `README.md`, section *First administrator* | The section names both variables with their rules, says to set them before the first start, and describes the restart and the missing-values case | **Pass** | [US-17-checks.png](evidence/US-17-checks.png) |

The data store also holds the account `seed-library` (role `learner`), which owns the seed scenarios. Its hash is built from random bytes, so nobody can log in with it.

### 4.6 E6 Platform and quality

#### US-18 One-command Docker deployment

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-18.1 | `docker compose down -v`, then `docker compose up` with the images already built; the time until `db`, `api` and `web` are healthy and `GET /api/v1/health` answers 200 on port 8080 | **20.4 s** (limit 180 s); all three services healthy. Note: with an unchanged copy of `.env.example` the API refuses to start until the first-admin password is set (section 2.1, DEV-02). | **Pass** | [US-18-checks.png](evidence/US-18-checks.png) |
| AC-18.2 | `http://localhost:8080` is opened, the bootstrap admin logs in and starts a session of 10 | The home screen with the *Administration* card; a session with 10 seed scenarios starts and shows the first message | **Pass** | [AC-18.2-admin-home.png](evidence/AC-18.2-admin-home.png), [AC-18.2-admin-session-started.png](evidence/AC-18.2-admin-session-started.png), [US-18-checks.png](evidence/US-18-checks.png) |
| AC-18.3 | `GET /api/v1/health` without a token | 200 `{"status":"ok"}` | **Pass** | [US-18-checks.png](evidence/US-18-checks.png) |
| AC-18.4 | Inspection: tracked files, `.gitignore`, `.env.example`, and a search of the tracked text files for keys, tokens and assigned secrets | Only `.env.example` is tracked; `.env` is ignored; the three secret values of `.env.example` are `change-me…` placeholders; 0 suspicious lines. The only literal credentials in `docker-compose.yml` belong to the disposable test database. | **Pass** | [US-18-checks.png](evidence/US-18-checks.png) |

#### US-19 CI pipeline

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-19.1 | Inspection: `.github/workflows/ci.yml`. The commands of the four jobs were also run on the walkthrough machine. | The workflow runs on every pull request with the jobs `lint` (ESLint, Prettier check, Spectral), `test` (tests with coverage, PostgreSQL service), `build` (type check, build) and `docker` (both images), plus `audit`. Locally all of these commands end without an error on the committed files. The first run on GitHub has not happened yet. | **Pass** (inspection) | [US-19-checks.png](evidence/US-19-checks.png) |
| AC-19.2 | Inspection of the repository settings | Not possible on a local clone: branch protection is a setting of the repository on GitHub and is set by a person after the merge of T-44 | **Open** | [US-19-checks.png](evidence/US-19-checks.png), section 6 |
| AC-19.3 | `npm run test:coverage` (the command of the `test` job); the coverage settings; one extra run of the web tests with the threshold raised to 99.5 % | Exit code 0. Line coverage: `api` 93.92 % (572 of 609), `web` 98.29 % (920 of 936), together 96.57 %; `lcov.info` is written per workspace. The threshold is 50 % lines in both workspaces; only test files, type declarations and the two entry files are left out, no security, scoring or validation module. With the raised threshold the command fails: "Coverage for lines (98.29%) does not meet global threshold (99.5%)", exit code 1. | **Pass** | [US-19-checks.png](evidence/US-19-checks.png) |

#### US-20 Test suite and test plan

| Criterion | What was done | What was observed | Result | Evidence |
|---|---|---|---|---|
| AC-20.1 | Inspection: `docs/qa/Test-Plan.md` (version 2.0) | The plan has the sections Scope, Tools, Test levels, Responsibilities, and Evidence and reporting, and names Vitest, Supertest, React Testing Library, Playwright and `@vitest/coverage-v8` with ADR-0001 | **Pass** | [US-20-checks.png](evidence/US-20-checks.png) |
| AC-20.2 | The test files for scoring, input validation, authentication and the session flow are located; the whole suite is run | The files exist (`scoringService.test.ts`, `validation.test.ts`, `auth.test.ts`, `sessionStart.test.ts`, `answers.test.ts`, `complete.test.ts`). The run: 60 test files, 1 405 tests passed, 0 failed, 1 `todo` (AC-04.5). The run on GitHub is still to come (AC-20.4). | **Pass** | [US-20-checks.png](evidence/US-20-checks.png) |
| AC-20.3 | Inspection: the table of the three security cases in section 9 of the test plan | The table exists, but it names `rbac-idor.test.ts`, `rate-limit.test.ts` and `session-start.test.ts` with the status "Planned (Sprint 3)". None of the three files exists. The cases are covered by `authorization.test.ts`, `rateLimit.test.ts` and `sessionStart.test.ts`, which pass; the T-70 report (section 6) has the right names. | **Fail** (documentation) | [US-20-checks.png](evidence/US-20-checks.png), DEV-03 |
| AC-20.4 | The evidence of the sprint submission | The submission (T-72) is not made yet, and the CI run does not exist yet. The local run wrote the lcov files with 96.57 % lines. | **Open** | [US-20-checks.png](evidence/US-20-checks.png), section 6 |

---

## 5 Deviations (issue-ready entries)

Each entry can be copied into a GitHub issue with the *Bug report* template (test plan, section 13.1). The severity is a proposal; QA sets it at triage. Environment of all entries: branch `develop`, commit `41b4427`, Docker Compose stack on `http://localhost:8080`, 15 November 2026.

| ID | Title | Criterion | Kind | Proposed severity |
|---|---|---|---|---|
| DEV-01 | API starts with the placeholder `JWT_SECRET` of `.env.example` | none (observation; related to AC-03.2, C-11) | Security | High |
| DEV-02 | AC-18.1 says a plain copy of `.env.example` is enough, but the API refuses to start with it | AC-18.1 | Requirement wording | Low |
| DEV-03 | Test plan links the three security cases to test files that do not exist | AC-20.3 | Documentation | Low |
| DEV-04 | Registration requests are not rate-limited | AC-04.5 (Should part) | Missing Should part | Low |
| DEV-05 | Score history has no chart | AC-13.5 (Could part) | Missing Could part | Low |

### DEV-01 – `[BUG] API starts with the placeholder JWT_SECRET of .env.example`

- **Labels:** `type:bug`, `security`, `severity:high`, epic E1
- **Story / criterion:** US-03 (AC-03.2 "the role is taken only from the signed token"), constraint C-11. No criterion fails by its wording; the rule behind AC-03.2 can be bypassed in a misconfigured installation.
- **Preconditions:** `.env` is a copy of `.env.example` in which only `ADMIN_BOOTSTRAP_PASSWORD` was changed, so `JWT_SECRET=change-me-to-a-long-random-value`.
- **Steps to reproduce:**
  1. `docker compose up --build`. The API starts and is healthy.
  2. Register a learner and log in. Read the payload of the access token (`sub`, `role`, `iat`, `exp`; algorithm HS256).
  3. Change `role` to `admin` and sign the token again with the text `change-me-to-a-long-random-value`, which is published in the repository.
  4. `GET /api/v1/admin/scenarios` with that token.
- **Expected:** The API refuses to start with the placeholder key, in the same way as it already refuses the placeholder `ADMIN_BOOTSTRAP_PASSWORD`. A token signed with a published value must never be accepted.
- **Actual:** The API starts. Step 4 answers 200 with the scenarios and their answer keys: every learner can make themselves an admin.
- **Evidence:** [OBS-1-checks.png](evidence/OBS-1-checks.png)
- **Suggested fix:** In the start-up configuration, refuse a `JWT_SECRET` that starts with `change-me` (same marker as in `api/src/bootstrap/admin.ts`), add a unit test, and say so in the README next to the first-admin rules. The same check is worth considering for `POSTGRES_PASSWORD`.
- **Suggested owner / task:** Ali Kaan Demiralp, in T-76 (security hardening review).

### DEV-02 – `[BUG] AC-18.1: a plain copy of .env.example does not start the system`

- **Labels:** `type:bug`, `severity:low`, `documentation`, epic E6
- **Story / criterion:** US-18, AC-18.1 ("`.env` copied from `.env.example`"), FR-68
- **Steps to reproduce:** clean checkout; `cp .env.example .env`; `docker compose up --build`.
- **Expected (by the wording of AC-18.1):** the three services are healthy within 180 seconds.
- **Actual:** the `api` container stops with `ADMIN_BOOTSTRAP_PASSWORD still has the example value from .env.example - set a real password in .env before the first start`; `web` never starts. After the value is set, the start takes 20.4 s.
- **Assessment:** the behaviour is intended and documented (README, *First administrator*; AC-17.4 forbids a default administrator password). The criterion is wrong, not the product.
- **Suggested fix:** correct the Given of AC-18.1 to "`.env` copied from `.env.example` with the `change-me` values replaced" in the next version of the refined backlog (the backlog says that it is corrected when it disagrees with a decision), and use the same wording in the clean-machine check T-43 and the run guide T-77.
- **Suggested owner / task:** Duhan Kaan Şenol, with T-79 (as-built traceability).

### DEV-03 – `[BUG] Test plan links the three security cases to test files that do not exist`

- **Labels:** `type:bug`, `severity:low`, `documentation`, epic E6
- **Story / criterion:** US-20, AC-20.3, decision D-16
- **Steps to reproduce:** open `docs/qa/Test-Plan.md`, section 9, table of the security cases; look for the three files in `api/test/integration/`.
- **Expected:** the table links each case to the test file that covers it, with the status *Passing in CI*.
- **Actual:** the table names `rbac-idor.test.ts`, `rate-limit.test.ts` and `session-start.test.ts` with the status "Planned (Sprint 3)". The files are called `authorization.test.ts`, `rateLimit.test.ts` and `sessionStart.test.ts`. In the whole plan 18 of the 31 named test files do not exist under the planned name.
- **Evidence:** [US-20-checks.png](evidence/US-20-checks.png). The right names are in `docs/sprint-3/Unit-Test-and-Coverage-Report.md`, section 6.
- **Suggested fix:** update the file names and the status column of the test plan to the as-built state (new version of the plan and its PDF).
- **Suggested owner / task:** Erol Yağız Gemalmaz, with T-74 (integration test report).

### DEV-04 – `[BUG] Registration requests are not rate-limited (Should part of US-04)`

- **Labels:** `type:bug`, `severity:low`, `security`, epic E1
- **Story / criterion:** US-04, AC-04.5, FR-16 (priority Should)
- **Steps to reproduce:** send 40 `POST /api/v1/auth/register` requests in a row from one address.
- **Expected:** above the registration limit the answer is 429 with `Retry-After`.
- **Actual:** 40 answers, none of them 429. `api/src/routes/auth.ts` puts a limiter in front of the login route only. The registration form already shows a waiting message when it gets a 429.
- **Evidence:** [US-04-checks.png](evidence/US-04-checks.png); the test suite lists the case as `it.todo` (TC-19).
- **Suggested fix:** add a limiter for the register route with its own configuration value, and turn the `todo` into a test. The backlog allows removing this part first if time runs out (section 7.4).
- **Suggested owner / task:** Ali Kaan Demiralp; decide in Final sprint planning, for example with T-76.

### DEV-05 – `[BUG] Score history has no chart (Could part of US-13)`

- **Labels:** `type:bug`, `severity:low`, epic E4
- **Story / criterion:** US-13, AC-13.5, FR-51 (priority Could)
- **Steps to reproduce:** complete two or more sessions; open *History*.
- **Expected:** a chart shows the score over time.
- **Actual:** the table with date, score, correct verdicts and trend is shown; there is no chart.
- **Evidence:** [AC-13.3-history-trend.png](evidence/AC-13.3-history-trend.png)
- **Suggested fix:** only after all Must and Should work is done: a small accessible line chart above the table, with the table as its text alternative.
- **Suggested owner / task:** Duhan Kaan Şenol; Product Owner decides whether it enters the Final sprint.

---

## 6 Open criteria and how they are closed

| Criterion | Why it is open | Who closes it | When |
|---|---|---|---|
| AC-19.2 | The four jobs must be required status checks of the branch protection. This is a setting of the repository on GitHub. | Ali Kaan Demiralp (DevOps) sets it; Duhan Kaan Şenol checks it on the settings page | After the merge of T-44, before the Sprint 3 submission (T-72) |
| AC-20.4 | The evidence is collected at the sprint submission: the test report of the CI run and the coverage artefact | Furkan Berkay Öztürk (T-72) with Erol Yağız Gemalmaz | With T-72 |
| AC-19.1 (note) | Passed by inspection; the first real run of the workflow on GitHub still has to be watched | Ali Kaan Demiralp | After the merge of T-44 |
| AC-09.4 (note) | Passed in Chromium, Firefox and Edge; Google Chrome itself was not installed | Duhan Kaan Şenol shows the journey in Chrome at the Sprint 3 review; Erol Yağız Gemalmaz covers all three browsers in T-47 | Sprint 3 review; Final sprint |

---

## 7 Which requirements the MVP satisfies and which are open

The functional requirements of the SRS ([`01-Software-Requirements-Specification.md`](../sprint-2/01-Software-Requirements-Specification.md), version 1.1) are traced through their stories (SRS section 8.1). "Shown" means that every criterion of the story that belongs to the requirement passed in section 4.

| Feature | Requirements | Priority | State in the MVP |
|---|---|---|---|
| F1.1 Registration and login | FR-01 … FR-10 | M | **Shown** (US-01, US-02) |
| F1.2 Access control and abuse protection | FR-11 … FR-15, FR-17 … FR-20 | M | **Shown** (US-03, US-04, US-05). Hardening item DEV-01. |
| | FR-16 registration rate limit | S | **Open** – not built (DEV-04) |
| F2.1 Scenario content | FR-21 … FR-24 | M | **Shown** (US-06) |
| | FR-25 … FR-27 indicator vocabulary | S | Delivered with US-07 in Sprint 2; not part of this walkthrough. Seen on the way: an unknown code gets 400 (FR-27), and the feedback shows name and description of each indicator (FR-26); see [US-07-checks.png](evidence/US-07-checks.png). |
| F3.1 Training session lifecycle | FR-28 … FR-43 | M | **Shown** (US-08, US-10, US-11) |
| F3.2 Learner interface | FR-44 … FR-47 | M | **Shown** (US-09, US-12) |
| F4.1 Score history | FR-48 … FR-50 | M | **Shown** (US-13) |
| | FR-51 history chart | C | **Open** – not built (DEV-05) |
| F5.1 Scenario management | FR-52 … FR-64 | M | **Shown** (US-14, US-15, US-17) |
| F5.2 Administrator statistics | FR-65 … FR-67 | S | **Open** – planned for the Final sprint (US-16, T-38, T-39). The navigation entry *Statistics* opens a page that says "This screen is not available yet."; a learner already gets 403 from the address. |
| F6.1 Deployment and delivery pipeline | FR-68 … FR-71 | M | **Shown** (US-18); wording of AC-18.1: DEV-02 |
| | FR-72 CI checks on every pull request | M | Workflow **shown** by inspection and local runs; the branch protection is **open** (AC-19.2) |
| | FR-73 coverage report and 50 % gate | M | **Shown** locally (96.57 % lines; the gate fails below the threshold); the CI artefact is **open** (AC-20.4) |
| | FR-74, FR-75 dependency and licence scanning | S | Delivered by T-49 (US-22); not part of this walkthrough |
| F6.2 Quality assurance | FR-76 … FR-78 | M | **Shown**: plan, tests and the three security tests exist and pass. The trace table of the plan is out of date (DEV-03). |
| | FR-79 static analysis | S | **Open** – Final sprint (US-23) |
| F6.3 API tooling | FR-80, FR-81 | S | Delivered by T-48 and T-44 (US-21); not part of this walkthrough. Seen on the way: `npm run lint:api` reports no error. |
| F7.1 Optional enhancements | FR-82 … FR-85 | C | **Open** – not built (US-24, US-25) |

In numbers: of the 68 Must requirements, 66 are shown completely. FR-72 and FR-73 are shown except for the parts that only exist on GitHub. No Must requirement is contradicted by the behaviour of the MVP.

---

## 8 How to repeat the walkthrough

1. `cp .env.example .env` and replace the `change-me` values (at least `ADMIN_BOOTSTRAP_PASSWORD`, 12 to 128 characters, and `JWT_SECRET`).
2. `docker compose up --build`, wait until `docker compose ps` shows `db`, `api` and `web` as healthy, and open `http://localhost:8080`. For a clean start remove the data first with `docker compose down -v`.
3. Browser criteria: follow the column *What was done* of section 4 on the screens. The token is kept in memory only, so a reload of the page ends the login; move with the navigation of the application.
4. API criteria: send the requests of the column *What was done* to `http://localhost:8080/api/v1` (for example with `curl`), with `Authorization: Bearer <token>` from `POST /auth/login`. The answer keys needed for AC-11.2 and AC-13.3 come from `GET /admin/scenarios` as the admin.
5. Data-store criteria: `docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'`, tables `users`, `scenarios`, `training_sessions`, `session_items`, `answers`, `audit_events`.
6. Log criteria: `docker compose logs api`.
7. Test criteria: `docker compose --profile test up -d db-test`, set `TEST_DATABASE_URL` as in `.env.example`, then `npm run test:coverage`.
8. Do AC-08.5 (delete scenarios) and AC-05.2 (`docker compose stop db`, later `docker compose start db`) last.

For screenshots, Playwright is already a development dependency: `npx playwright install chromium firefox` downloads the browsers.

---

## Appendix A – Selected screenshots

**AC-09.1, AC-09.2, AC-05.3 – a message in the inbox view (SCR-04), 1366×768.** Markup in the body is shown as text; links are text.

![Inbox scenario view on a laptop](evidence/AC-09.1-inbox-message-laptop.png)

**AC-10.6 – feedback beside the same message (SCR-05).** The word marked in the link block is the text selection left by the double click of the AC-09.2 check.

![Feedback panel](evidence/AC-10.6-feedback-panel.png)

**AC-12.1 – session summary (SCR-06).**

![Session summary with three wrong answers](evidence/AC-12.1-session-summary.png)

**AC-13.3 – score history with the trend of each session (SCR-07).**

![Score history with trend](evidence/AC-13.3-history-trend.png)

**AC-15.2 – validation messages of the scenario form (SCR-09).**

![Scenario form with validation messages](evidence/AC-15.2-form-validation.png)

**AC-15.3 – delete confirmation (SCR-08).** The toast "Scenario saved." in the corner is still on the screen from the edit of AC-15.2 a few seconds earlier.

![Delete confirmation dialog](evidence/AC-15.3-delete-confirmation.png)

**AC-15.4 – a learner opens an administration address.**

![Forbidden screen for a learner](evidence/AC-15.4-learner-opens-admin-address.png)

**AC-09.3 – the inbox view at 390×844.**

<img src="evidence/AC-09.3-inbox-message-phone.png" alt="Inbox scenario view on a phone" width="300">

---

## Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-11-15 | Duhan Kaan Şenol | First version: walkthrough of the 80 criteria of the 18 Must stories against the MVP at commit `41b4427`, five deviation entries (task T-71). |
