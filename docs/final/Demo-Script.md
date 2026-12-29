# Demo Script

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.3 (timings are planned values; they are confirmed or changed in the rehearsal, section 9) |
| Date | 2026-12-29 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Team | SENG 321 – Team 16 |
| Related tasks | T-83 (this script and the [defence outline](Defense-Outline.md)), T-77 (deployment guide), T-43 (clean-machine check), T-47 (end-to-end tests), T-76 (security review), T-59 (user flows), T-84 … T-88 (personal defence notes), T-89 (final submission), T-90 (release) |
| Related stories | Process; the demo shows US-01 … US-04, US-06, US-08 … US-18 |

---

## 1 Summary

| Question | Answer |
|---|---|
| How long is the demo? | **6 minutes and 40 seconds**, six blocks (section 5). |
| Who speaks? | All five members, each about their own work (section 2). |
| What is shown? | The happy path of a learner (FLOW-01, FLOW-03, FLOW-04), the admin side (FLOW-05, FLOW-06), and one security moment: the login rate limit (**429**) and a learner who calls an admin operation (**403**). |
| On what? | The shipped product: `docker compose up` on the demo laptop, `http://localhost:8080`, Google Chrome. Nothing is mocked. |
| What if it fails? | Three fallback levels (section 7): restart the stack (about 20 s), the recorded video (**pending** – not recorded yet), the screenshots in the repository. |
| Were the commands tried? | Partly. The data script and the security commands of sections 4 and 6 were run on 16 November 2026 against the Compose stack of the working copy (section 10). On 26 December 2026 the commands were checked against the files of the official repository, but not run again. **Pending:** a rehearsal with people; no timing has been measured. |

---

## 2 Roles

| Member | Role | Speaks about | Blocks | Time |
|---|---|---|---|---|
| Furkan Berkay Öztürk | Scrum Master | Admin scenario management screens (T-35 … T-37); demo coordination and timekeeping | 4 | 1:00 |
| Ali Kaan Demiralp | Lead Architect, DevOps | One-command start, API recovery, Docker configuration and security controls | 1, 5 | 2:15 |
| Duhan Kaan Şenol | Requirements & UX Engineer | Learner screens and flows | 2 | 2:00 |
| Murat Yatağan | Product Owner | Scenario content, indicator vocabulary and statistics requirements | 3 | 0:35 |
| Erol Yağız Gemalmaz | QA / Test Automation | Automated learner journey, QA verification and test results | 6 | 0:50 |
| | | | **Total** | **6:40** |

Rules for everybody:

- **One driver per block.** The speaker drives the laptop. The next speaker stands ready before the block ends.
- **Timekeeper:** Furkan Berkay Öztürk, with a visible stopwatch.
- Keep transitions short and stay within the allocated time.
- If a technical problem cannot be resolved within 30 seconds, switch to the fallback recording. If the recording is unavailable, use the prepared screenshots.
- Never reload the page or type an address into the address bar while logged in. The access token is kept in memory only (ADR-0003).
- Each member presents their own contribution and identifies the original author when presenting work implemented by another member.
- All timings are planned and remain subject to rehearsal.

---

## 3 Equipment and accounts

| Item | Value |
|---|---|
| Laptop | The demo laptop with Git, Docker Desktop and Node.js 20 or newer (Node.js is needed only for the data script and block 7) |
| Display | 1920×1080 or larger, browser zoom 100 %. 1366×768 also works since the fix of E2E-D01 (2026-11-17): the *Next scenario* button is visible without scrolling for all 30 seed scenarios. |
| Browser | Google Chrome, two windows: **window A** (normal) for the learner, **window B** (incognito) for the admin. The automated tests use Chromium, the engine of Chrome ([traceability](Requirements-Traceability.md), section 5.3), so the demo shows the journey in Chrome itself. |
| Terminal | Git Bash in the repository root, font size 16 or larger, two tabs: **tab 1** stack, **tab 2** security commands |
| Network | Not needed during the demo. The images are built before (section 4). |
| Stopwatch | Phone of the timekeeper |

Accounts (all data is invented; addresses use `example.com`):

