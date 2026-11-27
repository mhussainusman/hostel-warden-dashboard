# Implementation Plan — Hostel Management System

Status: S01–S04 accepted by the user; S05–S09 implementation and verification complete, user review pending
Date: 26 November 2026
Current version: plan-v22; plan-v01.md through plan-v21.md preserve earlier versions
Target: Working, integrated demo and submission package within the team's two-day maximum and before the course deadline of 27 November 2026.
Owners: Hussain (branch Hussain); Zaid (branch Zaid); Hajra (branch Hajra); Yusha (branch Yusha).

## 1. Objective

Build a local working Hostel Management System for the Warden on one Windows computer, based on the D3 PRD and architecture. The demo app is localhost-only. Deliver prioritized capabilities, validate slice by slice, integrate accepted work, and retain genuine evidence of planning, AI use, checks, human decisions, revisions, and contributions.

Team-approved stack and libraries: React + Node.js + SQLite as one local application; exact pins are listed below. Client confirmation under PRD OQ-16 remains pending. Preserve the eight-component modular monolith, ownership and dependency rules, and constraints in Architecture.md, AGENTS.md, and ADR-001 through ADR-004.

## 2. Scope and priorities

The 13 proposed vertical slices cover core requirements and the three TA-requested capabilities. Confirm each slice’s exact scope and acceptance criteria against PRD §12 before coding. Every slice should provide an end-to-end user-visible capability across the required UI, application logic, business rules, data access, and component interfaces. S02 was initially accepted in bounded form while Room Management's interface was unavailable. After S03 exposed Room ID/capacity confirmation, the user requested and then accepted the deferred Resident Management assignment/transfer integration.

Priority: P0 runnable secure foundation, resident/room records, payments/timeline, dashboard/search. P1 visitor, maintenance, CSV. P2 integration, final checks, documentation, demo readiness. P2 activities are mandatory cross-cutting work, not product slices.

## 3. Team decisions and assumptions

These are team decisions/assumptions, not client-confirmed facts. Full register: decisions-assumptions.md.

- Platform: approved team choice is React, Node.js, and one SQLite database, run on the Windows computer and reachable only through localhost. Client confirmation under OQ-16 remains pending.
- Authentication: one seeded Warden account; only a salted bcrypt or Argon2 hash stored. Follow PRD NFR-05 and ADR-003 reset/lockout rules. Use a dedicated Google account for SMTP and as the Warden reset recipient; enable 2-Step Verification and create an App Password before S01 can be accepted. Never commit or share the App Password.
- Demo data: synthetic data only; seed 100 synthetic Residents across 25 four-bed Rooms for the performance/demo dataset. This does not claim the real hostel has 25 rooms.
- Dashboard: for the selected month show recorded rent collected (sum of Paid monthly rent), outstanding dues (Unpaid rent plus applicable late fees as of today), Active Resident count, and Occupied/Vacant Room counts calculated from Active Residents. Keep occupancy separate from payment figures (OQ-08, FR-01–03).
- Visitors: require an existing Active Resident ID; follow FR-14 rules and add no edit/delete behavior. Store check-in/out timestamps in UTC and display them in Windows local time.
- Payments: show a confirmation before Mark as Paid; no edit/undo for a Paid record in this demo, and document the OQ-22 limitation. Use synthetic payment data only.
- Payment initialization (FR-12): initialize only when the Warden explicitly requests it for the selected billing month. For each Active Resident, collect the first monthly rent amount in that initialization flow; for later months, carry forward their latest recorded rent. Set the due date to the 7th. The user confirmed these details on 25 November 2026; do not add Payment Record fields or a separate rent store.
- Payment Timeline (FR-07/08): start at the Resident's Join Date month. Active Residents' timelines end at the current calendar month; Departed Residents' timelines use the last saved Payment Record month as an unresolved fallback when the existing public Resident interface cannot provide a departure cutoff. Show missing months within the range as Unpaid without saving records, and never show future billing months. The user approved this policy on 25 November 2026. Payment Management supplies all due/grace/fee values; Dashboard and Search only displays them.
- CSV: selected month, FR-16 fields/totals, UTF-8 with BOM, comma-delimited with consistent CSV quoting, Microsoft Excel as the target, `YYYY-MM-DD` export date, filename `hostel-rent-collection-YYYY-MM.csv`, and target completion within 2 seconds for 100 Residents (OQ-21, NFR-06).
- Backups: for the demo, make a manual SQLite-consistent backup before and after demo work, stored outside the repository. Decide the production backup policy before real use.
- Any remaining assumption records its reason and affected requirements. Incomplete features are marked incomplete.

