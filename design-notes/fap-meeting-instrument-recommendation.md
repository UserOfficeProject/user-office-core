# FAP meeting instrument recommendation → management-decision assignment

> **Implement from `design-notes/fap-meeting-instrument-change-SPEC.md`** — that file is the build plan (tasks, file paths, acceptance checks, tests). This file is the rationale and decision log; the SPEC wins where they differ.

Status: **design notes / work in progress — not a spec, not published docs**
Branch: `change-instrument-on-final-ranking` (based on `switch-to-final-score-ranking` + `update-fapproposal-and-meeting-table`)
Started: 2026-12-18
Related: issue #1046 (`recommendedInstrumentId … Needs updating when #1046 is done`), PR #2037 (review preservation on instrument change)

---

## 0. TL;DR — the shape we landed on

1. The FAP meeting picks an instrument for a proposal and stores it on **`fap_meeting_decisions.recommended_instrument_id`** (already exists, becomes nullable = *no change*). `fap_proposals.instrument_id` is **never** modified by the meeting, so reviews, grades and the original request survive (PR #2037 rules stay intact).
2. `effective_instrument_id = COALESCE(fm.recommended_instrument_id, fp.instrument_id)` in **one** SQL expression in `getFapProposalsByInstrument`; the meeting page, per-instrument totals, availability-zone checks and accordion counts all derive from it. A moved proposal appears under the new instrument, its requested time moves with it, the old instrument's total drops and the new one's rises.
3. `fap_meeting_instrument_submitted` is interpreted against the effective instrument; **a submitted instrument cannot be moved** (un-submit first). This also freezes/unfreezes ranking, because "frozen" in this fork is derived from submitted + every proposal having a `rank_order` (`FapInstrumentProposalsTable.tsx:379-390`) — note the frontend already matches decisions with `recommendedInstrumentId === fapInstrument.id` (`:373-376`), so it is halfway to this model.
4. Rights: reuse `saveFapMeetingDecision`'s chair/secretary/user-officer checks (D11, decided); there is no client-side role gating in the meeting components, so make the backend rejections translatable and clear.
5. History: publish an application event carrying `proposalPk`; `eventHandlers/logging.ts:481` already persists every event into `event_logs`.
6. Time when the target has no technical review: **0**.
7. Scheduler: unchanged. It only reacts to post-meeting status messages (`managementTimeAllocation`); a non-numeric allocation throws in its validator, **0 is silently skipped** so the officer must enter real hours.

Patch needed: one — `recommended_instrument_id` / `recommended_time_allocation` nullable. No new tables, no new columns on `fap_proposals`.

---

## 1. Goal

Let a FAP meeting **recommend** a different instrument for a proposal during final ranking, and let the **management decision** (user officer) perform the actual instrument assignment. Must stay compatible with [user-office-scheduler](https://github.com/UserOfficeProject/user-office-scheduler).

---

## 2. Verified current state (core)

| thing | where | today |
|---|---|---|
| decision table | `fap_meeting_decisions` (patches `0155`, `0215_UpdateFapProposalFapMeetingTables.sql`, `0217_addMeetingScore.sql`) | PK `fap_proposal_id`; has `recommended_instrument_id` (NOT NULL), `recommended_time_allocation`, `meeting_score`, `rank_order`, `recommendation`, `submitted`, `submitted_by`, `fap_id` |
| assignment table | `fap_proposals` | PK `fap_proposal_id`; `(proposal_pk, fap_id, instrument_id, call_id, fap_time_allocation, fap_meeting_instrument_submitted)`; **no unique constraint** on the tuple |
| recommendation blocked | `apps/backend/src/mutations/FapMutations.ts:583` | rejects `recommendedInstrumentId !== fapProposal.instrumentId` |
| frontend hard-codes it | `apps/frontend/src/components/fap/MeetingComponents/FapInstrumentProposalsTable.tsx:480` | `recommendedInstrumentId: fapInstrument.id, //Needs updating when #1046 is done` |
| meeting rows grouped by | `FapDataSource.getFapProposalsByInstrument` (`:576`) | `.where('fp.instrument_id', instrumentId)` — the **assignment** instrument, not the recommendation |
| known-broken query | `FapDataSource.getFapProposals` (`:322-325`) | own comment: "fundamentally flawed, groups fap_proposals by proposal_pk … `instrument_id` and `fap_meeting_instrument_submitted` are not useful" |
| time in the meeting table | `FapInstrumentProposalsTable.tsx:424-458` | `fapTimeAllocation` ?? technical review `timeAllocation` for `fapInstrument.id`, compared against `call_has_instruments.availability_time` to set `isInAvailabilityZone` |
| same logic in exports | `apps/backend/src/factory/xlsx/fap.ts` `sortByRankOrAverageScore` | duplicates the availability-zone maths server side |
| management time | `instrument_has_proposals.management_time_allocation`, written by `InstrumentDataSource.updateManagementTimeAllocations` (`:453-463`) via `administrationProposal` | officer-side time, and this is what the scheduler receives |
| officer decision UI | `apps/frontend/src/components/proposal/ProposalAdmin.tsx`, `ProposalTableOfficer.tsx:713` | already posts `managementTimeAllocations`; cannot change the instrument |

---

## 3. Verified scheduler contract (user-office-scheduler@master)

* Own DB: `proposal_booking`, `scheduled_events`, `equipments`, `equipment_instruments`, `lost_time`.
* Consumes core events (`apps/backend/src/eventHandlers/messageBroker.ts`) **only** for
  `PROPOSAL_STATUS_CHANGED_BY_WORKFLOW`, `PROPOSAL_STATUS_CHANGED_BY_USER`, `PROPOSAL_STATUS_ACTION_EXECUTED`,
  `PROPOSAL_DELETED`, `INSTRUMENT_DELETED`. Everything else hits a `default:` no-op.
* Upsert is additionally gated on `message.newStatus` ∈ `UPSERT_PROPOSAL_BOOKING_TRIGGER_STATUSES` (env).
* Payload = core `ProposalMessageData` (`apps/backend/src/eventHandlers/messageBroker.ts:69-82`) with
  `instruments: [{ id, shortCode, allocatedTime }]`, **`allocatedTime` = `instrument.managementTimeAllocation`** (`:188-197`).
* `validateProposalMessage` (`apps/backend/src/utils/helperFunctions.ts`) **throws** when `instruments` is falsy, an instrument lacks `id`/`shortCode`, or `allocatedTime` is not a number.
* `ProposalBookingDataSource.upsert` (`:22-45`): one row per instrument, unique key `(proposal_pk, call_id, instrument_id)`, **skips instruments with falsy `allocatedTime`**, never deletes. `delete()` is by `proposal_pk` (removes *all* bookings of the proposal).
* Booked slots (`scheduled_events`) and equipment are instrument-specific → an instrument change invalidates them.

**Consequences**

* Booking snapshot happens **only at a status-change message**; an instrument/time edit with no following status change never reaches the scheduler.
* Changing (not adding) an instrument creates a **second** booking row and leaves the old row + its booked slots dangling.
* A proposal reaching a triggering status with no instruments → `instruments: undefined` in the payload → scheduler consumer throws.
* `allocatedTime: 0` / null → no booking row at all, silently.
* Old scheduler + new core event type = safe (`default:` no-op), so additive events are backward compatible.

---

## 4. Decision log

### D0 — the actual requirement (restated 2026-12-18) — **DRIVES EVERYTHING**

> During the FAP meeting a proposal can be assigned to a **different instrument**, and that changes that instrument's availability numbers.

This supersedes the "advisory recommendation" framing of D1 and the outcome/virtual-row machinery of D8–D12.

**What it means in the model**

* Availability itself is capacity, not a balance: `call_has_instruments.availability_time` is *not* decremented. What changes is the **allocated total per instrument**, because the proposal's time moves from one queue to another. Source instrument's allocated drops, target's rises, `isInAvailabilityZone` recomputes on both tabs.
* Meeting rows come from `fap_proposals` grouped by `instrument_id` (`getFapProposalsByInstrument`), so a moved proposal only shows up in the target instrument's queue once the query groups by the decision's instrument — see **D16**. Do **not** mutate `fap_proposals.instrument_id` (D13/D15 were superseded).
* Update the existing `fap_proposals` row in place (do not delete + insert): it keeps `fap_proposal_id`, so the decision row, rank, meeting score and submitted state survive the move.
* Same-FAP only. Cross-FAP moves hit `assignProposalsToFaps` → `deleteOrphanedFapReviews` (PR #2037) and destroy reviews/grades/ranking.
* Already-assigned target instruments are impossible by construction (a proposal has one `fap_proposals` row per instrument) — which is exactly what D2a wanted.

**Work that remains (short list)**

1. Mutation: `saveFapMeetingDecision` (or a dedicated `changeFapProposalInstrument`) — validate target ∈ `call_has_instruments(call_id, fap_id)`, ≠ the row's own instrument, effective instrument's meeting not submitted; store on `fap_meeting_decisions.recommended_instrument_id` (D16).
2. Remove the block at `FapMutations.ts:583` and the hard-coded `recommendedInstrumentId` at `FapInstrumentProposalsTable.tsx:480`; `recommended_instrument_id`/`recommended_time_allocation` become redundant → deprecate/nullable.
3. Instrument selector in the meeting decision form; options = `instrumentsByFap(fapId, callId)` minus the proposal's own instruments; show target availability + current allocated.
4. After a move, refresh **both** instrument tabs (today `refreshInstrumentProposalsData` refreshes one) and the per-instrument totals/accordion counts; `proposal.instrumentId`-keyed maps in `FapMeetingInstrumentsTable.tsx:381-386` need review.
5. Guard: a proposal already ranked/submitted in the source queue — decide whether moving un-submits that instrument (`fap_meeting_instrument_submitted`) and whether it must be re-ranked in the target queue.
6. Target instrument will normally have no `technical_review` for the proposal → use the D3 precedence chain, which bottoms out at **0 hours**.

**Scheduler impact: unchanged for the meeting itself.** The scheduler only reacts to status-change messages carrying `instrument_has_proposals` instruments + `management_time_allocation` (§3). A meeting move reaches it only when the officer's management decision applies the instrument. D6 (changing an instrument after a booking exists) is therefore still the open scheduler question.

### D1 — recommendation vs assignment — **SUPERSEDED by D0** (was: meeting recommends, management assigns)

Still true in part: the *scheduling* instrument link (`instrument_has_proposals` + `management_time_allocation`, which is what the scheduler receives) is still applied by the officer. What changes is that the meeting itself performs the FAP-side reassignment instead of merely recommending it.

> The FAP meeting **recommends** an instrument. The proposal's instrument is **assigned by the management decision** (user officer).

What this means concretely:

1. `recommended_instrument_id` stays advisory; `fap_proposals.instrument_id` is untouched by the meeting.
2. Lift the rejection in `FapMutations.ts:583`; replace with membership validation (see D2).
3. Stop every partial decision save from clobbering the recommendation: `saveFapMeetingDecision` inserts `recommended_instrument_id` unconditionally (`FapDataSource.ts:1126-1140`), and `FapInstrumentProposalsTable.tsx:466-483` sends the table's instrument on score-only saves.
4. Assignment is an officer action in the management-decision step, ideally one atomic mutation doing: instruments (re)assignment + `management_time_allocation` + decision + workflow status action — in that order, with the proposal re-read before the status event so the published snapshot is coherent.
5. Scheduler safety rules that follow from D1: never let a proposal reach a triggering status without ≥1 instrument and a numeric truthy management allocation per instrument.

### D2 — which instruments may be chosen — **PROPOSED, awaiting sign-off**

Data model facts that constrain the answer:

* There is **no** `fap_instruments` table. The FAP↔instrument link is `call_has_instruments.fap_id` (nullable), and the PK is `(call_id, instrument_id)` → **an instrument on a call belongs to at most one FAP**, possibly none.
* `call_has_instruments.availability_time` exists only for instruments on that call → any instrument outside the call has no availability figure, which breaks the meeting availability maths (`FapInstrumentProposalsTable.tsx:424-458`) and the xlsx availability-zone column.
* The meeting tab already lists exactly `instrumentsByFap(fapId, callId)` → `InstrumentDataSource.getInstrumentsByFapId` (`:522-540`, joins `call_has_instruments` on `call_id` + `fap_id`).
* The scheduler needs the instrument to be known to it (`equipment_instruments`) or the booking has no equipment.

**Proposal: two different candidate lists for two different actors.**

| actor | action | candidate set | rationale |
| --- | --- | --- | --- |
| FAP chair / secretary | *recommend* an instrument in final ranking | `call_has_instruments` where `call_id = proposal.callId` **and** `fap_id = fapId` | identical to the instrument list the meeting tab already shows; keeps the recommendation inside the FAP that owns the reviews; no availability/time maths breaks |
| user officer | *assign* the instrument at the management decision | `call_has_instruments` where `call_id = proposal.callId` (call-wide) | officer must be able to overrule and to use instruments that belong to no FAP (`fap_id` is null); assignment does not change FAP membership so no review loss |

Why the recommendation list must **not** cross FAPs: recommending an instrument whose `fap_id` is another FAP means the proposal would have to move FAP to be scheduled there. `assignProposalsToFaps` + `deleteOrphanedFapReviews` (PR #2037) delete reviews whose `(proposal_pk, fap_id)` no longer matches → grades, reviewer ranks and the final ranking of that proposal are destroyed. Blocking it in the UI is far cheaper than defending it.

Rejected alternatives:

* **any instrument in the system** — no availability time, no scheduler equipment, meaningless to the FAP, breaks every time calculation.
* **call-wide for the chair too** — invites cross-FAP recommendations whose consequences (review loss, reviewer re-assignment, re-ranking) are invisible to the chair.
* **only instruments already assigned to the proposal** — that is the status quo and is what #1046 asks to remove.

Sub-decisions inside D2:

* D2a — **DECIDED (2026-12-18, against my suggestion)**: a recommendation may **not** target an instrument the proposal is already assigned to. Re-selecting the current instrument is a no-op that only creates ambiguity about which decision row owns it. The selector lists the FAP's instruments on the call **minus** the proposal's currently assigned instrument(s), plus an explicit *No change* option. Consequence: anything beyond a one-instrument swap needs an explicit model → see **D8**.
* D2b — instruments on the call with `fap_id IS NULL`: invisible to every meeting, assignable by the officer. Confirm that is intended rather than a data-entry bug worth reporting in the UI.
* D2c — does the recommendation list exclude instruments whose instrument meeting in this FAP is already submitted (`fap_meeting_instrument_submitted`)? Ties into D4.
* D2d — enforcement location: GraphQL validation only, or also a defensive check in the datasource? Suggest mutation-level validation + a unit test per rule; the UI list is a convenience, not the boundary.

New question raised by D1+D2 together (see also D7):

* Under D1 the officer's assignment writes `instrument_has_proposals` (+ `management_time_allocation`), while the meeting groups rows by `fap_proposals.instrument_id`. After the officer assigns the recommended instrument, those two disagree — see **D7**.

### D3 — time when the target instrument has no technical review — **DECIDED (2026-12-18)**

> Assume 0 time when there is no technical review.

`technical_review` is keyed `(proposal_pk, instrument_id)`, so the target instrument usually has no row for the proposal and therefore no hours. Resolved precedence, to be implemented as one helper used by the meeting table, the totals and the xlsx:

```
recommended_time_allocation (decision)
  ?? fap_proposals.fap_time_allocation
  ?? technical_review.time_allocation for the EFFECTIVE instrument
  ?? 0
```

Two hard edges that follow from the 0 default — worth remembering, not reasons to change the decision:

* **Availability becomes silently generous.** `isInAvailabilityZone` compares accumulated time against `call_has_instruments.availability_time`; a 0 row is always "in zone" and contributes nothing to the instrument's total, so the move looks free until somebody types hours in. Mitigation to consider in Slice 4 (UI only, no schema change): prefill the time input with `0` and mark the row *no time allocated* so the chair sees it.
* **0 never reaches the scheduler.** `validateProposalMessage` only requires `allocatedTime` to be a number (0 passes), but `ProposalBookingDataSource.upsert` skips instruments with falsy `allocatedTime` → a 0 management allocation means **no booking row at all**, quietly. So the officer must enter real hours at the management decision; a warning there is cheap, an error would be cheaper to defend.


### D4 — when is a change allowed — **RESOLVED by D17**
While the instrument's meeting is not submitted. Un-submit to change. This also covers the "ranking frozen" case: in this fork "frozen" is derived (`fapInstrument.submitted === true` and every proposal has `rank_order`, `FapInstrumentProposalsTable.tsx:379-390`) — there is **no backend `isRankingFrozen`** concept, so guarding on the submitted flag is both necessary and sufficient. Note that frontend derivation must be re-pointed at the effective instrument too, or a submitted instrument containing a moved-in, un-ranked proposal will silently fall back to live scoring.

### D5 — one instrument per proposal per FAP, or several — **UNCHANGED / OUT OF SCOPE**
Each `fap_proposals` row is one (proposal, FAP, instrument) and stays that way; the meeting only changes what the decision recommends. Multi-instrument proposals keep multiple rows and multiple decisions.

### D7 — does the management assignment also change `fap_proposals`? — **RESOLVED: no**
The management decision writes `instrument_has_proposals` + `management_time_allocation` for scheduling; `fap_proposals` (the FAP↔instrument link the reviews and the meeting history hang off) is untouched. Consequence for the UI: after the officer applies something different from the recommendation, the meeting page still shows the FAP's choice — label the officer's applied instrument separately so chairs don't read the recommendation as the booking.

### D6 — changing an instrument after a booking exists — **RESOLVED (2026-12-18): non-issue**

> The scheduler only starts scheduling after the meetings, so this cannot happen during a meeting.

The booking snapshot is taken at a status-change message carrying `instrument_has_proposals` + `management_time_allocation` (§3), which is the management-decision step — after final ranking. Meeting-time instrument changes are therefore invisible to the scheduler until the officer applies them, which is the intended flow.

Residual risk, accepted and out of scope: changing an instrument **after** the officer's management decision, when bookings already exist. Core cannot remove a single `proposal_booking` row (the scheduler only deletes by `proposal_pk`, i.e. all bookings of the proposal), so such a change leaves a stale booking and its booked slots behind. If it ever happens it is a manual fix (user officer un-schedules the proposal / facility contact removes the booking), not something this feature needs to solve. Original options for the record: (a) guard in core, no scheduler change; (b) new core event + scheduler handler removing/recreating bookings; (c) re-publish-on-demand mutation (fixes additions only, never deletions).

---

### D8 — one instrument, or a split allocation — **DROPPED by D0**

Not needed: the meeting edits `fap_proposals.instrument_id` directly, so there is no proposal-vs-instrument outcome mismatch to model. Multi-instrument proposals remain what they already are — multiple `fap_proposals` rows. If a split-as-allocation-lines feature is ever wanted, revisit this section's history in git.

### D9 — display model for recommendations — **DROPPED by D0**

No virtual/incoming rows. A moved proposal simply leaves tab A and appears in tab B; the only display work is item 4 of D0 (refresh both tabs, totals, accordion counts) plus optionally an audit note of the move.

### D10 — does a recommendation create the target `fap_proposals` row — **OBSOLETE by D0** (the meeting edits the existing row).

### D11 — who may change the instrument — **DECIDED (2026-12-18): chair, secretary, user officer**

> "should be chair, sec and user officer"

That is exactly what `saveFapMeetingDecision` already allows, so this is **no new permission code** — reuse its `@Authorized([Roles.USER_OFFICER, Roles.FAP_CHAIR, Roles.FAP_SECRETARY])` plus the runtime `isChairOrSecretaryOfProposal || isUserOfficer || isApiToken` check (`:569-596`). Reviewers and instrument scientists are excluded. No dedicated permission.

Things D11 does **not** need to cover:

* The FAP meeting components contain **no client-side role checks** (`grep checkRights|hasRights` over `components/fap/MeetingComponents/*.tsx` → nothing); editability today comes from who can reach the meeting page, and the backend rejects the rest. So the instrument selector needs no rights gate either, but the rejection messages must be clear and translated (`saveFapMeetingDecisionValidationSchema`, `rejection(...)` + i18n) because nothing will prevent an attempt.
* Visibility for instrument scientists: under D16 a meeting change does not touch `instrument_has_proposals`, so scientists' proposal lists do not churn mid-meeting — only the FAP meeting tabs and totals move. Worth stating in the UI copy so chairs know the scientists won't see it yet.

### D12 — what happens to the decision row of the instrument being dropped — **OBSOLETE by D0**: the decision row travels with the `fap_proposals` row (same `fap_proposal_id`), so rank/score/comments/history are preserved on the new instrument. Open sub-point: should rank be cleared on move (target queue ordering) — see D0 item 5.

### D13 — keeping the link to the *requested* instrument — **SUPERSEDED by D16**

Schema facts (STFC, checked on the dev DB):

* `instrument_has_proposals` = PK `(instrument_id, proposal_pk)` + `management_time_allocation` + surrogate `instrument_has_proposals_id`. No `time_allocation`, `request_only`, `status_id`, `submitted` (upstream UO has some). Tech-review hours live on `technical_review.time_allocation`.
* In dev, `instrument_has_proposals` was **empty** while `fap_proposals` had rows — so it is not a dependable "requested instrument" anchor. `fap_proposals` rows come from `assignProposalsToFaps` (officer-chosen proposal/instrument/FAP triples).
* Therefore `fap_proposals.instrument_id` is the only link from a FAP row to an instrument, and it is also the anchor for `technical_review`, the `review_data` view, per-instrument availability and the xlsx sheets.

**So mutating `instrument_id` rewrites history**: the proposal's technical review joins to another instrument or to nothing, the source instrument's reported allocation loses hours, and rankings/exports change after the fact.

**Proposal**

**Variant B — recommended (supersedes the COALESCE idea below, which was written before D15):**

1. Add **immutable `fap_proposals.requested_instrument_id`** (FK → instruments): set where the row is inserted (`assignProposalsToFaps`), backfilled from `instrument_id` in the patch, never updated afterwards.
2. `instrument_id` keeps meaning "current instrument of this FAP row" and **is** what the meeting changes — so every existing consumer (`getFapProposalsByInstrument`, availability totals, accordion counts, ranking, xlsx) works unchanged. That is exactly the requirement: the move must move the availability numbers.
3. Never delete/reinsert a `fap_proposals` row to change an instrument — update in place, otherwise `fap_meeting_decisions` cascades away (D15).
4. Re-point the **review/technical-review anchor** at `requested_instrument_id` (`review_data` view, tech-review queries, xlsx rows that pair a review with an instrument) so reviews stay attached to what was reviewed.
5. `fap_meeting_decisions` stays keyed by `fap_proposal_id` = per requested instrument. Drop/nullable `recommended_instrument_id` + `recommended_time_allocation`, stop writing them (`FapInstrumentProposalsTable.tsx:480`).
6. Management decision creates `instrument_has_proposals` (+ `management_time_allocation`) for the current `instrument_id` → that is the link the scheduler consumes.
7. Move history: `fap_proposal_instrument_changes` (D14 option 1).

**Variant A — alternative:** keep `instrument_id` = requested, add `proposed_instrument_id`, and define `effectiveInstrumentId = COALESCE(proposed_instrument_id, instrument_id)` in one shared helper/view column used by grouping, totals, availability checks and ranking. No new "immutable" concept and reviews never shift, but the COALESCE leaks into every FAP query and any consumer that forgets it silently reports the wrong instrument.

Choose B unless we expect to need "what was allocated before the move" as a *live* number rather than as history rows.

### D14 — move history / event log — **RESOLVED: use the existing `event_logs`, no new table**

Resolution (2026-12-18, corrects the option table below — the event log does still exist, it is `event_logs`, not `proposal_events`):

* `apps/backend/src/eventHandlers/logging.ts` writes **every** event-bus event to `event_logs` via the `default:` branch (`:481-515`): `event_type` = event type, `row_data` = full event JSON, `changed_object_id` derived from `primaryKey` / **`proposalPk`** / `experimentPk` / `id`, `description` = `event.description || ''`.
* So the work is: add an application event type in `apps/backend/src/events/applicationEvents.ts` + `event.enum.ts` carrying `proposalPk` (plus from/to instrument and time), set `description` to a human-readable sentence, and publish it from the mutation. Precedent to copy: `Event.PROPOSAL_INSTRUMENTS_SELECTED` builds `Selected instruments: …` at `logging.ts:161`.
* Read side already exists: `getEventLogs(eventType, changedObjectId)` (`apps/frontend/src/graphql/eventLog/getEventLogs.graphql`, `hooks/eventLog/useEventLogsData.ts`) — pass the proposal pk as `changedObjectId`. If a per-proposal history view is wanted, it is a query with an existing resolver, not new plumbing.
* Caveat: `event_logs.description`/`row_data` are the only payload, so put everything needed for the history line into `description` + the event JSON; `changed_object_id` must be the **proposal** pk or the entry will not be found next to the proposal's other events.

Requirement (2026-12-18): the move should be visible as history on the proposal, and **the initial instrument request must be preserved**.

Blocker found: **this fork has no proposal event log.**

* `apps/backend/db_patches/0208_MigrateOldWorkflowsToNewDataStructures.sql:311` → `DROP TABLE IF EXISTS proposal_events;` (part of the new-workflow migration). No `ProposalEvents` model survives in `apps/backend/src`.
* No `*_history` or audit tables exist at all in the schema.
* The only remaining log is `event_logs` (`changed_by`, `event_type`, `row_data` text, `description`, `changed_object_id`, `event_tstamp`) — a generic server log, no FK/index on a proposal, not a record of a scheduling decision.

| option | what it costs | verdict |
| --- | --- | --- |
| 1. narrow audit table `fap_proposal_instrument_changes` (`fap_proposal_id`, `proposal_pk`, `fap_id`, `call_id`, `from_instrument_id`, `to_instrument_id`, `time_allocation`, `changed_by`, `created_at`) + read resolver surfaced in the meeting row and the officer view | one table, one query, one small UI block | **recommended** |
| 2. resurrect upstream `proposal_events` + `ProposalEvents` enum + `createProposalEvents` + history UI | re-adding something the fork deleted deliberately; needs its own migration and UI work | only if STFC wants a general per-proposal history as its own feature |
| 3. write into `event_logs` | nothing | unsuitable: unstructured, not proposal-scoped |

### D15 — the initial request is not currently safe to preserve — **ACTION NEEDED**

`fap_proposals.instrument_id` is rewritten by the officer-side instrument change (PR #2037 flow) via `assignProposalsToFaps`, which matches existing rows on `(proposal_pk, instrument_id, fap_id)` and deletes/reinserts. **`fap_meeting_decisions.fap_proposal_id` is `ON DELETE CASCADE`** → deleting the assignment row also deletes the decision: rank, meeting score, comments, submitted state.

So, to genuinely keep the initial request:

* add immutable `fap_proposals.requested_instrument_id` (set on insert, never updated), or guarantee no code path deletes/reinserts `fap_proposals` rows on an instrument change;
* never delete a `fap_proposals` row just to change an instrument — update in place (or the cascade eats the decision).

Resulting three-stage model, one column per stage:

| stage | column | written by | consumed by |
| --- | --- | --- | --- |
| requested (immutable) | `fap_proposals.requested_instrument_id` | `assignProposalsToFaps` / proposal-instrument link | reports ("was the request honoured?"), technical review anchor |
| meeting outcome | `fap_proposals.proposed_instrument_id` | FAP meeting (D13) | queue grouping, availability totals, ranking (`effectiveInstrumentId`) |
| assigned for scheduling | `instrument_has_proposals` + `management_time_allocation` | management decision | scheduler (via status-change message) |

> Correction to §D13: the "`instrument_has_proposals` empty while `fap_proposals` had rows" observation was from a dev DB snapshot that a later e2e reset wiped (both are now 0). The argument stands on the schema shape and on `assignProposalsToFaps`, not on row counts.

### D16 — final shape: the meeting decision owns the instrument; `fap_proposals` stays the request — **AGREED DIRECTION (2026-12-18)**

> The recommended instrument lives on `fap_meeting_decisions`, and the FAP meeting page is populated from the meeting (the decisions), not from `fap_proposals`.

Shape:

| concept | home | mutability |
| --- | --- | --- |
| the instrument that was requested / reviewed | `fap_proposals.instrument_id` | never changed by the meeting |
| the instrument the meeting decided on | `fap_meeting_decisions.recommended_instrument_id` (already exists, currently NOT NULL → make nullable = *no change*) | set while the meeting is open |
| the instrument that gets scheduled | `instrument_has_proposals` + `management_time_allocation` | management decision → scheduler |

* `effective_instrument_id = COALESCE(fm.recommended_instrument_id, fp.instrument_id)` must appear in **exactly one SQL expression** inside `FapDataSource.getFapProposalsByInstrument` (`:576` today filters `fp.instrument_id = instrumentId`), and everything else — per-instrument allocated totals, availability-zone checks, accordion counts, xlsx `sortByRankOrAverageScore` — derives from that one place. That single query is the whole "populate the page from the meeting" change.
* Row set still has to come **from** `fap_proposals LEFT JOIN fap_meeting_decisions`: a decision row is created lazily by `saveFapMeetingDecision` on first save, so decisions alone would hide proposals nobody has scored yet. "Driven by the meeting" = the *instrument, rank, score, comment* come from the decision; "who is in the meeting" still comes from `fap_proposals`.
* No new column on `fap_proposals`, so D15's `requested_instrument_id` is not needed for the meeting path and PR #2037's review-preservation rules are untouched (no `fap_proposals` row is deleted or repointed by the meeting).
* Availability moves automatically: the proposal's time is summed against `effective_instrument_id`, so the source instrument's total drops and the target's rises. Still no mutation of `availability_time` (it is capacity).
* History via `event_logs` (D14). No new tables.

### D17 — `fap_meeting_instrument_submitted` follows the effective instrument — **DECIDED (2026-12-18)**

> `fap_meeting_instrument_submitted` should point to the current recommended instrument. You cannot move a submitted instrument.

Concretely:

* The flag stays on `fap_proposals` but is always interpreted against `effective_instrument_id`, i.e. "this row's meeting is submitted **under the instrument it is currently shown under**". Moving a recommendation moves the flag with the row into the new instrument's group.
* Submission writes must match on the effective instrument, not `fp.instrument_id`:
  * `InstrumentDataSource.submitInstrumentInFap` (`:725-740`) sets `true` for rows found by proposalPks + `instrumentId` (`:729-740`, including the "No fap_proposals found with proposalPks … and instrumentId" guard) → must match `COALESCE(fm.recommended_instrument_id, fp.instrument_id)`.
  * `InstrumentDataSource.unsubmitInstrumentInFap` (`:772-788`) same change on the `false` side.
  * Readers `FapDataSource.isFapProposalInstrumentSubmitted` (`:1430`) and `isFapProposalInstrumentSubmittedById` (`:1448`) must resolve the effective instrument too; `FapDataSource.submitFapMeetings` (`:1510`) and `FapMutations.submitFapMeetings` (`:694`) build on them.
* Guard, and the reason this decision is needed: the move mutation must reject when the meeting is submitted, reusing `isFapProposalInstrumentSubmitted*`. Error + i18n message; the UI disables the selector for those rows.
* **Assumption to confirm:** the block applies in *both* directions — you cannot move a proposal **out of** an instrument whose meeting is submitted, and you cannot move one **into** an instrument whose meeting is submitted (otherwise the target's totals and ranking change after it was signed off). If only the first direction is wanted, say so before implementing.
* Related un-submission path: un-submitting instrument A must clear the flag only for rows whose effective instrument is A, and must re-open A's totals for any proposal that has since been moved away.

The submitted flag lives on `fap_proposals` (and `fap_meeting_decisions.submitted`), keyed by the requested instrument's row. Once rows can be shown under a different instrument, "which instrument's meeting is submitted" must be derived from `effective_instrument_id`, otherwise a moved proposal is counted as submitted for the instrument it left and un-submitted for the one it joined. Decide: derive submission per effective instrument in the query, or block moving a proposal once its decision is submitted (simpler, matches D0 item 5).

---

## 5. Work items (rough, not ordered)

### Core — backend
- [ ] Outcome storage: `fap_meeting_allocations` (or equivalent) + migration making `fap_meeting_decisions.recommended_instrument_id` nullable/deprecated (D8, D12).
- [ ] Replace equality check in `FapMutations.saveFapMeetingDecision` with call/FAP membership validation (D2), excluding the proposal's own instruments (D2a).
- [ ] Query support: recommendation on `fapProposalsByInstrument` rows + per-instrument incoming/outgoing totals (D9).
- [ ] Make `recommended_instrument_id` optional in the upsert; only write when supplied.
- [ ] Validation schema + i18n messages (`saveFapMeetingDecisionValidationSchema`, duo-validation, translations repo).
- [ ] Management-decision assignment: single mutation doing assign + management time + decision + status action (D1.4).
- [ ] Time precedence decision + resolution helper (D3, `recommended_time_allocation` → `fap_time_allocation` → tech review allocation).
- [ ] Rank integrity on recommendation change: rank sequence per (FAP, instrument), `meeting_score`/final score recompute, frozen-ranking rules (D4).
- [ ] Fix/expose `getFapProposals` grouping bug (`FapDataSource.ts:322-325`) as part of this.
- [ ] Meeting submission bookkeeping (`fap_meeting_instrument_submitted`, `submitFapMeetings`, unsubmit).
- [ ] Events: what is emitted on recommendation change (`PROPOSAL_FAP_MEETING_SAVED` payload) and on management assignment (`PROPOSAL_INSTRUMENTS_SELECTED` is published raw: `messageBroker.ts:594`).
- [ ] Scheduler payload guards (D1.5) and, if D6=b, a new additive event.

### Core — frontend
- [ ] Instrument selector in `FinalRankingForm.tsx` (call-scoped options, availability + already-allocated totals shown).
- [ ] Remove hard-coded `recommendedInstrumentId` (`FapInstrumentProposalsTable.tsx:480`) and per-row assumptions that the table's instrument is the row's instrument (lines 124, 431, 491-494, 634, 700).
- [ ] Refresh both instrument tables/tabs after a change; tab counts; `proposal.instrumentId`-keyed maps in `FapMeetingInstrumentsTable.tsx:381-386`.
- [ ] Warnings: no tech review on target, over availability, target not in FAP, ranking frozen/submitted, target unknown to the scheduler (no equipment mapping).
- [ ] Officer management-decision UI: choose instrument (prefilled with recommendation) + management time in one modal (`ProposalAdmin.tsx`).
- [ ] `data-cy` hooks + i18n keys.

### Reports / downstream
- [ ] `review_data` view joins tech review, `call_has_instruments` and `fap_meeting_decisions` on the **assignment** instrument → decide whether STFC xlsx (`factory/xlsx/fap.ts`, `stfc/StfcFapDataRow.ts`: Instrument Name, Requested Time, Fap Time allocation, sheet per instrument, availability zone) shows recommended vs assigned.
- [ ] `factory/xlsx/callFaps.ts`, management decision export, fap-booklet-generator.
- [ ] `instrument_has_proposals` consumers (instrument scientist/contact views).

### Ops / config
- [ ] `UPSERT_PROPOSAL_BOOKING_TRIGGER_STATUSES`, `RABBITMQ_CORE_EXCHANGE_NAME`, workflow status ids revisited if the decision step changes when transitions happen.
- [ ] Scheduler `equipment_instruments` coverage for any newly assignable instrument.

### Tests
- [ ] Unit: `FapMutations.spec.ts` — allowed/denied instruments, score-only saves not clobbering recommendation, allocation precedence, rank recompute, frozen/submitted rules.
- [ ] Integration: `FapDataSource` recommendation + management assignment (incl. reviews preserved per PR #2037 rules).
- [ ] E2E: `FAPs.cy.ts` final ranking, `instruments.cy.ts`, STFC export fixtures; scheduler e2e (`scheduled-events-*.cy.ts`) if D6=b.

---

## 6. Open questions to remember

- Does a recommendation need to survive a re-assignment made elsewhere (e.g. officer assigns a different instrument)? Keep it visible after assignment?
- Should the recommendation be auditable (history of who recommended what) or overwrite-in-place?
- Do we need an explicit "FAP recommends instrument X" *flag* on the proposal table so officers see it without opening the meeting?
- What does "instrument" mean for techniques-based facilities where time comes from technique-linked instruments?

---

## 7. Implementation plan for the new year (PR-sized slices, in order)

Decisions settled: D0, D2, D2a, D3, D4, D5, D6, D7, D11 (chair + secretary + user officer, reusing the existing checks), D13/D15 superseded, D14, D16, D17. Only one question still open: the both-directions assumption in D17 — block moving a proposal **into** a submitted instrument as well as out of one?

**Slice 0 — day one, before writing anything**

1. Re-confirm the environment: PR #2037's two fixes (the `0219` `\?` regex escape and the `[data-cy="instrument-selection"] [title="Clear"]` scoping) live on `remove-fapproposal-review-link`, not on `change-instrument-on-final-ranking`; check #2037 is merged/rebased first.
2. Re-read `getFapProposalsByInstrument`, `getFapProposals` (its own "fundamentally flawed" comment at `FapDataSource.ts:322-325`) and `FapInstrumentProposalsTable.tsx` with fresh eyes, plus the STFC xlsx path, to confirm the COALESCE can live in one query.
3. Confirm the D17 direction question: block moving *into* a submitted instrument too, or only out of one? 5 minutes with the FAP owners.

**Slice 1 — backend, the move itself**

- Patch `0221`: make `fap_meeting_decisions.recommended_instrument_id` (and `recommended_time_allocation`) nullable = *no change*. Nothing else; no `fap_proposals` columns.
- `FapMutations.saveFapMeetingDecision`: drop the `recommendedInstrumentId !== fapProposal.instrumentId` rejection (`:583`), validate instead that the target is in `call_has_instruments(call_id, fap_id)` and is not the row's own instrument; reject when the effective instrument's meeting is submitted (D17).
- Stop partial saves clobbering the choice: `FapDataSource.saveFapMeetingDecision` (`:1126-1140`) must write `recommended_instrument_id` only when supplied.
- Time resolution helper implementing the D3 chain (`recommended_time_allocation` → `fap_time_allocation` → technical review on the effective instrument → **0**), used by the meeting table, the per-instrument totals and `factory/xlsx/fap.ts` so the three never disagree.
- Publish a `PROPOSAL_FAP_MEETING_INSTRUMENT_CHANGED`-style event with `proposalPk` + from/to + time + `description` → lands in `event_logs` via `logging.ts:481` with no other work.
- Unit tests: allowed target, cross-FAP target rejected, own-instrument rejected, submitted source/target rejected, score-only save preserves the choice.

**Slice 2 — read path: populate the meeting from the decision**

- One `COALESCE(fm.recommended_instrument_id, fp.instrument_id) AS effective_instrument_id` inside `getFapProposalsByInstrument` (`:576`), used for the `where` and for grouping; keep `fap_proposals LEFT JOIN fap_meeting_decisions` as the row source so unscored proposals still appear.
- Expose `recommendedInstrument` + `effectiveInstrument` on the GraphQL type; reuse the same expression for per-instrument allocated totals (and mirror it in `factory/xlsx/fap.ts` `sortByRankOrAverageScore`). Frontend already looks decisions up by `recommendedInstrumentId === fapInstrument.id` (`FapInstrumentProposalsTable.tsx:373-376`) — that match has to treat "no recommendation" as the row's own instrument, or frozen ranking breaks for unchanged proposals.
- Fix or explicitly scope out the `getFapProposals` grouping bug rather than leaving the comment behind.

**Slice 3 — submission bookkeeping (D17)**

- `submitInstrumentInFap` / `unsubmitInstrumentInFap` match on the effective instrument; `isFapProposalInstrumentSubmitted*` resolve it; guard the move mutation on submitted; UI disables the selector and shows why.
- Tests: move then submit lands the row in the new instrument's submitted set; un-submit reopens the right instrument; move rejected while submitted.

**Slice 4 — frontend**

- Instrument selector in the decision row of `FapInstrumentProposalsTable.tsx` (options from `instrumentsByFap(fapId, callId)` minus the proposal's own instruments, each with availability + current allocated), remove the hard-coded `recommendedInstrumentId` (`:480`), show requested vs recommended, and refresh **both** instrument tabs plus accordion counts after a move (`refreshInstrumentProposalsData` currently refreshes one; `FapMeetingInstrumentsTable.tsx:381-386` keys maps by `proposal.instrumentId`).
- i18n keys, `data-cy` hooks for e2e.

**Slice 5 — management decision + scheduler**

- Officer applies the effective instrument: create/update `instrument_has_proposals` + `management_time_allocation`, in one action with the decision and the workflow status action so the published `ProposalMessageData` snapshot is coherent (scheduler reads `managementTimeAllocation`; a proposal reaching a trigger status with no instrument or a non-numeric/zero allocation is a hard failure — §3).
- Scheduler failure modes to respect (D3 edge): a non-numeric `allocatedTime` makes `validateProposalMessage` throw (consumer error), while **0 or absent means the booking row is silently skipped** — so warn the officer when they submit a management decision whose allocation is 0, and never let a proposal reach a trigger status with zero instruments (`instruments` is required by the validator).
- ~~D6 work~~ — none: scheduling happens after the meetings, so meeting-time changes can never race with bookings. Only revisit if officers start changing instruments after the management decision, where a stale `proposal_booking` row would need a manual un-schedule (D6).

**Slice 6 — reports + e2e**

- STFC xlsx (`factory/xlsx/fap.ts`, `stfc/StfcFapDataRow.ts`): decide requested vs shown instrument and the availability-zone column; `callFaps.ts`, management-decision export.
- e2e: `FAPs.cy.ts` final ranking (move between instruments, totals change, submitted guard), `instruments.cy.ts`, export fixtures.

**Acceptance test for the whole feature:** chair moves proposal 567122 from DIFF to SURF with 20h → DIFF's allocated total drops by 20h, SURF's rises by 20h, the row is gone from DIFF's accordion and present in SURF's with its rank and score intact, the proposal's event log shows who moved it and when, submitting SURF includes it and DIFF excludes it, the move is blocked while either meeting is submitted, and the management decision assigns SURF with the right management time so the scheduler books SURF only.
