# load tests

This directory contains [k6](https://grafana.com/docs/k6/latest/) load tests to measure if there is any regression on performance.

The tests use the STFC configuration, which we run against the [mock-uows](https://github.com/UserOfficeProject/mock-uows) as the user service.

## Local setup

- Install [Docker](https://docs.docker.com/get-started/get-docker/). k6 runs from its [Docker image](https://hub.docker.com/r/grafana/k6), using the same version as CI, so you don't need to install it.
- Run `npm install` in the root directory of the repository. It installs the backend, frontend and e2e dependencies.
- Create `apps/backend/.env` if it doesn't exist: `cp apps/backend/example.development.env apps/backend/.env`. The backend reads the rest of its settings from it.
- Create `apps/frontend/.env` if it doesn't exist: `cp apps/frontend/example.development.env apps/frontend/.env`. It's only needed to generate the SDK.
- Stop your dev stack (`docker compose down` in `apps/backend`). It shares the database container and ports with the STFC stack, and the database is recreated from the seed data.

Then:

```bash
# terminal 1, from the root directory of the repository
# start only the database and mock UOWS (the tests don't need the other services), and wait until both are ready
cd apps/backend
USER_OFFICE_FACTORY_TAG=develop docker compose -f docker-compose-stfc.e2e.yml up -d db mockServer mockserver-client
until USER_OFFICE_FACTORY_TAG=develop docker compose -f docker-compose-stfc.e2e.yml exec -T db pg_isready -h 127.0.0.1 -U duouser -d duo; do sleep 2; done
until curl -sf http://localhost:1080/mock-server/status; do sleep 2; done

# terminal 2, from the root directory of the repository
# build and start the backend against the mock (other settings: see the env block in .github/workflows/test-load.yml)
cd apps/backend
npm run build
DEPENDENCY_CONFIG=stfc EXTERNAL_UOWS_API_URL=http://localhost:1080/users-service node ./build/index.js

# terminal 1, once the backend is running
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
- **Backend logs RabbitMQ connection errors:** RabbitMQ isn't started because the tests don't need it, so you can ignore them.
- **SDK generation logs `connect ECONNREFUSED 127.0.0.1:4000`:** the backend isn't running. Start it first.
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
