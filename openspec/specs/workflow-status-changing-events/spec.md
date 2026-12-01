# workflow-status-changing-events Specification

## Purpose

A user officer chooses which events move a workflow-driven entity, such as a proposal or an experiment, from one status to the next. Each connection between two statuses in the workflow editor has its own set of status changing events. These are chosen from the "Next status events" tab of the connection's "Status events and actions" dialog.

## Requirements

### Requirement: Open the dialog from a connection

The workflow editor SHALL open the "Status events and actions" dialog when the user clicks a connection between two statuses. The dialog SHALL show the "Next status events" tab first.

#### Scenario: Clicking a connection

- **WHEN** the user clicks a connection in the workflow editor
- **THEN** the "Status events and actions" dialog opens
- **AND** the "Next status events" tab is shown

#### Scenario: Heading names the target status

- **WHEN** the dialog is open for a connection that leads to the status "FEASIBILITY_REVIEW"
- **THEN** the tab heading reads "Events that will trigger the change to FEASIBILITY_REVIEW status"

#### Scenario: Closing the dialog

- **WHEN** the user clicks the close icon or outside the dialog
- **THEN** the dialog closes without saving any changes

### Requirement: Events offered depend on the workflow type

The dialog SHALL list only the events that apply to the type of entity the workflow drives.

#### Scenario: Proposal workflow

- **WHEN** the dialog is open in a proposal workflow
- **THEN** it lists every event whose name starts with `PROPOSAL_` or `CALL_`
- **AND** no other events

#### Scenario: Experiment workflow

- **WHEN** the dialog is open in an experiment workflow
- **THEN** it lists every event whose name starts with `EXPERIMENT_`
- **AND** no other events

#### Scenario: Other workflow types

- **WHEN** the dialog is open in a workflow of any other type
- **THEN** it lists no events

### Requirement: Each event shows its name and description

Each event SHALL be shown as a checkbox labelled with the event name, with the event's description below it.

#### Scenario: Event with a description

- **WHEN** the dialog lists the event `PROPOSAL_SUBMITTED`
- **THEN** it shows a checkbox labelled `PROPOSAL_SUBMITTED`
- **AND** the event's description is shown below the label

### Requirement: Current selection is pre-checked

When the dialog opens, the events already set on the connection SHALL be checked and all other events SHALL be unchecked.

#### Scenario: Connection with existing events

- **WHEN** the dialog opens for a connection whose status changing events are `PROPOSAL_SUBMITTED`
- **THEN** the `PROPOSAL_SUBMITTED` checkbox is checked
- **AND** every other checkbox is unchecked

### Requirement: At least one event is required

The dialog SHALL NOT save a connection with no status changing events.

#### Scenario: Submitting with nothing checked

- **WHEN** the user unchecks every event and clicks "Set status changing events"
- **THEN** the message "You must select at least one event" is shown
- **AND** nothing is saved

### Requirement: Save the selected events

Clicking "Set status changing events" SHALL replace the connection's status changing events with the checked events. The dialog SHALL stay open after saving.

#### Scenario: Saving a new selection

- **WHEN** the user checks `PROPOSAL_SUBMITTED` and `CALL_ENDED` and clicks "Set status changing events"
- **THEN** the connection's status changing events become `PROPOSAL_SUBMITTED` and `CALL_ENDED`
- **AND** the dialog stays open

### Requirement: Delete the connection

Clicking "Delete connection" SHALL remove the connection from the workflow and close the dialog.

#### Scenario: Deleting a connection

- **WHEN** the user clicks "Delete connection"
- **THEN** the connection is removed from the workflow
- **AND** the dialog closes

### Requirement: Loading state

While the list of events is loading, or while a save or delete is in progress, the dialog SHALL disable the "Delete connection" and "Set status changing events" buttons.

#### Scenario: Events still loading

- **WHEN** the dialog opens and the list of events has not loaded yet
- **THEN** a loader is shown in place of the list
- **AND** both buttons are disabled
