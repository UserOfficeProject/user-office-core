# load tests

This directory contains [k6](https://grafana.com/docs/k6/latest/) load tests to measure if there is any regression on performance.

The tests use the STFC configuration, which we run against the [mock-uows](https://github.com/UserOfficeProject/mock-uows) as the user service.

## Local setup

- Install [Docker](https://docs.docker.com/get-started/get-docker/). k6 runs from its [Docker image](https://hub.docker.com/r/grafana/k6), using the same version as CI, so you don't need to install it.
- Run `npm install` in the root directory of the repository. It installs the backend, frontend and e2e dependencies.
- Create `apps/backend/.env` if it doesn't exist: `cp apps/backend/example.development.env apps/backend/.env`. The backend reads the rest of its settings from it.
- Create `apps/frontend/.env` if it doesn't exist: `cp apps/frontend/example.development.env apps/frontend/.env`. It's only needed to generate the SDK.
- Stop any other User Office stack and backend: your dev stack (`docker compose down` in `apps/backend`) and any docker-orchestration (`fba-compose`) containers. They use the same ports (4000, 5432, 5672, 1080). The dev stack also shares the database container with the STFC stack, and the database is recreated from the seed data. To see what's running, use `docker ps`.

Then:

```bash
# terminal 1, from the root directory of the repository
# start the database, RabbitMQ and mock UOWS (the tests don't need the factory or ClamAV), and wait until ready
cd apps/backend
docker compose -f docker-compose-stfc.e2e.yml up -d db rabbitmq mockServer mockserver-client
until docker compose -f docker-compose-stfc.e2e.yml exec -T db pg_isready -h 127.0.0.1 -U duouser -d duo </dev/null; do sleep 2; done
until curl -sf http://localhost:1080/mock-server/status; do sleep 2; done

# terminal 2, from the root directory of the repository
# build and start the backend against the mock (other settings: see the env block in .github/workflows/test-load.yml)
cd apps/backend
npm run build
DEPENDENCY_CONFIG=stfc EXTERNAL_UOWS_API_URL=http://localhost:1080/users-service \
  RABBITMQ_HOSTNAME=localhost RABBITMQ_USERNAME=guest RABBITMQ_PASSWORD=guest RABBITMQ_VIRTUAL_HOST=/ \
  node ./build/index.js

# terminal 1: wait until the backend is ready
until curl -sf http://localhost:4000/readiness; do sleep 2; done

# generate the frontend SDK (skip if apps/frontend/src/generated/sdk.ts is up to date)
cd ../..
npm run generate:shared:types

# run a test with the k6 version CI uses (K6_VERSION in the workflow)
TEST="${TEST:-$(sed -n 's/^ *K6_TEST: *//p' .github/workflows/test-load.yml)}"
docker run --rm -i --network host -v "$PWD":/repo -w /repo \
  grafana/k6:"$(sed -n 's/^ *K6_VERSION: *//p' .github/workflows/test-load.yml)" \
  run "$TEST"
```

`TEST` defaults to `K6_TEST` in the workflow. To run another test, set it first, e.g. `TEST=apps/e2e/k6/<test-name>.ts`.

To pass settings to the test, add `-e NAME=value` before the image name, e.g. `-e MAX_USERS=10`.

If something fails:

- **Mock status check never succeeds:** see [Troubleshooting running STFC environment tests](https://user-office-project.atlassian.net/wiki/spaces/UOP/pages/19136712/STFC+development+workflow#Troubleshooting-running-STFC-environment-tests).
- **Backend logs `connect ECONNREFUSED 127.0.0.1:5432`:** the database isn't running. Check it with `docker compose -f docker-compose-stfc.e2e.yml ps -a` in `apps/backend`.
- **Backend logs `RabbitMQMessageBroker: Setup failed`:** check that the `rabbitmq` container is running (`docker ps`) and that no other RabbitMQ, e.g. from `fba-compose`, is using port 5672. If it isn't running, start it in `apps/backend` with `docker compose -f docker-compose-stfc.e2e.yml up -d rabbitmq`, then restart the backend. The backend command sets the STFC RabbitMQ settings (`localhost`, `guest`/`guest`, vhost `/`) so the ones in your dev `.env` aren't used. If it still fails, `docker compose -f docker-compose-stfc.e2e.yml logs rabbitmq --tail 30` in `apps/backend` shows why RabbitMQ refused the connection.
- **SDK generation or k6 logs `connect ECONNREFUSED 127.0.0.1:4000`:** the backend isn't running. Check terminal 2 and start it again. Press Ctrl+C to stop k6.
- **k6 can't connect to `127.0.0.1:4000` or `127.0.0.1:1080` but the backend is running:** on Docker Desktop, `--network host` must be turned on in Settings → Resources → Network → **Enable host networking** (Docker Desktop 4.34+). See [host networking](https://docs.docker.com/engine/network/drivers/host/). Docker Engine on Linux needs no setup.

## Adding a test

1. Create the test in `apps/e2e/k6/` as `<test-name>.ts`.
2. Add a `k6 run` line for it to the `Run load test` step in the workflow so CI runs it. CI uses the installed k6, not Docker:

   ```yaml
   k6 run apps/e2e/k6/<test-name>.ts
   ```

## Github workflow

The [Test load](../../../.github/workflows/test-load.yml) workflow runs the tests when a PR is merged into `master`, when the `test:load` label is added to a PR, or manually.

## Updating k6

k6 is updated by a bump of `K6_VERSION` in the workflow and `@types/k6` in `apps/e2e/package.json` together, keeping the same major.minor version (e.g. k6 `2.4.0` with `@types/k6` `2.4.x`). Add the `test:load` label to that PR to check the new version. See [k6 releases](https://github.com/grafana/k6/releases) for changes.
