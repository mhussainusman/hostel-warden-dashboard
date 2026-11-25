# D4 Implementation Plan — Hostel Management System

Status: Initial plan; implementation not started
Date: 25 November 2026
Current version: plan-v03; plan-v01.md and plan-v02.md preserve earlier versions
Target: Working, integrated demo and submission package within the team's two-day maximum and before the course deadline of 27 November 2026.
Owners: Member 1 Hussain (branch Hussain); Member 2 Zaid (branch Zaid); Member 3 Hajra (branch Hajra); Member 4 Yusha (branch Yusha).

## 1. Objective

Build a local working Hostel Management System for the Warden, based on the D3 PRD and architecture. Deliver prioritized capabilities, validate slice by slice, integrate accepted work, and retain genuine evidence of planning, AI use, checks, human decisions, revisions, and contributions.

Team-selected stack: React + Node.js + SQLite as one local application. Preserve the eight-component modular monolith, ownership and dependency rules, and constraints in Architecture.md, AGENTS.md, and ADR-001 through ADR-004.

## 2. Scope and priorities

The 13 proposed vertical slices cover core requirements and the three TA-requested capabilities. Confirm each slice’s exact scope and acceptance criteria against PRD §12 before coding. Every slice should provide an end-to-end user-visible capability across the required UI, application logic, business rules, data access, and component interfaces.

Priority: P0 runnable secure foundation, resident/room records, payments/timeline, dashboard/search. P1 visitor, maintenance, CSV. P2 integration, final checks, documentation, demo readiness. P2 activities are mandatory cross-cutting work, not product slices.

## 3. Team decisions and assumptions

These are team decisions/assumptions, not client-confirmed facts. Full register: D4-decisions-assumptions.md.

- Platform: React frontend, Node.js backend, SQLite, deployed/run locally together.
- Authentication: one seeded Warden account; only salted bcrypt or Argon2 hash stored. The team chose to follow PRD NFR-05 and ADR-003 reset/lockout rules. Email reset provider/configuration is still open and must be resolved before S01 is accepted.
- Demo data: consistent seeded sample; at most four Active Residents per Room; prefer 80–100 residents, otherwise label the actual sample size.
- Dashboard: selected month, paid/unpaid rent totals, resident counts, and room occupancy, with exact formulas/labels recorded before coding.
- Visitors: existing Active Resident ID required; follow FR-14 rules for duplicate active visits, check-in/out, current list, and historical search; add no edit/delete behavior.
- Payments: no silent edit or undo of Paid records; use Mark as Paid only and document OQ-22 limitation.
- CSV: selected month, FR-16 resident fields/totals, header, consistent quoting, predictable filename and download, read-only. Record format details and NFR-06 threshold still open.
- Any remaining assumption records its reason and affected requirements. Incomplete features are marked incomplete.

## 4. Conflict review and open items

| Item | Source | Handling / status |
|---|---|---|
| Password reset and lockout | PRD NFR-05; ADR-003; AGENTS.md §§5,7 | Conflict with original suggestion to skip reset. Team selected the approved PRD/ADR rules: one-use email link, expires in 30 minutes; lock after five failed attempts until reset. Email provider/config remains open. D3 files are not edited. |
| Full source tree | AGENTS.md §6; ADR-004 | Proposal below; team approval required before any code is written. |
| Libraries | ADR-004 §9; AGENTS.md §7 | Propose exact libraries/versions and get team approval before use. |
| Seed credentials/secrets | ADR-003; AGENTS.md §§3,5 | Local untracked environment configuration; never hardcode or commit secrets; store only password hash. |
| Dashboard formulas | PRD OQ-08; FR-01–03 | Team-selected metrics above. Record formulas/labels before coding. |
| CSV encoding/compatibility | PRD OQ-21; NFR-06; FR-16 | Record encoding, delimiter, filename pattern, spreadsheet target, and practical performance criterion before accepting S13. |
| Incorrect Paid record | PRD OQ-22; FR-12 | No edit/undo UI under team assumption; document limitation. |
| Save failures | PRD OQ-09; Architecture.md §3.7 | Use one transaction, clear error, retain form data for retry, show only saved data. |
| Backup policy | PRD OQ-10 | Keep open and document limitation unless team makes a feasible decision. |
| Other OQs | PRD §14 | Recheck when a slice touches one. Document assumptions; ask team if user-visible behavior would change. |