| Account | Password | Created by | Used in |
|---|---|---|---|
| Admin: the value of `ADMIN_BOOTSTRAP_USERNAME` in `.env` (default `admin`) | The value of `ADMIN_BOOTSTRAP_PASSWORD` in `.env`. It is known to the team and is never written into a document. | The API at the first start | Blocks 3, 4 |
| `demo.learner` | `demo-passphrase-2026` | Data script (section 4.3) | Block 5 (403); gives the statistics their data |
| `demo.locked` | `demo-passphrase-2026` | Data script | Block 5 (429) |
| `selin.demo` | `demo-passphrase-2026` | **Live** in block 2 | Block 2 |

The three learner passwords are demo data for a local database that is deleted after the demo. They are not secrets.

---

## 4 Set-up before the demo

Run everything in Git Bash in the repository root (the folder with `docker-compose.yml`). Plan 15 minutes; the first build needs a network connection.

### 4.1 One day before

```bash
git clone https://github.com/seng321-team16/phishguard-trainer.git
cd phishguard-trainer
git checkout v1.0.0                 # published final release of T-90
cp .env.example .env
# in .env replace JWT_SECRET (openssl rand -hex 32), ADMIN_BOOTSTRAP_PASSWORD (12+ characters)
# and POSTGRES_PASSWORD (the same value inside DATABASE_URL) - Deployment Guide, section 4
docker compose up --build -d --wait   # first start: 56 s on a fresh GitHub runner; longer on a slower laptop
npm ci                                # only for block 6
npx playwright install chromium       # only for block 6
```

Then record the fallback video (section 7.2) and run the rehearsal (section 9).

**Release tag – published.** GitHub release `v1.0.0` was verified on 29 December 2026 and is marked as Latest.

### 4.2 Thirty minutes before: clean state

```bash
docker compose down -v                # DISPOSABLE DEMO DATABASE ONLY: deletes the database volume: no old accounts, no old results
docker compose up -d --wait           # about 20 s; migrate (migrations, 30 seed scenarios) ends, then api creates the first admin
docker compose ps                     # db, api, web: all "healthy" (migrate has exited)
curl -s http://localhost:8080/api/v1/health        # {"status":"ok"}
docker compose logs migrate api | grep -E "seed|admin"   # "[seed] Scenarios: 30 added, 0 already present" and "First admin account created"
```

### 4.3 Demo data

The script registers `demo.learner` and `demo.locked` and plays two sessions of five scenarios for `demo.learner`, so that the admin statistics are not empty. It uses only the public API of the running stack.

```bash
node --input-type=module - <<'EOF'
const api = 'http://localhost:8080/api/v1';
const password = 'demo-passphrase-2026';
const call = async (path, body, token) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(api + path, { method: 'POST', headers, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json() };
};
for (const username of ['demo.learner', 'demo.locked']) {
  const r = await call('/auth/register', { username, email: username + '@example.com', password });
  console.log('register ' + username + ': ' + r.status);
}
const { data: login } = await call('/auth/login', { username: 'demo.learner', password });
// two short sessions: first every verdict "legitimate", then every verdict "phishing"
for (const verdict of ['legitimate', 'phishing']) {
  const { data: session } = await call('/sessions', { scenarioCount: 5 }, login.accessToken);
  for (const scenario of session.scenarios) {
    await call('/sessions/' + session.id + '/answers', { scenarioId: scenario.id, verdict }, login.accessToken);
  }
  const done = await call('/sessions/' + session.id + '/complete', null, login.accessToken);
  console.log('session, all "' + verdict + '": ' + done.status + ', score ' + done.data.score);
}
EOF
```

Expected output (the scores differ from run to run, because the scenarios are drawn at random):

```text
register demo.learner: 201
register demo.locked: 201
session, all "legitimate": 200, score 20
session, all "phishing": 200, score 80
```

A second run prints `409` for the two registrations (the accounts exist) and adds two more sessions. That is harmless.

### 4.4 Screen layout at the start

| Where | State |
|---|---|
| Window A (Chrome) | `http://localhost:8080` – the login screen, nobody logged in |
| Window B (Chrome, incognito) | `http://localhost:8080` – the login screen, nobody logged in |
| Terminal tab 1 | `docker compose ps` already printed |
| Terminal tab 2 | Empty; the commands of section 6 are in a text file, ready to paste |
| Text file `demo-paste.txt` (not in the repository) | The scenario of block 4 and the commands of section 6 |

Do **not** log in before the demo: a token lives 60 minutes and a reload ends the login.

---

## 5 Timed script