## 4. Conflict review and open items

| Item | Source | Handling / status |
|---|---|---|
| Password reset and lockout | PRD NFR-05; ADR-003; AGENTS.md §§5,7 | Team selected the approved PRD/ADR rules: one-use email link, expires in 30 minutes; lock after five failed attempts until reset. Gmail SMTP is selected for the demo; create the dedicated account, enable 2-Step Verification, and provision its App Password locally before S01 acceptance. D3 files are not edited. |
| Platform and access | PRD OQ-16; ADR-001 A-ARCH-01; ADR-003 | Team approved localhost-only on one Windows computer. Client confirmation remains pending; do not bind the app to a LAN interface for the demo. |
| Full source tree | AGENTS.md §6; ADR-004 | Team approved the tree below before code. The tree root is the existing repository. |
| Libraries | ADR-004 §9; AGENTS.md §7 | Team approved the exact dependency pins below before installation. Use npm and commit `package-lock.json`. |
| Seed credentials/secrets | ADR-003; AGENTS.md §§3,5 | Local untracked environment configuration; never hardcode or commit secrets; store only password hash. |
| Dashboard formulas | PRD OQ-08; FR-01–03 | Team-approved metrics and formulas above; identify them as team assumptions pending client confirmation. |
| Visitor timestamps | FR-14; BR-06; OQ-18 | Team-approved UTC storage and Windows-local display for timestamps. |
| CSV encoding/compatibility | PRD OQ-21; NFR-06; FR-16 | Team-approved UTF-8 BOM, comma delimiter, Excel target, ISO-style export date, filename pattern, and 2-second/100-Resident target above. |
| Incorrect Paid record | PRD OQ-22; FR-12 | Team-approved demo limitation: confirmation before Mark as Paid; no edit/undo workflow; document limitation and do not use synthetic demo as the live financial record. |
| Monthly Payment Record initialization | PRD FR-12; PRD A-03/A-04; Architecture.md §§5, 6.1 and Conversation 8; user confirmation, 25 November 2026 | Explicit Warden action for the selected month; obtain first-time per-Resident rent amounts in the initialization screen; carry forward the latest rent amount on later months; due date is the 7th. Keep Mark as Paid amount-free. Use only approved Payment Record fields; no new schema or separate rent store. |
| Payment Timeline range and missing months | PRD FR-07/08, AC-07/08; Architecture.md Conversation 3; user confirmation, 25 November 2026 | Begin at Join Date month; Active through current calendar month; Departed through last saved Payment Record month if the public Resident interface cannot establish departure month, and explicitly flag the unresolved cutoff. Show missing months in-range as Unpaid without writes; omit future billing months. No schema changes. |
| Save failures | PRD OQ-09; Architecture.md §3.7 | Use one transaction, clear error, retain form data for retry, show only saved data. |
| Resident-owned schema and S02 sequencing | PRD FR-10, AC-10.1–10.2; Architecture.md §§6.1, 7.1; ADR-002 | User approved the minimal `residents` (`resident_id`, `full_name`, nullable `room_id`, `join_date`, `security_deposit`, `status`) and append-only `resident_activity` (`activity_id`, `resident_id`, `action`, `recorded_at`) schema. The user first accepted S02's bounded scope, then asked to implement assignment/transfer once S03's production confirmation interface became available. |
| Room-owned schema and S03 | PRD FR-11, AC-11.1–11.3; Architecture.md §§5, 6.1, 7.1; ADR-002 | User approved `rooms` (`room_id`, `floor`, `capacity` constrained to 4) and append-only `room_activity` (`activity_id`, `room_id`, `action`, `recorded_at`) before S03 schema creation. No Room Status column or extra Room data is permitted. |
| Backup policy | PRD OQ-10 | Production policy remains open. Demo-only plan: manual SQLite-consistent backup before and after demo work, outside the repository. |
| Other OQs | PRD §14 | Recheck when a slice touches one. Document assumptions; ask team if user-visible behavior would change. |