### Proposed code folder tree — pending human approval

AGENTS.md §6 explicitly says propose the full tree and wait for human approval before writing code. This is a proposal only. The team must approve the exact tree and libraries.

~~~text
hostel-management-system/
├── authentication/
│   ├── screens/
│   ├── application-logic/
│   ├── business-rules/
│   ├── data-access/
│   └── index.js
├── resident-management/
│   ├── screens/
│   ├── application-logic/
│   ├── business-rules/
│   ├── data-access/
│   └── index.js
├── room-management/
│   ├── screens/
│   ├── application-logic/
│   ├── business-rules/
│   ├── data-access/
│   └── index.js
├── payment-management/
│   ├── screens/
│   ├── application-logic/
│   ├── business-rules/
│   ├── data-access/
│   └── index.js
├── visitor-log/
│   ├── screens/
│   ├── application-logic/
│   ├── business-rules/
│   ├── data-access/
│   └── index.js
├── maintenance-tracking/
│   ├── screens/
│   ├── application-logic/
│   ├── business-rules/
│   ├── data-access/
│   └── index.js
├── dashboard-and-search/
│   ├── screens/
│   ├── application-logic/
│   └── index.js
├── report-export/
│   ├── screens/
│   ├── application-logic/
│   └── index.js
├── shared/
│   └── database-connection.js
├── client-entry.jsx
├── server-entry.js
├── index.html
├── package.json
├── [team-approved lockfile]
├── .env.example
└── .gitignore
~~~

Expand the brace notation into actual folders when the tree is approved. Dashboard and Search and Report Export have no business-rules or data-access folders and remain read-only. Only data-access code touches its component’s tables. Keep exactly eight components; public entry point per component; composition roots only wire routes/interfaces and screens.

## 5. Prioritized vertical slices

All are Not started. These criteria summarize the PRD; confirm exact acceptance criteria references and add any needed details before each implementation.

| ID | Capability / requirements | Owner | Dependencies | Acceptance criteria summary | Status |
|---|---|---|---|---|---|
| S01 P0 | Warden authentication and runnable app foundation — NFR-05, ADR-003 | Hussain (Member 1) | Tree/libraries approved; email reset configuration chosen | Locally runnable app; one seeded account; salted password hash only; protected requests checked first; email reset link one-use and expires after 30 minutes; lock after five consecutive failures until reset; sign-in attempts recorded; no secrets committed. |
| S02 P0 | Resident records — FR-10, AC-10.1–10.2 | Hussain (Member 1) | S01 | Create, find by unique Resident ID, update, transfer and mark Departed as PRD allows; handle invalid input; preserve history; no hard delete. |
| S03 P0 | Room assignment and capacity — FR-11, AC-11.1–11.3, BR-03 | Hussain (Member 1) | S02 | Manage approved room data/assignments; refuse fifth Active Resident with clear error and retained form values; calculate Room Status from Active Residents; keep it independent from Payment Status; Room Management records changes in its immutable activity record. |
| S04 P0 | Room map/details — FR-04–05, AC-04.1–04.4, AC-05.1–05.4 | Hussain (Member 1) | S03 | Group rooms by floor; display calculated Occupied/Vacant status; vacant rooms grey; show required room/resident details, Join Date and Security Deposit; deposit remains separate from rent. |
| S05 P0 | Monthly payment record initialization and Mark as Paid — FR-09, FR-12, AC-09.1–09.3, AC-12.1, AC-12.3–12.5 | Zaid (Member 2) | S02 | Initialize/load monthly Unpaid records per FR-12; mark existing month Paid for full rent only; record payment date; refuse duplicate mark; no amount field/Add Payment form; Payment Management alone writes Payment Records and records each change in its immutable activity record. |
| S06 P0 | Payment timeline and due/grace/fee — FR-07–09, AC-07.1–07.4, AC-08.1–08.3 | Zaid (Member 2) | S05 | Show month status, due date, 7-day grace and PKR 500/day from day 8; Paid month late fee zero; missing month Unpaid; verify date boundaries. |
| S07 P0 | Month selector/dashboard — FR-01–03, AC-01.1–01.3, AC-02.1–02.3, AC-03.1–03.3 | Hajra (Member 3) | S03, S05; metric formulas agreed | Show selected month paid/unpaid rent totals, resident counts and room occupancy; reconcile to owners’ data; read-only. |
| S08 P0 | Resident ID search to payment history — FR-06–07, AC-06.1–06.3, AC-07.1–07.4 | Hajra (Member 3) | S06 | Exact Resident ID finds correct resident and timeline; unknown ID shows clear no-match; view read-only. |
| S09 P1 | Visitor check-in/out — FR-14, AC-14.1–14.3, AC-14.7–14.8, BR-06 | Hajra (Member 3) | S02 | Record name, purpose, existing Active Resident ID, check-in/out; reject unknown/Departed resident, duplicate active visitor+resident, and earlier-than-check-in checkout; retain input on failure; Visitor Log records each change in its immutable activity record. |
| S10 P1 | Current visitors and history search — FR-14, AC-14.3–14.6 | Hajra (Member 3) | S09 | Show no-checkout records as active; historical search by date or Resident ID; show required fields; no added edit/delete. |
| S11 P1 | Maintenance record/status — FR-15, AC-15.1–15.4, AC-15.7–15.8, BR-07 | Yusha (Member 4) | S03 | Create room issue with reporting date; accept only permitted statuses; require valid resolution date for Resolved; reopening to In Progress clears date; retain each change in the immutable Maintenance Tracking activity record. |
| S12 P1 | Room maintenance history — FR-15, AC-15.5–15.6 | Yusha (Member 4) | S11 | Show room history whether vacant or occupied; record belongs to Room; activity history not edited. |
| S13 P1 | Selected-month CSV — FR-16, AC-16.1–16.8, BR-08–09, CON-05–06 | Yusha (Member 4) | S05, S06; CSV choices recorded | Download month report with required resident fields, applicable fees, totals, month/export date/count; header and consistent quoting; totals reconcile; predictable filename; no Payment Record mutation. |

