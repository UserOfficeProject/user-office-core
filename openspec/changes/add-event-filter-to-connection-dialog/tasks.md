# Tasks

## 1. Filter input in the event list

- [x] 1.1 In `apps/frontend/src/components/settings/workflow/SetStatusChangingEventsOnConnection.tsx`, add a text input with `data-cy="status-changing-events-filter"` above the event grid. Keep its value in local state that starts empty. Verify that it renders above the checkboxes in the "Next status events" tab.
- [x] 1.2 Derive the visible events from `events` with a case-insensitive substring match on `name` and `description`. Render the grid from that list, and keep Formik's `selectedStatusChangingEvents` as the source of truth for checked state. Verify that typing narrows the list and that a hidden checked event is still checked after the filter is cleared.
- [x] 1.3 When the filtered list is empty and events have finished loading, show "No events match" in place of the grid. Verify it shows for a filter of `zzzz`.
- [x] 1.4 Stop event descriptions from overflowing the list, so a list that fits shows no scrollbar, and reduce the list's maximum height by the filter's height so the whole dialog fits the window. Verify that the list's content height equals its visible height when the filter leaves one event.
- [x] 1.5 Run `npm run lint` in `apps/frontend` and verify that it passes.

## 2. E2E coverage

- [x] 2.1 In `apps/e2e/cypress/e2e/settings.cy.ts`, under "Proposal workflows tests", add a test next to "User Officer should be able to select events that are triggering change to proposal workflow status". It covers each scenario in the delta spec:
  - filtering by name, filtering by description, and clearing the filter
  - saving while a checked event is hidden
  - the "No events match" message
  - the filter being empty after the dialog is reopened
  - no scrollbar when the filter leaves a single event

  Verify that the test passes with `npx cypress run --spec cypress/e2e/settings.cy.ts` against the local stack.

## Workflow follow-up

- Run `openspec validate add-event-filter-to-connection-dialog --strict` before opening the PR.
- After merge, archive the change with `openspec archive add-event-filter-to-connection-dialog`, which merges the delta into `openspec/specs/workflow-status-changing-events/spec.md`.