Total planned duration: 6 minutes and 40 seconds.

The stack is already running from release v1.0.0. All timings are planned and must be verified during rehearsal.

### Block 1 – Startup and API recovery (0:00 – 1:10) – Ali Kaan Demiralp

| Time | Do | Say (key points) |
|---|---|---|
| 0:00 | Show `docker compose ps`. | One command starts the application stack. |
| 0:15 | Show migration and seed logs. | The migration service prepares the database and loads 30 seed scenarios. |
| 0:30 | Simulate an unexpected API process failure. | Docker automatically restarts the API according to its restart policy. |
| 0:45 | Show the restarted API container. | PostgreSQL data is stored separately in a persistent volume. |
| 1:00 | Check the API health endpoint and verify recovery. | The API is available again. |

The exact process-failure command and recovery verification must be confirmed by Ali during rehearsal. Do not delete or reset the database volume.

### Block 2 – Learner journey (1:10 – 3:10) – Duhan Kaan Şenol

| Time | Do | Say (key points) |
|---|---|---|
| 1:10 | Register `selin.demo` in window A. | A visitor creates a learner account. |
| 1:30 | Log in and start a session with three scenarios. | The server selects scenarios from the library. |
| 1:45 | Answer the first scenario and show the feedback. | The learner receives immediate feedback and explanations of the indicators. |
| 2:10 | Complete the remaining two scenarios. | The learner practises identifying phishing and legitimate messages. |
| 2:45 | Show the session summary and history. | The learner can review results and track progress. |
| 3:05 | Hand over to Murat. | |

Leave the learner logged in.

### Block 3 – Admin statistics (3:10 – 3:45) – Murat Yatağan

| Time | Do | Say (key points) |
|---|---|---|
| 3:10 | Open window B and log in as administrator. | The administrator has access to scenario management and statistics. |
| 3:25 | Open Statistics and show Hardest scenarios. | The statistics identify which scenarios learners find most difficult. |
| 3:40 | Hand over to Furkan. | |

Murat explains the product requirements and statistics rules. The implementation is credited to Ali.

### Block 4 – Admin scenario management (3:45 – 4:45) – Furkan Berkay Öztürk

| Time | Do | Say (key points) |
|---|---|---|
| 3:45 | Open Scenarios. | Administrators can manage the training scenario library. |
| 3:50 | Open New scenario and enter the prepared values. | The scenario form supports message content, verdict, difficulty and indicators. |
| 4:15 | Show the preview. | The preview shows how the message will appear to the learner. |
| 4:25 | Save the scenario and show the new row. | The scenario is validated and saved. |
| 4:35 | Open the delete confirmation and confirm. | The scenario is soft-deleted, preserving references from previous results. |
| 4:45 | Hand over to Ali. | |

Scenario to paste (invented brand, reserved domains):

| Field | Value |
|---|---|
| Subject | `Demo - your parcel is waiting at the depot` |
| Sender name | `Kargola Delivery` |
| Sender address | `support@kargola-delivery.example.com` |
| Body | `Dear customer, we could not deliver your parcel. Confirm your address within 24 hours or the parcel is returned.` |
| Link | Label `Track your parcel`, target `http://kargola.example.org/track` |
| Correct verdict | Phishing |
| Indicators | Urgent or threatening language; Generic greeting |
| Difficulty | Easy |
| Explanation | `The message is not addressed to you by name and sets a deadline to make you act quickly.` |

### Block 5 – Security controls (4:45 – 5:50) – Ali Kaan Demiralp

| Time | Do | Say (key points) |
|---|---|---|
| 4:45 | Run command S1. | Five failed login attempts return 401; the sixth returns 429. |
| 5:05 | Explain the rate-limit window and demonstrate that a correct password is also rejected while the limit is active. | The restriction remains active until the rate-limit window expires. |
| 5:20 | Run command S2 with a learner token. | A learner cannot access an administrator operation, even through a direct API request. |
| 5:40 | Show HTTP 403 and hand over to Erol. | Authorisation is enforced by the server. |

Command S3 is optional if time permits.

### Block 6 – Automated testing (5:50 – 6:40) – Erol Yağız Gemalmaz