### Four Copilot project chats and branches

One persistent chat per member; several clearly labeled slice loops can be kept within that chat. Record actual prompt/task and commit references in the workflow log.

- D4 | Hussain (Member 1) | Kickoff, Baseline, Residents & Rooms — S01–S04; branch Hussain
- D4 | Zaid (Member 2) | Payments & Timeline — S05–S06; branch Zaid
- D4 | Hajra (Member 3) | Dashboard, Search & Visitors — S07–S10; branch Hajra
- D4 | Yusha (Member 4) | Maintenance & CSV Export — S11–S13; branch Yusha

Member roster and matching branch names were supplied by Hussain (Member 1). Hussain has the setup load; rebalance after S01 if needed. Do not ask Copilot to implement the whole product in one prompt or allow multiple members to edit the same branch simultaneously.

## 6. Implementation loop and quality gates

For every slice: select and trace to PRD IDs; load only relevant context; confirm criteria/checks; choose HITL or delegated mode and record why; ask Copilot to implement one slice; run and record actual functional, negative, and applicable EP/BVA checks; human review and Accept/Revise/Reject with reason; integrate accepted work; update plan and preserve next numbered version when the plan changes meaningfully.

Apply gates before coding (scope/criteria ready), after coding (functional and negative verification), before integration (architecture/constraints), before acceptance (regression/integration), and at final product review (main flows, promised scope, important edges and selected NFRs). An AI claim is not a test result; a member must run/check it.

## 7. Two-day working schedule

Day 1: kickoff; approve code tree/libraries; choose email provider/config; create GitHub main branch and four member branches; preserve D3 context; implement S01 and core dependent P0 slices; keep evidence current. Agree interfaces before parallel module work.

Day 2: finish P0 then P1 slices in dependency order; integrate accepted changes regularly; run regression and end-to-end flows; verify NFRs where practical; complete actual run instructions, logs, report and demo rehearsal. If time runs out, mark incomplete scope honestly and keep an integrated demonstrable core.

Two days is an aggressive target, not a claim that all slices will be complete. Implementation, integration, verification, documentation, and evidence are all required.

## 8. Plan history and current status

plan-v01 is the unchanged initial plan in plan-v01.md. plan-v02 expands the proposed code tree and makes immutable activity-record checks explicit for each data-changing slice. plan-v03 records the member names and their matching existing branch names. Keep plan.md as latest; before future material changes, preserve the previous state as the next numbered copy and record the reason. No implementation, feature tests, AI implementation chats, merges, or member contributions have been recorded yet. All slices are Not started; do not fill evidence with invented activity.


