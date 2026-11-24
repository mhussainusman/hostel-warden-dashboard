# D4 Decisions and Assumptions Register

Purpose: Record D4 team decisions separately; leave validated D3 context files unchanged. These are working team decisions/assumptions, not client-confirmed facts.
Last updated: 25 November 2026. D4 implementation not started.

| ID | Decision / assumption | Status/source | Affected requirements / follow-up |
|---|---|---|---|
| D4-01 | React + Node.js + SQLite, one local application. | Team-selected for OQ-16; not client-confirmed. | PRD OQ-16, NFR-01–06; ADR-001/004. Approve exact tree and libraries before code. |
| D4-02 | Seed one Warden account; salted bcrypt or Argon2 hash only. | Team-selected; aligns with one account/hash rules. | NFR-05; ADR-003. Keep credentials in local untracked configuration; no committed secrets. |
| D4-03 | Keep PRD/ADR password reset and lockout: one-use email link expires in 30 minutes; lock after five failed attempts until reset. | Team chose approved PRD/ADR rules after conflict review. | NFR-05; ADR-003; AGENTS.md §§5,7. Email provider/config remains open. |
| D4-04 | Consistent sample data; max four Active Residents per room; prefer 80–100 residents if feasible, otherwise label sample size. | Team assumption; not client-confirmed. | OQ-15, FR-04, FR-11, NFR-01. |
| D4-05 | Dashboard: selected month’s paid/unpaid rent totals, resident counts, room occupancy. | Team interpretation; not client-confirmed. | OQ-08, FR-01–03. Specify exact formulas/labels before coding. |
| D4-06 | Visitor log requires existing Active Resident ID and follows PRD validation, duplicate active check-in, check-in/out and history rules; no extra edit/delete. | Team-selected; not client-confirmed. | FR-14, BR-06, OQ-18. State date/time-zone assumptions. |
| D4-07 | CSV has header, required resident-level fields/totals, consistent quoting, selected month, predictable filename/download; report is read-only. | Team-selected baseline; not client-confirmed. | FR-16, BR-08/09, CON-05/06, OQ-21, NFR-06. Encoding, spreadsheet target and performance threshold remain to decide. |
| D4-08 | No silent Paid-record edit/undo in UI; Mark as Paid only; document correction limitation. | Team assumption; not client-confirmed. | FR-12, OQ-22, BR-02/04. |
| D4-09 | Every remaining assumption names reason, affected requirements and owner; incomplete features marked incomplete. | Team working rule. | Plan and evidence/report. |

## Conflict disposition

The suggestion to skip password reset conflicts with PRD NFR-05, accepted ADR-003, and AGENTS.md security rules. The team selected the approved behavior (D4-03); D3 documents are preserved. The email provider/configuration remains open. Do not accept the Authentication slice until the reset flow and lockout are implemented and checked, or until the team explicitly revises the relevant approved context through its change process.

## Other reviewed constraints

- Preserve the eight components, ownership, allowed interfaces, read-only Dashboard/Search and Report Export, Payment Management-only payment writes, and calculated Room Status.
- AGENTS.md §6 requires team approval of the proposed full source tree before any code; plan.md contains the proposal.
- AGENTS.md §7.9 requires team approval of proposed libraries.
- PRD OQ-09 / Architecture.md §3.7 specify atomic saves, clear failure feedback, retained form input for retry, and only successfully saved data.
- Keep other unanswered PRD OQs visible in plan.md; do not silently close them.
