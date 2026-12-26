# Demo Script

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.2 (timings are planned values; they are confirmed or changed in the rehearsal, section 9) |
| Date | 2026-12-26 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Team | SENG 321 – Team 16 |
| Related tasks | T-83 (this script and the [defence outline](Defense-Outline.md)), T-77 (deployment guide), T-43 (clean-machine check), T-47 (end-to-end tests), T-76 (security review), T-59 (user flows), T-84 … T-88 (personal defence notes), T-89 (final submission), T-90 (release) |
| Related stories | Process; the demo shows US-01 … US-04, US-06, US-08 … US-18 |

---

## 1 Summary

| Question | Answer |
|---|---|
| How long is the demo? | **10 minutes**, eight blocks (section 5). |
| Who speaks? | All five members, each about their own work (section 2). |
| What is shown? | The happy path of a learner (FLOW-01, FLOW-03, FLOW-04), the admin side (FLOW-05, FLOW-06), and one security moment: the login rate limit (**429**) and a learner who calls an admin operation (**403**). |
| On what? | The shipped product: `docker compose up` on the demo laptop, `http://localhost:8080`, Google Chrome. Nothing is mocked. |
| What if it fails? | Three fallback levels (section 7): restart the stack (about 20 s), the recorded video (**pending** – not recorded yet), the screenshots in the repository. |
| Were the commands tried? | Partly. The data script and the security commands of sections 4 and 6 were run on 16 November 2026 against the Compose stack of the working copy (section 10). On 26 December 2026 the commands were checked against the files of the official repository, but not run again. **Pending:** a rehearsal with people; no timing has been measured. |

---

## 2 Roles

| Member | Role | Speaks about (own work) | Blocks | Time |
|---|---|---|---|---|
| Furkan Berkay Öztürk | Scrum Master | Opening and closing; admin scenario management screens (T-35 … T-37) | 1, 5, 8 | 2:20 |
| Ali Kaan Demiralp | Lead Architect, DevOps | One-command start and Docker configuration (T-41, T-42, T-77); security controls (T-08, T-10, T-76) | 2, 6 | 2:30 |
| Duhan Kaan Şenol | Requirements & UX Engineer | Learner screens and flows (T-59, T-03, T-06, T-22 … T-31) | 3 | 3:00 |
| Murat Yatağan | Product Owner | Scenario content, indicator vocabulary and admin statistics (T-15, T-16, T-18, T-38, T-39) | 4 | 1:00 |
| Erol Yağız Gemalmaz | QA / Test Automation | The automated end-to-end journey and the test numbers (T-47, T-74, T-43) | 7 | 1:10 |
| | | | **Total** | **10:00** |

Rules for everybody:

- **One driver per block.** The speaker of a block drives the laptop. The next speaker stands ready before the block ends.
- **Timekeeper:** Furkan Berkay Öztürk, with a visible stopwatch. A hand sign at 30 seconds before the end of a block; a block that runs over is cut at its last row ("skip if late" in section 5).
- **Never reload the page (F5) and never type an address into the address bar while logged in.** The access token is kept in memory only (ADR-0003), so a reload ends the login. Use the navigation of the application.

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
| Admin: the value of `ADMIN_BOOTSTRAP_USERNAME` in `.env` (default `admin`) | The value of `ADMIN_BOOTSTRAP_PASSWORD` in `.env`. It is known to the team and is never written into a document. | The API at the first start | Blocks 4, 5 |
| `demo.learner` | `demo-passphrase-2026` | Data script (section 4.3) | Block 6 (403); gives the statistics their data |
| `demo.locked` | `demo-passphrase-2026` | Data script | Block 6 (429) |
| `selin.demo` | `demo-passphrase-2026` | **Live** in block 3 | Block 3 |

The three learner passwords are demo data for a local database that is deleted after the demo. They are not secrets.

---

## 4 Set-up before the demo