### Approved code folder tree

Approved by the team before implementation, as required by AGENTS.md §6 and ADR-004. The root shown is the existing repository. Dashboard and Search and Report Export have no business-rules or data-access folders and remain read-only.

~~~text
hostel-warden-dashboard/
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
├── vite.config.js
├── package.json
├── package-lock.json
├── .env.example
└── .gitignore
~~~

Only data-access code touches its component’s tables. Keep exactly eight components; one public entry point per component; composition roots only wire routes/interfaces and screens. `.gitignore` must exclude `.env`, `node_modules`, build output, and the SQLite database. Store the database in a writable Windows user-data location outside the repository. `vite.config.js` is build configuration, not a component.

### Approved runtime and dependency pins

Approved as the minimal direct dependency set for the selected stack (versions reviewed 25 November 2026). Do not install until implementation begins; use exact versions and commit the npm lockfile.

| Purpose | Package | Exact version |
|---|---|---:|
| Runtime | Node.js LTS | 26.13.1 |
| UI | `react` | 19.3.1 |
| UI renderer | `react-dom` | 19.3.1 |
| HTTP server | `express` | 5.3.0 |
| Persistent session middleware | `express-session` | 1.19.0 |
| SQLite driver | `better-sqlite3` | 13.2.0 |
| Password hashing | `bcryptjs` | 3.0.3 |
| SMTP email | `nodemailer` | 10.6.1 |
| Frontend build tool | `vite` | 8.3.8 |
| React Vite plugin | `@vitejs/plugin-react` | 6.3.0 |

Use npm 11.20.0 (bundled with Node.js 26.13.1). Authentication sessions must be persisted in the one application SQLite database through Authentication's own data access; do not use express-session's in-memory default or add a second database. SMTP settings for the dedicated Google account: `smtp.gmail.com`, port 587 with STARTTLS (465 with TLS is the alternative). Credentials remain in local environment settings only.

Windows setup risk: `better-sqlite3` is a native addon. Confirm an installable prebuilt binary for the selected Node/Windows architecture; if none is available, native build prerequisites may be needed. The current repository path contains spaces (`E:\Sem 3\ISE\hostel-warden-dashboard`), which its troubleshooting guidance identifies as a possible node-gyp issue. Do not move the project without approval; if installation fails, resolve the build prerequisites or ask before changing location.

## 5. Prioritized vertical slices

S01–S04 were accepted by the user. S02 was first accepted in bounded form and later completed with Room Management-dependent assignment/transfer after the public interface became available. S05–S08 implementation and verification are complete; user review/acceptance is pending. S07's existing dashboard behavior remains in place and the full test suite/build now pass with S08 integrated. S09–S13 are not started. S05 initialization/due-date details and the S06 timeline range policy were confirmed by the user before implementation. These criteria summarize the PRD; confirm exact acceptance criteria references and add any needed details before each implementation.