| Time | Do | Say (key points) |
|---|---|---|
| 5:50 | Run command T1. | The learner journey is also verified by an automated end-to-end test. |
| 6:05 | Explain the running test. | The test compares feedback, summary and history against the running application. |
| 6:25 | Show the result if the test has completed. | 36 end-to-end tests passed in CI and 38 passed in the all-browser run. |
| 6:40 | Return to the presentation. | |

If the test does not finish within the allocated time, show the prepared test evidence instead.

The automated journey implementation is credited to Ali; Erol presents the QA verification and test results.

---

## 6 Commands for the demo

Keep them in `demo-paste.txt` and paste them; do not type them live. All of them run in Git Bash in the repository root.

**S1 – login rate limit (429).** Expected output: `401` five times, then `429`.

```bash
for i in 1 2 3 4 5 6; do curl -s -o /dev/null -w "%{http_code}\n" -H "Content-Type: application/json" \
  -d '{"username":"demo.locked","password":"wrong-password-000"}' http://localhost:8080/api/v1/auth/login; done
```

Run S1 before any failed login attempts for demo.locked. If the account is already rate-limited, wait until its window expires before demonstrating the sequence.

**S2 – learner token on an admin operation (403).**

```bash
TOKEN=$(curl -s -H "Content-Type: application/json" \
  -d '{"username":"demo.learner","password":"demo-passphrase-2026"}' \
  http://localhost:8080/api/v1/auth/login | sed -E 's/.*"accessToken":"([^"]+)".*/\1/')
curl -s -w "\nHTTP %{http_code}\n" -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/v1/admin/scenarios
```

Expected output:

```text
{"type":"about:blank","title":"Forbidden","status":403,"detail":"You are not allowed to do this","instance":"/api/v1/admin/scenarios"}
HTTP 403
```

**S3 – no token (401).** Expected output: `HTTP 401`.

```bash
curl -s -o /dev/null -w "HTTP %{http_code}\n" http://localhost:8080/api/v1/admin/stats
```

**T1 – the main journey as an automated test in a visible browser.**

```bash
npm run e2e -w @phishguard/e2e -- --headed --project=chromium learner-journey
```

The suite runs against the already running stack and loads `.env` from the repository root (`e2e/playwright.config.ts`); the admin account is read from `ADMIN_BOOTSTRAP_USERNAME` and `ADMIN_BOOTSTRAP_PASSWORD` (`e2e/support/env.ts`), and the learner journey registers its own user with a random name. No password is typed or shown.

---

## 7 Fallback plan

Decide fast: **if a problem is not solved within 30 seconds, go one level down.** The Scrum Master decides and says it aloud; the current speaker keeps talking.

### 7.1 Level 1 – repair the live demo (up to 30 seconds)

| What you see | Likely cause | Action |
|---|---|---|
| The login screen appears in the middle of a block | Somebody reloaded the page; the token was in memory only | Log in again and continue. Say: "a reload ends the login, by design". |
| "Something went wrong" or `502 Bad Gateway` | The API container is restarting | Terminal: `docker compose ps`, then `docker compose up -d --wait` (20 s). Meanwhile the speaker explains the architecture. |
| Login answers 429 for an account that is needed | The rate-limit window of that username is still open | Wait for the countdown, or use another account. The counters are also empty after `docker compose restart api`. |
| Port 8080 is busy, or Docker is not running | Laptop state | Start Docker Desktop; if it takes longer than 30 seconds: level 2. |
| Block 6: the browser does not open or the test fails | Playwright browser missing, or `npm ci` not run | Skip the run and show the HTML report of the rehearsal run, which the reporter of `e2e/playwright.config.ts` writes: `npx playwright show-report e2e/playwright-report` (to be tried in the rehearsal), or name the results of the [Integration and E2E Test Report](Integration-and-E2E-Test-Report.md), section 1. |
| The *Next scenario* button is not visible | Browser zoom above 100 %, or a display smaller than 1366×768 | Set the zoom to 100 % (Ctrl+0); if that is not enough, scroll inside the feedback panel or press Tab. |

### 7.2 Level 2 – recorded video

A screen recording of the whole demo, made in the rehearsal on the demo laptop from the release version, without sound; the speakers narrate live with the same script and the same timings. **Pending:** the video has not been recorded yet; the table gives the planned file names and places.