Run everything in Git Bash in the repository root (the folder with `docker-compose.yml`). Plan 15 minutes; the first build needs a network connection.

### 4.1 One day before

```bash
git clone https://github.com/seng321-team16/phishguard-trainer.git
cd phishguard-trainer
git checkout v1.0.0                 # the release tag of T-90; until it exists: develop (pending, see below)
cp .env.example .env
# in .env replace JWT_SECRET (openssl rand -hex 32), ADMIN_BOOTSTRAP_PASSWORD (12+ characters)
# and POSTGRES_PASSWORD (the same value inside DATABASE_URL) - Deployment Guide, section 4
docker compose up --build -d --wait   # first start: 56 s on a fresh GitHub runner; longer on a slower laptop
npm ci                                # only for block 7
npx playwright install chromium       # only for block 7
```

Then record the fallback video (section 7.2) and run the rehearsal (section 9).

**Release tag – pending.** On 26 December 2026 the official repository has the tags `v0.1.0`, `v0.2.0` and `v0.3.0` only; `v1.0.0` does not exist yet. Use `develop` until the tag is seen with `git ls-remote --tags origin`.

### 4.2 Thirty minutes before: clean state

```bash
docker compose down -v                # deletes the database volume: no old accounts, no old results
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
| Text file `demo-paste.txt` (not in the repository) | The scenario of block 5 and the commands of section 6 |

Do **not** log in before the demo: a token lives 60 minutes and a reload ends the login.

---

## 5 Timed script

*Skip if late* marks the row that is dropped when the block is behind its time.

### Block 1 – Opening (0:00 – 0:40) – Furkan Berkay Öztürk

| Time | Do | Say (key points) |
|---|---|---|
| 0:00 | Window A shows the login screen. | "PhishGuard Trainer is a web application that trains people to recognise phishing messages. A learner sees messages like in an inbox, decides *phishing* or *legitimate*, and gets feedback at once." |
| 0:20 | – | "In ten minutes you see: the start with one command, a learner session, the admin side, two security checks and the automated tests. Everything runs locally from the release; nothing is mocked." |

### Block 2 – One-command start (0:40 – 1:40) – Ali Kaan Demiralp

| Time | Do | Say (key points) |
|---|---|---|
| 0:40 | Terminal tab 1: show the `docker compose ps` output. | "One command, `docker compose up`, starts PostgreSQL, a one-shot `migrate` job, the API and nginx. Health checks and the exit code of `migrate` decide the order." |
| 1:00 | Run `curl -s http://localhost:8080/api/v1/health`. | "Only nginx publishes a port, 8080. The API and the database cannot be reached from the host." |
| 1:15 | Run `docker compose logs migrate api \| grep -E "seed\|admin"`. | "At every start the `migrate` job applies the migrations and loads the 30 seed scenarios, then exits; only then does the API start and create the first admin from `.env`. There is no default password, and the API refuses to start with the example secrets." |
| 1:30 | – | "With the images already built the stack was healthy in 20 seconds; the limit of our requirement is 180. On a fresh GitHub runner the first start with download and build took 56 seconds." *Skip if late.* |

The stack is already running. Do not start it live: the first build takes too long for the demo.

### Block 3 – Learner journey (1:40 – 4:40) – Duhan Kaan Şenol

Flows FLOW-01, FLOW-03 and FLOW-04 of the [user flows](../sprint-2/05-User-Flows.md).