| ID | Capability / requirements | Owner | Dependencies | Acceptance criteria summary | Status |
|---|---|---|---|---|---|
| S01 P0 | Warden authentication and runnable app foundation — NFR-05, ADR-003 | Hussain | Approved tree/libraries; dedicated Google SMTP account, 2-Step Verification and local App Password configured | Locally runnable on Windows and localhost only; one seeded account; salted password hash only; protected requests checked first; email reset link one-use and expires after 30 minutes; lock after five consecutive failures until reset; sign-in attempts recorded; no secrets committed. | Accepted by user on 25 November 2026 |
| S02 P0 | Resident records — FR-10, AC-10.1–10.2 | Hussain | S01; Room Management public confirmation interface | Create, find by unique Resident ID, update, assign/transfer only after Room Management confirms Room ID/capacity and Resident Management counts Active assignments; mark Departed; handle invalid input; preserve history; no hard delete. | Completed and accepted by user on 25 November 2026 |
| S03 P0 | Room master data and capacity confirmation — FR-11, AC-11.1–11.3, BR-03 | Hussain | S02 | Manage approved Room master data (Room ID/number, floor, capacity 4); expose a public Room existence/capacity confirmation; calculate Room Status from residents queried through Resident Management; keep it independent from Payment Status; record Room saves with append-only activity in one transaction. Resident assignment/transfer and the fifth-Active-Resident write guard remain owned by Resident Management and are not implemented in S03. | Accepted by the user on 25 November 2026 |
| S04 P0 | Room map/details — FR-04–05, AC-04.1–04.4, AC-05.1–05.4 | Hussain | S03 | Group rooms by floor; display calculated Occupied/Vacant status; vacant rooms grey; show required room/resident details, Join Date and Security Deposit; deposit remains separate from rent. | Accepted by user on 25 November 2026 |
| S05 P0 | Monthly payment record initialization and Mark as Paid — FR-09, FR-12, AC-09.1–09.3, AC-12.1, AC-12.3–12.5 | Zaid | S02 | On explicit initialization of the selected month, create/load Active Residents' Unpaid records using per-Resident rent entered on first initialization and carried forward on subsequent months; due date is the 7th. Require confirmation before marking an existing record Paid; record full rent and payment date; refuse duplicate marks. Mark as Paid has no amount input and no undo/correction flow. Payment Management alone writes Payment Records; initialization/mark changes and immutable activity records are transactional. | Implementation and verification complete; user review pending |
| S06 P0 | Payment timeline and due/grace/fee — FR-07–09, AC-07.1–07.4, AC-08.1–08.3 | Zaid | S05 | Dashboard and Search displays a selected Resident's read-only month blocks using Payment Management's public timeline query. Start at Join Date month; Active through current month; Departed uses last saved Payment Record month as a flagged unresolved cutoff if departure history is unavailable; show in-range missing months as Unpaid and omit future months. Payment Management alone calculates status, due date, seven-day grace, and PKR 500/day beginning on the eighth day after due date; Paid months have no fee. | Implementation and verification complete; user review pending |
| S07 P0 | Month selector/dashboard — FR-01–03, AC-01.1–01.3, AC-02.1–02.3, AC-03.1–03.3 | Hajra | S03, S05; approved metric formulas | Show selected-month recorded rent collected (Paid rent), outstanding dues (Unpaid rent plus applicable late fees as of today), Active Resident count, and Occupied/Vacant Room counts calculated from Active Residents; keep occupancy separate from payment figures; reconcile to owners’ data; read-only. | Implementation and verification complete; approved by the user on 26 November 2026 |
| S08 P0 | Resident ID search to payment history — FR-06–07, AC-06.1–06.3, AC-07.1–07.4 | Hajra | S06 | Exact Resident ID finds the correct Resident and Payment Management timeline through one authenticated read-only search route; unknown ID shows a clear no-match; preserve the S07 dashboard. | Implementation and verification complete; approved by the user on 26 November 2026 |
| S09 P1 | Visitor check-in/out — FR-14, AC-14.1–14.3, AC-14.7–14.8, BR-06 | Hajra | S02; exact schema previously approved by the user | Record name, purpose, existing Active Resident ID, check-in/out; store timestamps in UTC and display in Windows local time; reject unknown/Departed resident, duplicate active visitor+resident, and earlier-than-check-in checkout; retain input on failure; Visitor Log records each change in its immutable activity record. | Implementation and verification complete; approved by the user on 26 November 2026 |
| S10 P1 | Current visitors and history search — FR-14, AC-14.3–14.6 | Hajra | S09 | Show no-checkout records as active; historical search by date or Resident ID; show required fields; no added edit/delete. | Implementation and verification complete; approved by the user on 26 November 2026 |
| S11 P1 | Maintenance record/status — FR-15, AC-15.1–15.4, AC-15.7–15.8, BR-07 | Yusha | S03 | Create room issue with reporting date; accept only permitted statuses; require valid resolution date for Resolved; reopening to In Progress clears date; retain each change in the immutable Maintenance Tracking activity record. |
| S12 P1 | Room maintenance history — FR-15, AC-15.5–15.6 | Yusha | S11 | Show room history whether vacant or occupied; record belongs to Room; activity history not edited. |
| S13 P1 | Selected-month CSV — FR-16, AC-16.1–16.8, BR-08–09, CON-05–06 | Yusha | S05, S06; approved CSV settings | Download selected-month report with required resident fields, applicable fees, totals, month/export date/count; UTF-8 with BOM, comma-delimited and consistently quoted for Excel; export date `YYYY-MM-DD`; filename `hostel-rent-collection-YYYY-MM.csv`; complete within 2 seconds for 100 Residents; totals reconcile; no Payment Record mutation. |

