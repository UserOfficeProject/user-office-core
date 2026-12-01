# Proposal

## Why

The "Next status events" tab lists every event for the workflow type as checkboxes. A proposal workflow offers dozens of `PROPOSAL_*` and `CALL_*` events, so a user officer has to scroll and scan the whole list to find the ones they need.

## What Changes

- Add a text filter input above the event list in the "Next status events" tab.
- Typing narrows the list to events whose name or description contains the text, ignoring case.
- Events that are checked stay checked while the filter hides them, and saving still includes them.
- When no event matches, the list shows a "No events match" message.
- The filter is empty each time the dialog opens.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `workflow-status-changing-events`: adds a requirement for filtering the listed events. Existing requirements are unchanged.

## Impact

- Frontend only: `apps/frontend/src/components/settings/workflow/SetStatusChangingEventsOnConnection.tsx`.
- No backend, GraphQL or database changes. The list of events offered per workflow type stays the same.
- E2E: a new test in `apps/e2e/cypress/e2e/settings.cy.ts`, next to the existing test for selecting status changing events.