| Item | Value |
|---|---|
| File name | `PhishGuard-Trainer-Demo-v1.0.0.mp4` (1920×1080, about 6 minutes and 40 seconds) |
| Copy 1 | Demo laptop: `C:\demo\phishguard\PhishGuard-Trainer-Demo-v1.0.0.mp4`, already open and paused in a media player before the demo starts |
| Copy 2 | USB stick of the Scrum Master, the same file name in the root folder |
| Copy 3 | Team cloud folder – link: **pending**. No video has been recorded on 26 December 2026, and the [final submission](00-Final-Submission.md) gives no video link. |
| Not in Git | The video is not committed to the repository because of its size. |

How to switch: the Scrum Master says "we continue with the recording of the same steps", brings the player to the front and jumps to the start time of the current block (the times of section 5 are the times in the video).

### 7.3 Level 3 – screenshots in the repository

If neither the stack nor the video can be shown (for example another computer must be used), open these files from the official repository. They were taken in the MVP acceptance walkthrough of Sprint 3 ([walkthrough](../sprint-3/MVP-Acceptance-Walkthrough.md)), so they show the product of `v0.3.0`. The folder `e2e/evidence/` of earlier versions of this script does not exist in the official repository.

| Block | File |
|---|---|
| 2 – scenario | `docs/sprint-3/evidence/AC-09.1-inbox-message-laptop.png` |
| 2 – feedback | `docs/sprint-3/evidence/AC-10.6-feedback-panel.png` |
| 2 – summary, history | `docs/sprint-3/evidence/AC-12.1-session-summary.png`, `docs/sprint-3/evidence/AC-13.3-history-trend.png` |
| 2 – phone width | `docs/sprint-3/evidence/AC-09.3-inbox-message-phone.png`, `docs/sprint-3/evidence/AC-09.3-feedback-phone.png` |
| 3 – statistics | **No screenshot in the repository** (the statistics screen, US-16, was merged after the walkthrough). Pending: take one in the rehearsal and keep it with the video. |
| 4 – form messages, preview, delete dialog | `docs/sprint-3/evidence/AC-15.2-form-validation.png`, `docs/sprint-3/evidence/AC-05.3-admin-form-preview.png`, `docs/sprint-3/evidence/AC-15.3-delete-confirmation.png` |
| 5 – 429 | `docs/sprint-3/evidence/AC-04.1-login-rate-limited.png` |
| 5 – forbidden | `docs/sprint-3/evidence/AC-15.4-learner-opens-admin-address.png` |
| Everything else | `docs/sprint-3/evidence/` (59 files of the acceptance walkthrough); SonarQube: `docs/final/evidence/sonar-overview.png` |

### 7.4 If a speaker is missing

| Missing | Block taken by |
|---|---|
| Furkan Berkay Öztürk | Block 4: Duhan Kaan Şenol; timekeeper: Erol Yağız Gemalmaz |
| Ali Kaan Demiralp | Blocks 1 and 5: Erol Yağız Gemalmaz |
| Duhan Kaan Şenol | Block 2: Furkan Berkay Öztürk |
| Murat Yatağan | Block 3: Furkan Berkay Öztürk |
| Erol Yağız Gemalmaz | Block 6: Ali Kaan Demiralp |

Every member reads the whole script, not only their own block.

---

## 8 Things not to do, and questions the demo can raise

| Point | Why |
|---|---|
| Do not reload a page and do not type an address while logged in. | The login ends (token in memory only, limit L-02 of the as-built architecture). |
| Do not use `demo.learner` for the wrong-password attempts. | It would be locked for up to 60 seconds and command S2 would print 429 instead of 403. |
| Do not show `.env` on the projector. | It holds the admin password and the signing key. |
| Do not claim more than the reports say. | On 26 December 2026: no usability session was held, NFR-07 and NFR-08 are open and there is no SUS score; registration is not rate limited (FR-16); the final release `v1.0.0` is published, as verified on 29 December 2026. CI on GitHub and the response time under load (NFR-03) are now evidenced and may be named. Check the state before the defence ([defence outline](Defense-Outline.md), section 5). |
| Two Prisma notices in the log of `migrate` look like warnings. | They are harmless ([Deployment Guide](Deployment-Guide.md), section 10). Block 1 filters the log with `grep`, so they are not shown. |
| The statistics count more users than were registered. | `Users` includes the admin and the internal account `seed-library` that owns the seed scenarios (limit L-10). |

---

## 9 Rehearsal checklist