### Four Copilot project chats and branches

One persistent chat per member; several clearly labeled slice loops can be kept within that chat. Record actual prompt/task and commit references in the workflow log.

- Hussain | Kickoff, Baseline, Residents & Rooms — S01–S04; branch Hussain
- Zaid | Payments & Timeline — S05–S06; branch Zaid
- Hajra | Dashboard, Search & Visitors — S07–S10; branch Hajra
- Yusha | Maintenance & CSV Export — S11–S13; branch Yusha

The team roster and matching branch names are Hussain, Zaid, Hajra, and Yusha. Hussain coordinates kickoff and the baseline setup; rebalance after S01 if needed. Do not ask Copilot to implement the whole product in one prompt or allow multiple members to edit the same branch simultaneously.

## 6. Implementation loop and quality gates

For every slice: select and trace to PRD IDs; load only relevant context; confirm criteria/checks; choose HITL or delegated mode and record why; ask Copilot to implement one slice; run and record actual functional, negative, and applicable EP/BVA checks; human review and Accept/Revise/Reject with reason; integrate accepted work; update plan and preserve next numbered version when the plan changes meaningfully.

Apply gates before coding (scope/criteria ready), after coding (functional and negative verification), before integration (architecture/constraints), before acceptance (regression/integration), and at final product review (main flows, promised scope, important edges and selected NFRs). An AI claim is not a test result; a member must run/check it.

## 7. Two-day working schedule

Day 1: kickoff; approvals recorded; configure the dedicated Gmail SMTP account locally; create GitHub main branch and four member branches; preserve D3 context; implement S01 and core dependent P0 slices; keep evidence current. Agree interfaces before parallel module work.

Day 2: finish P0 then P1 slices in dependency order; integrate accepted changes regularly; run regression and end-to-end flows; verify NFRs where practical; complete actual run instructions, logs, report and demo rehearsal. If time runs out, mark incomplete scope honestly and keep an integrated demonstrable core.

Two days is an aggressive target, not a claim that all slices will be complete. Implementation, integration, verification, documentation, and evidence are all required.

## 8. Plan history and current status

plan-v01 is the unchanged initial plan in plan-v01.md. plan-v02 expands the code tree and makes immutable activity-record checks explicit for each data-changing slice. plan-v03 records the member names and matching branch names. plan-v04 preserves the pre-approval plan. plan-v05 records the approved platform/access mode, folder tree, exact dependencies, Gmail SMTP choice, demo-data boundary, and S07/S09/S13 baselines from kickoff. plan-v06 preserves the plan immediately before S01 implementation. plan-v07 records S01 implementation and user-reported verification before formal review. plan-v08 preserves the plan after the user's S01 acceptance and before S02. plan-v09 records the user-approved Resident schema and narrowed S02 scope. plan-v10 records the user's acceptance of the bounded S02 scope. plan-v11 records the separately approved Room schema and S03 implementation/verification. plan-v12 records S03's user acceptance. plan-v13 records the user's request to implement the deferred S02 integration and was preserved before the subsequent update. plan-v14 records the user's acceptance of the completed S02 slice. plan-v15 records S04 implementation and verification and is preserved as the pre-acceptance plan. plan-v16 records the user's acceptance of S04 and the pre-S05 plan state. plan-v17 updates the living plan with S05 implementation/verification status and the user's confirmed monthly initialization, rent carry-forward, and due-date decisions; S05 user acceptance remains pending. plan-v18 records S06 implementation/verification and the user's approved timeline range, missing-month, and departed-cutoff fallback behavior; S06 user acceptance remains pending. plan-v19 preserves the pre-S07 plan state. plan-v20 preserves the inner plan immediately before S08. plan-v21 records S08 implementation and verification, the initial fixture failures and their corrections, final 64/64 test result and successful Vite production build; user review remains pending and the pre-S09 plan is preserved in plan-v21.md. plan-v22 preserves the pre-S10 plan after S09 implementation and verification. S07, S08, S09 and S10 are approved by the user; S11–S13 remain incomplete. OQ-16 client confirmation and other selected assumptions remain pending. Do not fill evidence with invented activity.