| Time | Do | Say (key points) |
|---|---|---|
| 1:40 | Window A: *Create account*. Username `selin.demo`, email `selin.demo@example.com`, password `demo-passphrase-2026`. Submit. | "A visitor registers. The password needs 12 to 128 characters; the form checks each field in the browser and the server checks again." |
| 2:05 | The login screen shows "Account created. Log in to start." Type the password, *Log in*. | "After registration the user logs in; registration itself hands out no token. The learner sees *Home* and *History* and no administration entry." |
| 2:20 | *Number of scenarios*: choose **3**. *Start session*. | "A session has ten scenarios by default; I take three to save time. The server draws them at random from the library." |
| 2:35 | Scenario 1: point at sender, subject and a link. | "The message looks like an inbox message. Links are shown as label and real target in plain text; nothing can be clicked, and the scenario text is never rendered as HTML." |
| 2:55 | Choose *Phishing* or *Legitimate*, tick one red flag, submit. | "The learner gives a verdict and may tick the red flags they noticed." |
| 3:05 | Read the feedback panel aloud in one sentence. | "The feedback opens next to the message: correct or not, the red flags with a description, the ones I missed, and an explanation. The answer key reaches the browser only now, with this response." |
| 3:25 | *Next scenario*; answer scenarios 2 and 3 quickly, **one of them wrong on purpose**. | (Short comments only.) |
| 4:00 | *See results*: the summary. | "The summary shows the score, how many were correct, and the scenarios I got wrong." |
| 4:15 | *View history*. | "The history lists my completed sessions, newest first, with a trend against the session before. It only ever shows my own results." |
| 4:30 | Resize the window to phone width for a moment, then back. | "All screens work at phone width without horizontal scrolling." *Skip if late.* |

Leave `selin.demo` logged in in window A.

### Block 4 – Scenario content and statistics (4:40 – 5:40) – Murat Yatağan

| Time | Do | Say (key points) |
|---|---|---|
| 4:40 | Window B: log in as the admin. | "The library starts with 30 scenarios that I wrote: 18 phishing, 12 legitimate, at least 8 of each difficulty. All brands are invented and all addresses use reserved domains such as `example.com`." |
| 5:00 | Point at the navigation: *Scenarios* and *Statistics*. *Statistics*. | "An admin sees two more entries. The statistics show the number of users, the completed sessions and the average score." |
| 5:15 | Point at *Hardest scenarios*. | "These are the scenarios with the lowest rate of correct verdicts. As Product Owner I use this list to see which content needs a better explanation. The figures are aggregates only; no single user can be seen here." |
| 5:30 | – | "Each scenario marks its red flags with a fixed list of nine indicators, the same list in the admin form and in the learner's feedback." *Skip if late.* |

### Block 5 – Admin scenario management (5:40 – 7:00) – Furkan Berkay Öztürk

Flow FLOW-05. Window B, still logged in as admin.

| Time | Do | Say (key points) |
|---|---|---|
| 5:40 | *Scenarios*: the table. | "The admin sees every scenario with its verdict and difficulty." |
| 5:50 | *New scenario*. Press *Save scenario* on the empty form. | "The form names every invalid field; nothing is sent." |
| 6:05 | Paste the values of the table below. Show the preview. | "The preview uses the same component as the learner screen, so the admin sees exactly what the learner will see, without the answer key." |
| 6:30 | *Save scenario*. The notice "Scenario saved." and the new row. | "The server validates the scenario against the API contract and records an audit event for the change." |
| 6:40 | *Delete* on the new row, read the dialog, confirm. | "A delete needs a confirmation. It is a soft delete: old results keep their reference, and the scenario is never offered again." |
| 6:55 | – | (Hand over.) *Skip the edit step; it is not shown.* |

Scenario to paste (invented brand, reserved domains):

| Field | Value |
|---|---|
| Subject | `Demo - your parcel is waiting at the depot` |
| Sender name | `Kargola Delivery` |
| Sender address | `support@kargola-delivery.example.com` |
| Body | `Dear customer, we could not deliver your parcel. Confirm your address within 24 hours or the parcel is returned.` |
| Link | Label `Track your parcel`, target `http://kargola.example.org/track` |
| Correct verdict | Phishing |
| Indicators | *Urgent or threatening language*, *Generic greeting* |
| Difficulty | Easy |
| Explanation | `The message is not addressed to you by name and sets a deadline to make you act quickly.` |