To be done by the whole team on the demo laptop, at least once, after the release tag exists.

- [ ] Section 4.1 done on the demo laptop from the official repository; the stack is healthy.
- [ ] Sections 4.2 and 4.3 run; the output is as expected.
- [ ] Full run with the stopwatch; the real time of each block is written next to its planned time in section 5. If the total is over 6:40, shorten optional explanations and transitions.
- [ ] Every member has spoken their block and one other member can take it over (section 7.4).
- [ ] The fallback video is recorded during a clean run and the three copies exist (section 7.2); the link replaces the word *pending* in section 7.2.
- [ ] A screenshot of the statistics screen is taken for level 3 (section 7.3).
- [ ] Ali verifies the API process-failure command, automatic recovery, health endpoint and database persistence in block 1.
- [ ] Command T1 of block 6 passes on the demo laptop against the hand-started stack.
- [ ] `demo-paste.txt` is on the laptop and holds no line that must not be seen.
- [ ] After the rehearsal, on the disposable demo database only: `docker compose down -v`, so that the demo starts from section 4.2.

---

## 10 What was checked for this script

| Check | Result |
|---|---|
| Data script of section 4.3 | Run on 16 November 2026 against the Compose stack of the working copy (started with `node e2e/scripts/stack.mjs up`, the same `docker-compose.yml`): `201`, `201`, two sessions completed with `200` (scores 20 and 80). Run a second time: `409`, `409`, two more sessions. |
| S1 | `401` five times, then `429`; the full answer is `application/problem+json` with `Retry-After: 60`. |
| S2, S3 | `403` with the body shown in section 6; `401` without a token. The token extraction with `sed` was checked on the real login answer. |
| T1 | Not run for this script. On 26 December 2026 the command was checked against the official repository: the project `chromium` and the spec `learner-journey.spec.ts` exist in `e2e/playwright.config.ts` and `e2e/tests/`, and `npm run e2e` is the command of the [Integration and E2E Test Report](Integration-and-E2E-Test-Report.md), section 8; the journey passed in the runs of that report. That the suite finds the admin account of a hand-started stack in `.env` was read from `e2e/playwright.config.ts` and `e2e/support/env.ts`, not tried. It is part of the rehearsal. |
| Screen texts and button names | Taken from the user flows, the end-to-end test report of 16 November and the web code (`web/src/layout/Header.tsx`, `web/src/features/admin/`). |
| Timings | Planned, not measured. The rehearsal (section 9) measures them. |
| Start from the official repository at the tag `v1.0.0` | Release tag is available. Starting the demo stack from this tag still needs to be verified during rehearsal. |
| Changes of 26 December 2026 | Checked against the files of the official repository, **not run**: the log command of sections 4.2 and 5 now reads the `migrate` service, because the seed runs there (`docker-compose.yml`, `api/prisma/seed.ts`); the start times are those of the Deployment Guide, section 4; the test numbers are those of the Integration and E2E Test Report, sections 1 and 5; the 403 body of S2 matches `FORBIDDEN_DETAIL` in `api/src/errors/http-error.ts`. The screenshots of section 7.3 exist in `docs/sprint-3/evidence/`. |

---

## Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-11-16 | Furkan Berkay Öztürk | First version for the Final sprint (task T-83). |
| 1.1 | 2026-11-18 | Furkan Berkay Öztürk | Defect E2E-D01 is fixed (2026-11-17): display advice in section 3, the spoken line at 9:10 (all 29 end-to-end tests pass) and the fallback row of section 7 updated. |
| 1.2 | 2026-12-26 | Furkan Berkay Öztürk | Brought to the state of the official repository on 26 December 2026: test numbers and coverage in block 7, start times and the one-shot `migrate` service in sections 4 and 5 (log command now reads `migrate` and `api`), links to `Integration-and-E2E-Test-Report.md` and the Deployment Guide instead of the removed reports, level 3 screenshots from `docs/sprint-3/evidence/`. Release tag `v1.0.0`, fallback video and rehearsal marked as pending. |
| 1.3 | 2026-12-29 | Furkan Berkay Öztürk | Updated to the agreed six-block, 6:40 demo plan. Revised presenter allocation, API recovery demonstration, scenario management, security checks, fallback plan and rehearsal checklist. Release v1.0.0 verified. Recovery commands, timings and fallback recording remain subject to rehearsal. |
