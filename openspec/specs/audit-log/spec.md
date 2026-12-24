# audit-log Specification

## Purpose

The audit log: with no login, the only accountability the system has. This spec states only what
every entry shares, and which changes are deliberately not logged. Which change writes which entry,
and what it carries, is stated as a requirement of the capability that makes the change.

## Requirements

### Requirement: An entry records what, when and why, never who

Every entry SHALL record what changed, the instant it changed and why. No entry SHALL ever record
who made the change, since there is no login. Where staff give no reason, the entry SHALL carry what
the change itself says, such as the numbers a household moved between. An entry SHALL NOT copy a
household's free text, such as its note.

Source: US-14, US-16, US-30, ADR-003, ADR-006

#### Scenario: A note edited

- **WHEN** staff change a household's note
- **THEN** the audit entry names the note as changed and does not contain its text

### Requirement: The log is append-only

Entries SHALL only ever be added: never changed and never removed. Reading anything SHALL write no
entry. No screen SHALL show or edit the log.

Source: US-08, US-10, ADR-006, ADR-010

#### Scenario: Reading the register

- **WHEN** staff search and filter the customer list and open records
- **THEN** no audit entry is written

### Requirement: Where the reason is the record, it is required

Blocking a household, archiving it, reopening a session and taking an applicant off the waiting list
SHALL each require a reason. A blank one SHALL be refused before anything changes. Elsewhere the
reason SHALL be optional, as for a settings change, or not asked for at all, where the change says
enough.

Source: US-08, US-10, US-12, US-14, US-34, ADR-006

#### Scenario: Archiving without a reason

- **WHEN** staff try to archive a household with a blank reason
- **THEN** nothing changes and no entry is written

### Requirement: Every state change is logged, with named gaps

Every change to the register SHALL write an entry, except these deliberate gaps:

- starting a session, and discarding one started by mistake (ADR-020);
- ticking a household off a campaign reminder, or taking the tick back (ADR-024);
- checking a backup, or cancelling a check (ADR-026).

Re-spelling a certificate type without adding or removing one SHALL also write none (US-33).

Source: ADR-006, ADR-020, ADR-024, ADR-026, US-33

#### Scenario: A discarded session

- **WHEN** a session is started and then discarded
- **THEN** the log holds no entry for it

#### Scenario: A campaign tick

- **WHEN** staff tick a household off the campaign reminder
- **THEN** the log holds no entry for it

### Requirement: A restore keeps the history it restored

A backup SHALL carry the log as it stood when the backup was taken, including the entry for its own
creation. After a restore, the log SHALL be the backup's with an entry for the restore added. The
entries the replaced register held since then SHALL survive in its safety copy.

Source: US-48, ADR-026

#### Scenario: After a restore

- **WHEN** a backup of Monday is restored on Friday
- **THEN** the log holds Monday's entries and the restore, and the entries written from Monday to
  Friday are in the safety copy
