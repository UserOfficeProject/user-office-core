#!/bin/sh
# Wipes the local dev database and rebuilds it from db_patches/ (plus db_seeds/;
# run with INCLUDE_SEEDS= to skip them). Postgres only runs db_patches/ on an
# empty data volume, hence deleting it.
set -e
cd "$(dirname "$0")/.."

docker compose rm --stop --force --volumes db
INCLUDE_SEEDS="${INCLUDE_SEEDS-1}" docker compose up --detach --wait db

# A failed patch still leaves a running (half-built) db, so check init finished.
logs="$(docker compose logs db)"
if ! printf '%s\n' "$logs" | grep -q "PostgreSQL init process complete"; then
  printf '%s\n' "$logs" | grep -E -A5 "ERROR:|FATAL:" >&2
  echo "Database init failed: see above." >&2
  exit 1
fi
echo "Database reset."
