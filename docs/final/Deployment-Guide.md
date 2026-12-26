# Deployment and Run Guide

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.0 |
| Date | 2026-12-26 |
| Owner | Ali Kaan Demiralp (`dalikaan`) – Lead Architect, DevOps |
| Team | SENG 321 – Team 16 |
| Related tasks | T-77 (this guide), T-41 (Dockerfiles), T-42 (Compose file), T-16 (seed), T-40 (first administrator), T-76 (security review) |
| Related stories | US-18 (one-command start); also US-06 (seed library), US-17 (first administrator) |
| Requirements | NFR-15, FR-24, FR-62, FR-68, FR-69, C-01 |

---

## 1 Summary

| Question | Answer |
|---|---|
| How is the product deployed? | **Local Docker deployment.** The whole system runs with Docker Compose on one machine and is opened at `http://localhost:8080`. There is no public installation and no hosted URL. |
| What do I need? | Git and Docker. Nothing else: no Node.js, no local database. |
| How do I start it? | Copy `.env.example` to `.env`, replace three values, run `docker compose up --build`. |
| How long does it take? | A few minutes the first time (downloads and build). On a fresh GitHub runner the complete first start took 56 seconds ([run](https://github.com/seng321-team16/phishguard-trainer/actions/runs/51986798427), job `e2e`). |
| Where is my data? | In one Docker volume, `phishguard_db-data`. Section 9 shows how to back it up. |

The start of section 4 is used on Windows 11 with Docker Desktop (Docker Engine 29.9.3, Compose v5.7.0) and is repeated by CI on Ubuntu for every pull request. Section 13 lists what was not tested for this version.

All commands are run in the repository root, the folder that contains `docker-compose.yml`.

---

## 2 What runs

```mermaid
flowchart LR
    B[Browser] -->|"http://localhost:8080"| W
    subgraph Compose["Docker Compose project: phishguard"]
        W["web<br/>nginx, port 8080<br/>static files + /api/ proxy"] -->|"/api/ → api:3000"| A["api<br/>Node.js 20, Express<br/>port 3000, not published"]
        A -->|"db:5432"| D[("db<br/>PostgreSQL 16<br/>not published")]
        M["migrate<br/>one-shot job: migrations, seed<br/>exits before api starts"] -->|"db:5432"| D
        D --- V[["volume<br/>phishguard_db-data"]]
    end
```

| Service | Image | Role | Starts when |
|---|---|---|---|
| `db` | `postgres:16-alpine` | Database. Its files are in the volume `db-data`. | First |
| `migrate` | Built from `api/Dockerfile` (target `migrate`) | One-shot job. Applies the migrations, loads the seed and exits. | `db` is healthy |
| `api` | Built from `api/Dockerfile` | REST API. At every start it runs the first-administrator bootstrap, then the server. | `db` is healthy and `migrate` has ended without an error |
| `web` | Built from `web/Dockerfile` | nginx. Serves the web client and forwards `/api/` to `api`. | `api` is healthy |

Points to know:

- **One published port.** Only `web` publishes a port (8080). The API and the database can be reached only from inside the Compose network. The browser uses one origin for pages and API.
- **Multi-stage images.** Each Dockerfile has a build stage (all dependencies, compile) and a runtime stage (only what is needed to run). The API image holds the compiled code and the dependencies of the server; the web image holds nginx and the static files. The Prisma CLI and the seed runner are only in the image of `migrate`, a second target of the same `api/Dockerfile`.
- **No root.** The API runs as the user `node`, nginx as the user `nginx`.
- **No secrets in images or in the Compose file.** They come from `.env` when the containers start. `.env` is ignored by Git.
- **Health checks decide the order.** `db`, `api` and `web` have a health check; Compose starts the next service only when the one before is healthy. `migrate` has none: it must end with exit code 0 before `api` starts.
- **Restart policy.** `db`, `api` and `web` use `restart: unless-stopped`: they come back after a crash and after a restart of Docker, until you stop them. `migrate` runs once per `docker compose up` and is not restarted; `docker compose ps -a` shows it as `Exited (0)`.

---

## 3 Prerequisites

| Need | Detail |
|---|---|
| Git | Any current version |
| Docker | Docker Desktop (Windows, macOS), or Docker Engine with the Compose plugin (Linux). The command is `docker compose` (with a space). Docker Engine 25 or newer is needed (any current Docker Desktop has it); check with `docker version`. |
| Free port | 8080 on the host (section 8 shows how to use another one) |
| Disk space | About 3 GB for the images, the build cache and the database |
| Network | Only for the first start (base images and npm packages). Later starts with `docker compose up -d --wait` (section 4) work offline; `--build` always needs the network. |

Node.js is needed only for development and tests, not to run the product (see the README, section *Development*).

---

## 4 Start with one command

```bash
git clone https://github.com/seng321-team16/phishguard-trainer.git
cd phishguard-trainer
cp .env.example .env
```

Open `.env` and replace these three values:

| Variable | Set it to |
|---|---|
| `JWT_SECRET` | A random value of at least 32 characters (required) |
| `ADMIN_BOOTSTRAP_PASSWORD` | Your password for the first administrator, 12 to 128 characters (required) |
| `POSTGRES_PASSWORD` | A password of your own (recommended). Put the same value into `DATABASE_URL`, between `phishguard:` and `@db`. |

Then start:

```bash
docker compose up --build
```

- **Random value:** `openssl rand -hex 32` (Linux, macOS, Git Bash). With Docker alone: `docker run --rm node:20-alpine node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- **Windows:** use PowerShell or Git Bash. In the classic Command Prompt, `cp` is `copy .env.example .env`.
- **Background start:** `docker compose up --build -d --wait` returns when `migrate` has ended and `db`, `api` and `web` are healthy.
- **Ready?** Open `http://localhost:8080`. The address `http://localhost:8080/api/v1/health` answers `{"status":"ok"}`.
- **Log in** with `ADMIN_BOOTSTRAP_USERNAME` and `ADMIN_BOOTSTRAP_PASSWORD`, or register a learner account on the start page.

Measured times (the requirement NFR-15 allows 180 s with the images already built):

| Start | Time | Source |
|---|---|---|
| First start on a fresh Ubuntu runner (download, build, start until healthy) | 56 s | CI job `e2e`, step *Start the stack*, [run](https://github.com/seng321-team16/phishguard-trainer/actions/runs/51986798427) |
| Start with the images already built | 20.4 s | [MVP acceptance walkthrough](../sprint-3/MVP-Acceptance-Walkthrough.md), AC-18.1 |

Daily use:

| Goal | Command |
|---|---|
| Stop, keep the data | `docker compose down` |
| Start again | `docker compose up -d --wait` |
| Start again after the code changed (`git pull`) | `docker compose up --build -d --wait` |
| See the state of the services | `docker compose ps` |

---

## 5 Environment variables

All configuration is in `.env`. Compose reads the three `POSTGRES_` values for the `db` service and passes the whole file to the `migrate` and `api` services. After a change to `.env`, run `docker compose up -d`: Compose creates the `migrate` and `api` containers again with the new values.

| Variable | Example value | Required | Used by | Meaning and rules |
|---|---|---|---|---|
| `POSTGRES_USER` | `phishguard` | Yes | `db` | Database user. Used only when the volume is created. |
| `POSTGRES_PASSWORD` | `change-me` | Yes | `db` | Password of that user. Used only when the volume is created (section 11, last row). |
| `POSTGRES_DB` | `phishguard` | Yes | `db` | Database name. Used only when the volume is created. |
| `DATABASE_URL` | `postgres://phishguard:change-me@db:5432/phishguard` | Yes | `api` | Connection of the API. User, password and database name must be the same as the three values above. The host `db` is the Compose service name. |
| `JWT_SECRET` | `change-me-to-a-long-random-value` | Yes | `api` | Key that signs the access tokens. At least 32 characters; a value that starts with `change-me` is refused. |
| `ADMIN_BOOTSTRAP_USERNAME` | `admin` | For the first admin | `api` | Username of the first administrator: 3 to 32 characters (letters, digits, `_`, `.`, `-`). |
| `ADMIN_BOOTSTRAP_PASSWORD` | `change-me-to-a-strong-password` | For the first admin | `api` | Password of the first administrator: 12 to 128 characters; a value that starts with `change-me` is refused. |
| `LOGIN_RATE_LIMIT_PER_MINUTE` | `5` | No (default 5) | `api` | Failed logins allowed per minute for one client address and username. A whole number, 1 or more. |
| `CORS_ORIGIN` | `http://localhost:8080` | No (default as shown) | `api` | The only browser origin that may call the API from another site: the address of the web application. |
| `TEST_DATABASE_URL` | `postgres://phishguard_test:…@localhost:5433/phishguard_test` | No | Tests only | Database of the integration tests. Not used by the running product. |

Two more values are set in the API image and normally stay as they are: `NODE_ENV=production` and `PORT=3000` (nginx expects the API on port 3000).

Rules for `JWT_SECRET`:

- The API refuses to start when the value is missing, shorter than 32 characters, or still starts with `change-me`. The example text is public; with it anybody could sign an administrator token. The tokens are signed with HS256, which needs a key of 256 bits.
- Never commit the value and never reuse it in another installation.
- A new value makes all issued tokens invalid: every user logs in again. An access token is valid for one hour.

---

## 6 First administrator

Registration creates learners only. The first administrator is created by the API at start-up from `ADMIN_BOOTSTRAP_USERNAME` and `ADMIN_BOOTSTRAP_PASSWORD`. The code contains no default password.

| Situation at start-up | Result |
|---|---|
| No admin account yet, both values set | One admin account is created. The log says `First admin account created` with the username, never the password. |
| An admin account exists (every later start) | Nothing is created or changed. The log says `First-admin bootstrap skipped: an admin account already exists`. The two values are not used any more and may be removed from `.env`. |
| One or both values missing | No admin account; the rest of the application starts. |
| No admin yet, and the password is the example value, a value breaks the rules, or the username belongs to a learner | The API refuses to start; the log line `API failed to start` names the variable. |

The password is stored only as an Argon2id hash. The account gets the placeholder email `<username>@phishguard.test`; the application never sends mail.

**Changing the values later does not change the account.** The application has no password-reset function. If the administrator password is lost, there are two ways:

1. Start again with an empty database (section 7). All accounts and results are lost.
2. Keep the data and let the API create a new administrator:

```bash
docker compose exec -T db psql -U phishguard -d phishguard -c "UPDATE users SET role = 'learner' WHERE role = 'admin'"
# in .env: set ADMIN_BOOTSTRAP_USERNAME to a NEW username and ADMIN_BOOTSTRAP_PASSWORD to a new password
docker compose up -d --wait
```

The old account stays as a learner, so the new username must be a different one. The log then shows `First admin account created` for the new name. Use the values of `POSTGRES_USER` and `POSTGRES_DB` after `-U` and `-d` if you changed them.

---

## 7 Seed data and reset

- **Seed.** At every `docker compose up`, the service `migrate` applies the pending database migrations and then loads the 30 starter scenarios, before the API starts. The seed adds only what is missing: the first start logs `[seed] Scenarios: 30 added, 0 already present`, every later start `0 added, 30 already present`. A scenario that an administrator changed or deleted is not brought back.
- **No manual step.** There is no separate seed or migration command to run.

Reset to the state of a first start (empty database, 30 scenarios, new first administrator):

```bash
docker compose down -v
docker compose up -d --wait
```

`-v` deletes the volume `phishguard_db-data` with all accounts, sessions and results. This cannot be undone; make a backup first if the data matters (section 9). The first administrator is created again from the two values in `.env`.

Remove everything from the machine, including the two built images:

```bash
docker compose down -v --rmi local
```

---

## 8 Ports

| Port | Where | Published to the host | Change it |
|---|---|---|---|
| 8080 | `web` (nginx) | Yes, as `8080:8080` | See below |
| 3000 | `api` | No | Not needed |
| 5432 | `db` | No | Not needed |
| 5433 | `db-test` (integration tests only, profile `test`) | Only on `127.0.0.1` | Not part of the product |

To use another host port, for example 9090:

1. In `docker-compose.yml`, service `web`, change `'8080:8080'` to `'9090:8080'`. The second number is the port inside the container and stays.
2. In `.env`, set `CORS_ORIGIN=http://localhost:9090`.
3. Run `docker compose up -d --wait` and open `http://localhost:9090`.

To look into the database, use the client inside the container instead of publishing port 5432:

```bash
docker compose exec db psql -U phishguard -d phishguard
```

---

## 9 Backup and restore

All data that must survive is in the volume `phishguard_db-data` (the PostgreSQL data folder). Keep a copy of `.env` as well: without `JWT_SECRET` and the database password a restored installation needs new values.

There are two ways. Method A is the recommended one.

| | Method A – database dump | Method B – copy of the volume |
|---|---|---|
| What it is | A logical copy made by `pg_dump` | An archive of the raw data folder |
| Stack while it runs | Running | Stopped |
| Restore into | Any PostgreSQL 16 database of this product | Only the same PostgreSQL major version, with the same `POSTGRES_PASSWORD` |

### 9.1 Method A – dump (stack running)

Backup:

```bash
docker compose exec -T db sh -c "pg_dump -U phishguard -d phishguard -Fc -f /tmp/phishguard.dump"
docker compose cp db:/tmp/phishguard.dump ./phishguard.dump
```

Restore (replaces the current content of the database):

```bash
docker compose stop api web
docker compose cp ./phishguard.dump db:/tmp/phishguard.dump
docker compose exec -T db sh -c "pg_restore -U phishguard -d phishguard --clean --if-exists /tmp/phishguard.dump"
docker compose start api web
```

On a new machine, do the first start of section 4 first, then the restore. The administrator of the backup replaces the one that the first start created.

The dump is written inside the container and copied out, so the commands work the same in PowerShell, Git Bash, and on Linux and macOS. Do not redirect the output with `>` in Windows PowerShell: it changes the encoding of the file.

### 9.2 Method B – archive of the volume (stack stopped)

Backup:

```bash
docker compose down
docker run --rm -v phishguard_db-data:/data:ro -v "${PWD}:/backup" postgres:16-alpine tar czf /backup/db-data.tgz -C /data .
```

Restore into an empty volume:

```bash
docker compose down -v
docker compose create db
docker run --rm -v phishguard_db-data:/data -v "${PWD}:/backup" postgres:16-alpine tar xzf /backup/db-data.tgz -C /data
docker compose up -d --wait
```

`docker compose create db` makes the empty volume without starting the database. Git Bash on Windows rewrites paths that start with `/`; put `MSYS_NO_PATHCONV=1` in front of the two `docker run` commands there, or use PowerShell.

---

## 10 Logs

All services write to the standard output of their container. Nothing is written to log files inside the containers.

| Goal | Command |
|---|---|
| All services, follow live | `docker compose logs -f` |
| One service | `docker compose logs api` (also `web`, `db`, `migrate`) |
| Last 50 lines, then follow | `docker compose logs --tail 50 -f api` |
| Since a point in time | `docker compose logs --since 10m api` |

| Service | What the log contains |
|---|---|
| `migrate` | The steps of the database preparation (`[migrate]`, `[seed]`) and the output of Prisma. |
| `api` | One JSON line per event (pino). `"level":30` is information, `50` an error, `60` a fatal error. Passwords and tokens are removed before a line is written. |
| `web` | The nginx access log (one line per request) and nginx warnings. |
| `db` | PostgreSQL messages. |

A healthy first start shows these lines in this order, the first four in the log of `migrate` and the last two in the log of `api`:

```text
[migrate] Applying database migrations
[migrate] Seeding the database
[seed] Scenarios: 30 added, 0 already present
[migrate] Database is ready
{"level":30, … "username":"admin","msg":"First admin account created"}
{"level":30, … "port":3000,"prefix":"/api/v1","msg":"API listening"}
```

Two Prisma notices appear in the log of `migrate` at every start (a deprecated configuration property and "Update available"). They are harmless.

Docker keeps the logs until the container is removed (`docker compose down`). Docker Desktop and the default Linux configuration do not limit their size; for an installation that runs for weeks, set a log limit in the Docker daemon configuration (`log-opts`, `max-size`).

---

## 11 Troubleshooting

First look: `docker compose ps -a` shows which service is not healthy, or that `migrate` ended with an error; `docker compose logs api` (or `migrate`) shows why.

| What you see | Cause | Fix |
|---|---|---|
| `required variable POSTGRES_USER is missing a value` (also `POSTGRES_PASSWORD`, `POSTGRES_DB`); nothing starts | There is no `.env` file in the repository root. | `cp .env.example .env`, then replace the three values of section 4. |
| `container phishguard-api-1 is unhealthy`; `api` restarts again and again; `web` never starts | The API refused its configuration. | `docker compose logs api` shows the line `API failed to start` with the variable, for example `JWT_SECRET: still has the example value from .env.example`. Correct `.env` and run the start command again. |
| `API failed to start` names `ADMIN_BOOTSTRAP_PASSWORD` or `ADMIN_BOOTSTRAP_USERNAME` | The first-administrator values break the rules of section 6. | Correct the value and start again. |
| `Bind for 0.0.0.0:8080 failed: port is already allocated` | Another program uses port 8080. | Stop it, or use another port (section 8). |
| `service "migrate" didn't complete successfully`; `docker compose logs migrate` shows `P1000: Authentication failed against database server`; `api` and `web` do not start | `POSTGRES_PASSWORD` or `DATABASE_URL` was changed after the volume was created. The database keeps the password of its first start. | Put the old password back, or delete the volume with `docker compose down -v` (deletes the data). |
| The page loads but login answers `429 Too Many Requests` | Five failed logins for this username in one minute. | Wait one minute (the answer carries `Retry-After`). The counters are kept in memory and are empty after a restart of `api`. |
| The page shows an error, `/api/` answers `502 Bad Gateway` | The API is restarting or stopped. | `docker compose ps`, then `docker compose logs api`. |
| `docker compose` is not found, or the daemon cannot be reached | Docker is not installed or not running; very old installations have only `docker-compose`. | Start Docker Desktop; install the Compose plugin. |
| `can't set healthcheck.start_interval as feature require Docker Engine v25 or later`, after both images were built; `api` and `web` are not created | The Docker installation is older than Docker Engine 25. The health check of `api` in `docker-compose.yml` uses `start_interval`, which older engines do not know. | Update Docker to Engine 25 or newer (`docker version` shows the *Server* version), then run the start command again; the built images come from the cache. |
| The build fails while it downloads packages | No network, or a proxy blocks the npm registry or Docker Hub. | Check the connection and run the start command again; finished steps come from the build cache. |
| A code change is not visible after `git pull` | The old images are still used. | `docker compose up --build -d --wait`. |
| The `migrate` container ends at once with a shell error in `migrate.sh` (Windows) | The script was checked out with Windows line endings. `.gitattributes` prevents this in a normal clone. | Clone again, or run `git checkout -- api/scripts/migrate.sh` after `git config core.autocrlf false`; then start again with `--build`. |

The refusal of an unusable `JWT_SECRET` (row 2) was provoked for the [security review](Security-Review.md), section 7; row 3 follows from the start-up checks of [ADR-0006](../adr/0006-fail-closed-startup-configuration.md); the 429 answer is covered by the end-to-end tests. The other rows come from the configuration.

---

## 12 Using the product outside `localhost`

This project is delivered as a **local Docker deployment**. It was not installed on a public host, and there is no public URL. The stack speaks plain HTTP and is meant for `http://localhost:8080` (course demo, local training).

An installation that other machines can reach **must** follow these rules:

| Rule | How |
|---|---|
| HTTPS only | Put a reverse proxy that terminates TLS in front of the `web` container and redirect HTTP to HTTPS. Passwords and access tokens are sent in every login and request. The responses already carry `Strict-Transport-Security`, which browsers obey once the site is served over HTTPS. |
| Do not publish port 8080 to the network | Change the port line of `web` to `'127.0.0.1:8080:8080'`, so that only the TLS proxy on the same host reaches it. |
| Own secrets | A new `JWT_SECRET`, a strong `ADMIN_BOOTSTRAP_PASSWORD` and your own `POSTGRES_PASSWORD` (section 5). |
| Web origin | Set `CORS_ORIGIN` to the public address, for example `https://phishguard.example.org`. |
| Client address | See below. |
| Backups | Plan the dump of section 9.1 at regular times and keep it on another machine. |
| One API container | Do not start a second `api` container: the login counters are kept in the memory of one process. |

**Client address behind a TLS proxy.** The API trusts exactly one proxy, the nginx of the `web` container, and takes the client address from it. Behind a second proxy, nginx sees the address of that proxy for every user. The login limit then still works per username, but the address part of its key is the same for everybody. To pass the real address on:

1. The TLS proxy must send the header `X-Forwarded-For` with the client address.
2. In `deploy/nginx.conf`, inside the `server` block, add the address of the TLS proxy and rebuild the web image:

```nginx
set_real_ip_from 203.0.113.10;      # address of the TLS proxy (example value)
real_ip_header X-Forwarded-For;
```

Never use an address range wider than the proxy itself: every address listed there may set the client address freely.

---

## 13 Limits of this guide

1. **Local deployment only.** The optional public deployment of the task was not done (it needs a decision and an account of the team). Section 12 is a rule list; the TLS proxy, the `127.0.0.1` binding and the `set_real_ip_from` lines were not run.
2. **Tested platforms.** The start was run on Windows 11 with Docker Desktop and on Ubuntu in CI. macOS was not tested.
3. **Backup and restore (section 9), another host port (section 8) and the replacement of a lost administrator (section 6) were not run for this version.** Try a restore on a copy before you rely on it.
4. **Not every row of section 11 was provoked** (see the note below that table).

---

## 14 For the defense: the Docker configuration end to end

- `docker compose up --build` reads `docker-compose.yml` and `.env`, builds three images (`migrate`, `api`, `web`) and starts four containers in a fixed order: `db`, then `migrate`, then `api`, then `web`. Health checks, and the exit code of `migrate`, decide when the next one may start.
- `api/Dockerfile` and `web/Dockerfile` are multi-stage: the build stage compiles, the runtime stage contains only the result. Both run as a non-root user.
- The one-shot container `migrate` runs `api/scripts/migrate.sh`: migrations, then seed, then it exits. Only after exit code 0 does Compose start the API container, which runs the server alone. The Prisma CLI and the seed runner are therefore not in the API image. The server checks `JWT_SECRET` and creates the first administrator before it opens its port. A wrong configuration stops the start instead of running unsafe.
- nginx is the only published service. It serves the built web client, forwards `/api/` to the API, and sets the security headers once for every answer.
- The data lives in one named volume. `docker compose down` keeps it, `docker compose down -v` deletes it, section 9 backs it up.
- Secrets exist only in `.env` on the machine; they are neither in the repository nor in the images.
- The CI job `docker` builds the API image and the web image on every pull request, and the job `e2e` starts the complete stack from nothing and tests it.
