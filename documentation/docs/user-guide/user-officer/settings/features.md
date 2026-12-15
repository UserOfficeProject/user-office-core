# Features

---

## What are features?

- **`EMAIL SEARCH:`** Search by Email functionality

- **`STFC IDLE TIMER:`** STFC idle warning popup

- **`USER SEARCH FILTER:`** Flag for users list filter functionality

- **`USER MANAGEMENT:`** User management functionality

- **`FAP REVIEW:`** FAP (facility access panels) functionality

- **`SHIPPING:`** Shipping feature

- **`SCHEDULER:`** Scheduler feature

- **`RISK ASSESSMENT:`** Risk assessment functionality

- **`INSTRUMENT MANAGEMENT:`** Instrument management functionality

- **`TECHNICAL REVIEW:`** Technical review functionality

- **`VISIT MANAGEMENT:`** Visit management functionality

- **`EXPERIMENT SAFETY:`** Experiment safety functionality

- **`OAUTH:`** Is OAuth enabled

- **`EMAIL INVITE:`** Email invitation functionality

- **`DATA ACCESS USERS:`** This allows PIs to add users to an accepted proposal so that they can view the associated data. When the feature is enabled, the PI has an additional icon next to their list of proposals titled "View data access users". When pressed it will give them the ability to add data access users. This list will be displayed when reviewing the proposal. When any data access user logs in, they will be able to view the proposals they are added to on their dashboard.

!!! note "Mandatory training"
    Mandatory training is not a feature toggle. It is turned on by setting `TRAINING_TYPE_FOR_VISIT` in the settings table. When it has a value, the PI sees whether each visitor has passed their training when adding them to a visit, using the rows in `user_trainings` whose `training_type` matches it. Leave it empty to turn the check off. It is up to each facility to implement updating `user_trainings`.

---

## What are the icons for the different features?

Icon functions

- Proposals - :material-folder-outline:
- Experiments - :material-calendar:
- Calls - :material-calendar-blank:
- People - :fontawesome-solid-user-group:
- Instruments - :material-microscope:
- Techniques -
- FAPs - :material-google-circles-communities:
- Pages - :material-cog-box:
- Institutions - :material-bank:
- Templates - :material-text-box-multiple:
- PDF - :material-file-pdf-box:
- Proposal templates - :material-note-text:
- Sample declaration - :material-inbox:
- Sub template - :material-collapse-all-outline:
- Shipment declaration - :material-truck:
- Visit registration - :material-airplane-takeoff:
- ESI -
- Proposal ESI - :material-note-text:
- Sample ESI - :material-inbox:
- Feedback - :material-message-alert:
- Questions - :material-comment-question:
- Experiment safety -
- Settings - :material-cog:
- Units - :material-sigma:
- Proposal statuses - :material-folder-cog-outline:
- Proposal workflows - :material-sitemap:
- API access tokens - :material-key:
- Features -
- App settings -

- check :material-check-all:

Profile

- Profile -
- Roles - :material-account-supervisor-circle:

Tools

- Search - :material-magnify:
- Delete - :material-delete:
- Edit - :material-pencil:
- Clone - :material-file-multiple:
- Import -
- Export - :material-share-variant:
- Select - :fontawesome-regular-square:
- Show columns - :material-view-column:
- Mark as active -
- Rename - :material-rename-box:

---