### Block 6 – Security moment: 429 and 403 (7:00 – 8:30) – Ali Kaan Demiralp

| Time | Do | Say (key points) |
|---|---|---|
| 7:00 | Window B: *Log out*. Type username `demo.locked` and a **wrong** password; submit **six** times. | "Somebody guesses a password. Five times the answer is the same neutral message, for a wrong password and for an unknown user alike." |
| 7:25 | The sixth attempt: "Too many failed attempts. Try again in *n* seconds."; the button is disabled and counts down. | "The sixth attempt within 60 seconds gets **429 Too Many Requests** with a `Retry-After` header. The limit counts failed logins per client address and username, so other users are not affected." |
| 7:40 | Terminal tab 2: paste command **S1** (section 6). | "The same from the command line: five times 401, then 429." *Skip if late – the browser already showed it.* |
| 7:50 | Window A (`selin.demo` is logged in): point at the navigation. | "A learner has no administration entry. But hiding a button is not security." |
| 8:00 | Terminal tab 2: paste command **S2**. | "So I log in as a learner through the API and call an admin operation directly with that token. The answer is **403 Forbidden**, as problem details, without any internal detail." |
| 8:15 | Paste command **S3**. | "Without a token it is 401. The role is taken from the signed token on the server on every request, never from the browser. The same check exists for ownership: a learner cannot read or answer another learner's session." |

### Block 7 – Automated evidence (8:30 – 9:40) – Erol Yağız Gemalmaz

| Time | Do | Say (key points) |
|---|---|---|
| 8:30 | Terminal tab 1: paste command **T1** (section 6). A Chromium window opens and plays the journey. | "What you saw by hand is also an automated test. This is E2E-01: register, log in, ten scenarios, summary, history, in a real browser against the same stack." |
| 8:50 | While it runs. | "The test does not know the answers. It gives alternating verdicts and then compares three places: the ten feedback panels, the summary and the history. They only agree if the API judges, counts and stores correctly." |
| 9:10 | The terminal shows `1 passed`. | "In CI, 36 end-to-end tests pass in Chromium at laptop and phone size. The all-browser run, with the learner journey also in Firefox and Edge, has 38 tests, and all 38 pass." |
| 9:25 | – | "Below that are 1,679 unit, component and integration tests, all passing, with one `todo` for the registration limit that is not built. Line coverage is 98.82 % for the API and 98.31 % for the web application; the gate is 80 %. The accessibility scans report no serious or critical violation in 46 scans." *Skip if late.* |

### Block 8 – Closing (9:40 – 10:00) – Furkan Berkay Öztürk

| Time | Do | Say (key points) |
|---|---|---|
| 9:40 | Window A, the history screen. | "You saw the product start with one command, a learner train and see the result, an admin manage the content, and the server refuse what it must refuse. The slides that follow show how we built and checked it. Thank you." |

---

## 6 Commands for the demo

Keep them in `demo-paste.txt` and paste them; do not type them live. All of them run in Git Bash in the repository root.

**S1 – login rate limit (429).** Expected output: `401` five times, then `429`.

```bash
for i in 1 2 3 4 5 6; do curl -s -o /dev/null -w "%{http_code}\n" -H "Content-Type: application/json" \
  -d '{"username":"demo.locked","password":"wrong-password-000"}' http://localhost:8080/api/v1/auth/login; done
```

If block 6 already locked `demo.locked` in the browser, every line prints `429`. That is correct and can be said aloud: the account is still inside its 60-second window.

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
| Block 7: the browser does not open or the test fails | Playwright browser missing, or `npm ci` not run | Skip the run and show the HTML report of the rehearsal run, which the reporter of `e2e/playwright.config.ts` writes: `npx playwright show-report e2e/playwright-report` (to be tried in the rehearsal), or name the results of the [Integration and E2E Test Report](Integration-and-E2E-Test-Report.md), section 1. |
| The *Next scenario* button is not visible | Browser zoom above 100 %, or a display smaller than 1366×768 | Set the zoom to 100 % (Ctrl+0); if that is not enough, scroll inside the feedback panel or press Tab. |

