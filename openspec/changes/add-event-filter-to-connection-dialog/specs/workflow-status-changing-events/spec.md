# Spec Delta

## ADDED Requirements

### Requirement: Filter the listed events

The "Next status events" tab SHALL show a text filter input above the event list. When the filter has text, the list SHALL show only events whose name or description contains that text, ignoring case. When the filter is empty, the list SHALL show every event.

#### Scenario: Filter matches the event name

- **WHEN** the user types `submitted` into the filter in a proposal workflow
- **THEN** the list shows `PROPOSAL_SUBMITTED`
- **AND** the list does not show events whose name and description both lack "submitted"

#### Scenario: Filter matches the event description

- **WHEN** the user types text that appears only in an event's description
- **THEN** that event is shown in the list

#### Scenario: Clearing the filter

- **WHEN** the user clears the filter text
- **THEN** the list shows every event again

### Requirement: Filtering keeps the selection

Filtering SHALL change only which events are visible. A checked event that the filter hides SHALL stay checked, and saving SHALL include it.

#### Scenario: Saving while a checked event is hidden

- **WHEN** the user checks `PROPOSAL_SUBMITTED`, types `call` into the filter, checks `CALL_ENDED` and clicks "Set status changing events"
- **THEN** the connection's status changing events become `PROPOSAL_SUBMITTED` and `CALL_ENDED`

#### Scenario: Hidden checked event reappears checked

- **WHEN** the user checks `PROPOSAL_SUBMITTED`, filters it out and then clears the filter
- **THEN** `PROPOSAL_SUBMITTED` is shown and still checked

### Requirement: No matching events

When no event matches the filter text, the list SHALL show the message "No events match".

#### Scenario: Filter with no match

- **WHEN** the user types `zzzz` into the filter
- **THEN** no event checkboxes are shown
- **AND** the message "No events match" is shown

### Requirement: Filter starts empty

The filter SHALL be empty each time the dialog opens.

#### Scenario: Reopening the dialog

- **WHEN** the user types into the filter, closes the dialog and opens it again
- **THEN** the filter is empty
- **AND** every event is shown

### Requirement: Event list scrolls only when needed

The event list SHALL show a scrollbar only when the listed events do not fit in the space available to the list.

#### Scenario: Filtered list fits

- **WHEN** the filter narrows the list to a single event
- **THEN** the event list shows no scrollbar

#### Scenario: Full list does not fit

- **WHEN** the filter is empty and the events are taller than the space available to the list
- **THEN** the event list shows a scrollbar
- **AND** scrolling the list to the end shows the last event in full
- **AND** the "Delete connection" and "Set status changing events" buttons stay visible inside the dialog
