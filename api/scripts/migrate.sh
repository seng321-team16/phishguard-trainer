#!/bin/sh
# One-shot preparation of the database (Compose service "migrate", image target "migrate"):
#
#   1. prisma migrate deploy   - apply pending database migrations
#   2. prisma db seed          - load the seed data (the seed must be idempotent)
#
# It runs to completion before the API container starts. A failing migration or seed ends
# with a non-zero exit code, so the API is never started on a wrong database.
# Both steps are skipped while the repository has no Prisma schema or no seed command.
set -eu

# Always run from the api/ directory, wherever the script is called from.
cd "$(dirname "$0")/.."

SCHEMA="prisma/schema.prisma"

log() {
  echo "[migrate] $*"
}

# True when package.json declares a seed command ("prisma": { "seed": "..." }).
has_seed_command() {
  node --input-type=commonjs -e '
    const pkg = JSON.parse(require("node:fs").readFileSync("package.json", "utf8"));
    process.exit(pkg.prisma && pkg.prisma.seed ? 0 : 1);
  '
}

if [ ! -f "$SCHEMA" ]; then
  log "No Prisma schema yet - skipping migrations and seed"
  exit 0
fi

if [ -z "${DATABASE_URL:-}" ]; then
  log "DATABASE_URL is not set - cannot apply migrations" >&2
  exit 1
fi
if ! npx --no-install prisma --version >/dev/null 2>&1; then
  log "Prisma schema found but the prisma CLI is not installed in this image" >&2
  exit 1
fi

log "Applying database migrations"
npx --no-install prisma migrate deploy --schema "$SCHEMA"

if has_seed_command; then
  log "Seeding the database"
  npx --no-install prisma db seed
else
  log "No seed command in package.json - skipping seed"
fi

log "Database is ready"