### 7.2 Level 2 – recorded video

A screen recording of the whole demo, made in the rehearsal on the demo laptop from the release version, without sound; the speakers narrate live with the same script and the same timings. **Pending:** the video has not been recorded yet; the table gives the planned file names and places.

| Item | Value |
|---|---|
| File name | `PhishGuard-Trainer-Demo-v1.0.0.mp4` (1920×1080, about 10 minutes) |
| Copy 1 | Demo laptop: `C:\demo\phishguard\PhishGuard-Trainer-Demo-v1.0.0.mp4`, already open and paused in a media player before the demo starts |
| Copy 2 | USB stick of the Scrum Master, the same file name in the root folder |
| Copy 3 | Team cloud folder – link: **pending**. No video has been recorded on 26 December 2026, and the [final submission](00-Final-Submission.md) gives no video link. |
| Not in Git | The video is not committed to the repository because of its size. |

How to switch: the Scrum Master says "we continue with the recording of the same steps", brings the player to the front and jumps to the start time of the current block (the times of section 5 are the times in the video).

### 7.3 Level 3 – screenshots in the repository

If neither the stack nor the video can be shown (for example another computer must be used), open these files from the official repository. They were taken in the MVP acceptance walkthrough of Sprint 3 ([walkthrough](../sprint-3/MVP-Acceptance-Walkthrough.md)), so they show the product of `v0.3.0`. The folder `e2e/evidence/` of earlier versions of this script does not exist in the official repository.

| Block | File |
|---|---|
| 3 – scenario | `docs/sprint-3/evidence/AC-09.1-inbox-message-laptop.png` |
| 3 – feedback | `docs/sprint-3/evidence/AC-10.6-feedback-panel.png` |
| 3 – summary, history | `docs/sprint-3/evidence/AC-12.1-session-summary.png`, `docs/sprint-3/evidence/AC-13.3-history-trend.png` |
| 3 – phone width | `docs/sprint-3/evidence/AC-09.3-inbox-message-phone.png`, `docs/sprint-3/evidence/AC-09.3-feedback-phone.png` |
| 4 – statistics | **No screenshot in the repository** (the statistics screen, US-16, was merged after the walkthrough). Pending: take one in the rehearsal and keep it with the video. |
| 5 – form messages, preview, delete dialog | `docs/sprint-3/evidence/AC-15.2-form-validation.png`, `docs/sprint-3/evidence/AC-05.3-admin-form-preview.png`, `docs/sprint-3/evidence/AC-15.3-delete-confirmation.png` |
| 6 – 429 | `docs/sprint-3/evidence/AC-04.1-login-rate-limited.png` |
| 6 – forbidden | `docs/sprint-3/evidence/AC-15.4-learner-opens-admin-address.png` |
| Everything else | `docs/sprint-3/evidence/` (59 files of the acceptance walkthrough); SonarQube: `docs/final/evidence/sonar-overview.png` |

### 7.4 If a speaker is missing

| Missing | Block taken by |
|---|---|
| Furkan Berkay Öztürk | Blocks 1 and 8: Murat Yatağan; block 5: Duhan Kaan Şenol; timekeeper: Erol Yağız Gemalmaz |
| Ali Kaan Demiralp | Blocks 2 and 6: Erol Yağız Gemalmaz |
| Duhan Kaan Şenol | Block 3: Furkan Berkay Öztürk |
| Murat Yatağan | Block 4: Furkan Berkay Öztürk |
| Erol Yağız Gemalmaz | Block 7: Ali Kaan Demiralp |

Every member reads the whole script, not only their own block.

---

## 8 Things not to do, and questions the demo can raise

