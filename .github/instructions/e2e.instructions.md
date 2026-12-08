---
description: 'Cypress end-to-end test standards'
applyTo: 'apps/e2e/**/*.ts'
---

# End-to-End Test Instructions

Instructions for writing Cypress end-to-end tests that drive the frontend against a real backend. Repository-wide rules and the AI usage policy are in [AGENTS.md](../../AGENTS.md).

## Writing tests
- Use one spec file per feature area, named after the area, for example `calls.cy.ts`
- Set up test data through the backend API first, then test the behaviour through the UI
- Reuse the existing custom Cypress commands for common setup, such as logging in or creating a call. Add a new command when the setup is likely to be reused
- Keep test files such as uploads in the fixtures folder
- Cover behaviour the user can see, not implementation details
- For a feature behind a flag, call `cy.getAndStoreFeaturesEnabled()` in `beforeEach` and `this.skip()` when the flag is off, as the existing specs do
- `@user-office-software-libs/shared-types` is an alias for the frontend's generated API client (`apps/frontend/src/generated/sdk.ts`). After a backend schema change, regenerate the frontend client and the e2e types update too

## Running tests
- The tests reset the database before they run, which deletes all data. Never run them against a database you want to keep
- The app must be running before you run the tests, as described in the [README](../../README.md#end-to-end-tests). If you cannot run them, say so
- The commands to run and lint the tests are in the End-to-end tests section of the [README](../../README.md#end-to-end-tests)
