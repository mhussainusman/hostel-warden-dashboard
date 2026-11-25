# Decisions and Assumptions Register

Purpose: Record team decisions separately; leave validated D3 context files unchanged. These are working team decisions/assumptions, not client-confirmed facts.
Last updated: 25 November 2026. S01 accepted after user review.

| ID | Decision / assumption | Status/source | Affected requirements / follow-up |
|---|---|---|---|
| DEC-01 | React + Node.js + one SQLite database as a localhost-only app on one Windows computer. | Team-approved; client confirmation under OQ-16 remains pending. | PRD OQ-16, NFR-01–06; ADR-001/004. No LAN binding for the demo. |
| DEC-02 | Seed one Warden account; salted bcrypt or Argon2 hash only. Use a dedicated Google account for SMTP and as the Warden reset recipient; enable 2-Step Verification and use a locally stored App Password. | Team-approved demo setup; user reports local setup and checks complete on 25 November 2026. | NFR-05; ADR-003. Never commit or share the App Password; SMTP is `smtp.gmail.com:587` with STARTTLS, or port 465 with TLS. |
| DEC-03 | Keep PRD/ADR password reset and lockout: one-use email link expires in 30 minutes; lock after five failed attempts until reset. | Team-selected approved PRD/ADR rules; user reports authentication/reset checks complete and accepted S01 on 25 November 2026. | NFR-05; ADR-003; AGENTS.md §§5,7. |
| DEC-04 | Use synthetic demo data only: 100 Residents across 25 four-bed Rooms; this is a test dataset, not a claim about actual hostel capacity. | Team-approved demo assumption; real bed count remains unresolved. | OQ-15, FR-04, FR-11, NFR-01. |
| DEC-05 | Dashboard: selected month’s collected rent (Paid rent sum), outstanding dues (Unpaid rent plus applicable late fees as of today), Active Resident count, and Occupied/Vacant Room counts calculated from Active Residents. Keep room and payment metrics separate. | Team-approved baseline; client confirmation pending. | OQ-08, FR-01–03; occupancy is read-only and derived by Room Management. |
| DEC-06 | Visitor Log requires existing Active Resident ID and follows PRD validation, duplicate active check-in, check-in/out, and history rules; no extra edit/delete. Store timestamps in UTC and display in Windows local time. | Team-approved baseline; client confirmation pending. | FR-14, BR-06, OQ-18. |
| DEC-07 | CSV: selected month, required FR-16 fields/totals, header, comma delimiter, consistent quoting, UTF-8 with BOM, Microsoft Excel target, `YYYY-MM-DD` export date, filename `hostel-rent-collection-YYYY-MM.csv`, and 2-second target for 100 Residents; read-only. | Team-approved baseline; client confirmation pending. | FR-16, BR-08/09, CON-05/06, OQ-21, NFR-06. |
| DEC-08 | Confirm before Mark as Paid. No edit/undo workflow for Paid records in the demo; document the OQ-22 limitation and use synthetic data only. | Team-approved demo limitation; not for live financial recordkeeping. | FR-12, OQ-22, BR-02/04. A correction workflow needs a separate approved requirements/ADR change. |
| DEC-09 | Demo backup: manually create a SQLite-consistent copy before and after demo work, outside the repository. Production backup policy remains undecided. | Team-approved demo-only approach. | PRD OQ-10; decide a production policy before real use. |
| DEC-10 | Exact source tree and dependency pins are approved as recorded in plan.md. Runtime Node.js 26.13.1/npm 11.20.0; React/React DOM 19.3.1, Express 5.3.0, express-session 1.19.0, better-sqlite3 13.2.0, bcryptjs 3.0.3, Nodemailer 10.6.1, Vite 8.3.8, @vitejs/plugin-react 6.3.0. | Team-approved before implementation; user reports tests on the approved runtime passed. The coding environment's own install/tests used Node.js 24.18.0/npm 11.16.0. | AGENTS.md §6–7; ADR-004 §3. Ensure persistent sessions use the one app SQLite database; note better-sqlite3 native Windows build and path-space risks. |
| DEC-11 | Every remaining assumption names reason, affected requirements and owner; incomplete features marked incomplete. | Team working rule. | Plan and evidence/report. |
| DEC-12 | S02 Resident schema: `residents` with `resident_id`, `full_name`, nullable `room_id`, `join_date`, `security_deposit`, and `status` constrained to Active/Departed; append-only `resident_activity` with `activity_id`, `resident_id`, `action`, and `recorded_at`. | User-approved on 25 November 2026 for S02. `Full Name` is the only profile field; no other personal fields are added. | PRD FR-10, AC-10.1–10.2; Architecture.md §6.1; ADR-002. |
| DEC-13 | Until Room Management exposes a production public Room ID/capacity confirmation, S02 may implement only non-room-dependent Resident operations. Assignment and transfer are explicitly unavailable and must not bypass or simulate Room Management in production. | User-approved scope reduction on 25 November 2026. | Architecture.md §7.1, Conversation 7; PRD FR-10/11. Complete transfer after the production Room Management interface exists. |
| DEC-14 | The user accepts the implemented non-room-dependent S02 scope; this does not accept or complete S02 assignment/transfer. | User decision on 25 November 2026. | S02 remains incomplete for transfer until Room Management's production public interface is available. |

## Conflict disposition

The suggestion to skip password reset conflicts with PRD NFR-05, accepted ADR-003, and AGENTS.md security rules. The team selected the approved behavior (DEC-03); D3 documents are preserved. The user reports Gmail setup, reset-email checks, lockout checks, and the local app run are complete, and accepted S01 on 25 November 2026.

## Other reviewed constraints

- Preserve the eight components, ownership, allowed interfaces, read-only Dashboard/Search and Report Export, Payment Management-only payment writes, and calculated Room Status.
- AGENTS.md §6 requires approval of the full source tree before any code; the tree in plan.md is approved.
- AGENTS.md §7.9 requires approval of proposed libraries; the exact pins in plan.md are approved.
- PRD OQ-09 / Architecture.md §3.7 specify atomic saves, clear failure feedback, retained form input for retry, and only successfully saved data.
- Keep other unanswered PRD OQs visible in plan.md; do not silently close them. OQ-16 client confirmation and OQ-10 production backup policy remain open.