| Point | Why |
|---|---|
| Do not reload a page and do not type an address while logged in. | The login ends (token in memory only, limit L-02 of the as-built architecture). |
| Do not use `demo.learner` for the wrong-password attempts. | It would be locked for up to 60 seconds and command S2 would print 429 instead of 403. |
| Do not show `.env` on the projector. | It holds the admin password and the signing key. |
| Do not claim more than the reports say. | On 26 December 2026: no usability session was held, NFR-07 and NFR-08 are open and there is no SUS score; registration is not rate limited (FR-16); the release tag `v1.0.0` does not exist yet. CI on GitHub and the response time under load (NFR-03) are now evidenced and may be named. Check the state before the defence ([defence outline](Defense-Outline.md), section 5). |
| Two Prisma notices in the log of `migrate` look like warnings. | They are harmless ([Deployment Guide](Deployment-Guide.md), section 10). Block 2 filters the log with `grep`, so they are not shown. |
| The statistics count more users than were registered. | `Users` includes the admin and the internal account `seed-library` that owns the seed scenarios (limit L-10). |

---

## 9 Rehearsal checklist

To be done by the whole team on the demo laptop, at least once, after the release tag exists.

- [ ] Section 4.1 done on the demo laptop from the official repository; the stack is healthy.
- [ ] Sections 4.2 and 4.3 run; the output is as expected.
- [ ] Full run with the stopwatch; the real time of each block is written next to its planned time in section 5. If the total is over 10:00, drop the rows marked *Skip if late* first.
- [ ] Every member has spoken their block and one other member can take it over (section 7.4).
- [ ] The fallback video is recorded during a clean run and the three copies exist (section 7.2); the link replaces the word *pending* in section 7.2.
- [ ] A screenshot of the statistics screen is taken for level 3 (section 7.3).
- [ ] Level 1 was practised once: `docker compose restart api` during block 3, then log in again.
- [ ] Command T1 of block 7 passes on the demo laptop against the hand-started stack.
- [ ] `demo-paste.txt` is on the laptop and holds no line that must not be seen.
- [ ] After the rehearsal: `docker compose down -v`, so that the demo starts from section 4.2.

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
| Start from the official repository at the tag `v1.0.0` | Not possible yet: on 26 December 2026 the tag does not exist (`git ls-remote --tags origin` lists `v0.1.0`, `v0.2.0` and `v0.3.0`). Section 4.1 repeats the steps of the Deployment Guide, section 4. |
| Changes of 26 December 2026 | Checked against the files of the official repository, **not run**: the log command of sections 4.2 and 5 now reads the `migrate` service, because the seed runs there (`docker-compose.yml`, `api/prisma/seed.ts`); the start times are those of the Deployment Guide, section 4; the test numbers are those of the Integration and E2E Test Report, sections 1 and 5; the 403 body of S2 matches `FORBIDDEN_DETAIL` in `api/src/errors/http-error.ts`. The screenshots of section 7.3 exist in `docs/sprint-3/evidence/`. |

---

## Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-11-16 | Furkan Berkay Öztürk | First version for the Final sprint (task T-83). |
| 1.1 | 2026-11-18 | Furkan Berkay Öztürk | Defect E2E-D01 is fixed (2026-11-17): display advice in section 3, the spoken line at 9:10 (all 29 end-to-end tests pass) and the fallback row of section 7 updated. |
| 1.2 | 2026-12-26 | Furkan Berkay Öztürk | Brought to the state of the official repository on 26 December 2026: test numbers and coverage in block 7, start times and the one-shot `migrate` service in sections 4 and 5 (log command now reads `migrate` and `api`), links to `Integration-and-E2E-Test-Report.md` and the Deployment Guide instead of the removed reports, level 3 screenshots from `docs/sprint-3/evidence/`. Release tag `v1.0.0`, fallback video and rehearsal marked as pending. |
