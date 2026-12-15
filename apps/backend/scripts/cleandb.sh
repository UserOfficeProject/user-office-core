#!/bin/sh
# Wipes the local dev database and recreates it from db_patches/.
#
# Postgres runs every file in db_patches/ (mounted at /docker-entrypoint-initdb.d/)
# in filename order on first boot of an empty data volume: the init files
# (0000_CreateDbPatches.sql, 0000_init.sql) first, then every numbered patch,
# then 9999_run_seeds.sh, which loads db_seeds/ because INCLUDE_SEEDS is set
# (docker-compose.yml passes it through to the db container). Run with
# INCLUDE_SEEDS= (empty) to skip the seeds.

set -e

cd "$(dirname "$0")/.."

echo "Removing db container and its data volume..."
docker compose rm --stop --force --volumes db

echo "Starting a fresh db container..."
INCLUDE_SEEDS="${INCLUDE_SEEDS-1}" docker compose up -d db

echo "Waiting for init files, patches and seeds to finish..."
timeout=300
elapsed=0
while :; do
  logs=$(docker compose logs db 2>&1)

  if echo "$logs" | grep -q "PostgreSQL init process complete"; then
    break
  fi

  if echo "$logs" | grep -qE "ERROR:|FATAL:"; then
    echo "$logs" | grep -E -B2 -A5 "ERROR:|FATAL:" | head -40
    echo "Database init failed: see the error above." >&2
    exit 1
  fi

  if [ "$elapsed" -ge "$timeout" ]; then
    echo "Timed out after ${timeout}s waiting for database init." >&2
    exit 1
  fi

  sleep 2
  elapsed=$((elapsed + 2))
done

until docker compose exec -T db pg_isready -U duouser -d duo >/dev/null 2>&1; do
  sleep 1
done

echo "Database reset: init files, patches and seeds applied."
