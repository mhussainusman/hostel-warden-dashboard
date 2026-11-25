# Workflow Evidence Log

Record actual slice-by-slice AI-native work as it happens. Do not invent prompts, results, decisions, tests, or integrations. Add a row per slice/loop and retain meaningful revisions/failures.

| Slice ID/name | PRD requirements/ACs | Owner | Criteria confirmed | HITL/AFK + reason | AI chat/task | Context loaded | Revision/issue | Check type + actual input | Expected result | Actual result | Pass/fail | Human decision + reason | Plan version | Commit/integration |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| S01 | NFR-05, ADR-003 | Hussain | S01 scope and approved localhost setup confirmed | HITL; schema approval gate required, and the user later reported local checks complete | Current Copilot session; no external task reference recorded | AGENTS.md; PRD NFR-05; Architecture Authentication; ADR-001–004; plan-v06; decisions-assumptions.md | Paused before schema creation for human approval; implemented only the approved Authentication schema and S01 scope | `npm.cmd test` with synthetic fixtures; `npm.cmd run build`; user reports approved-runtime tests, reset-email checks, and app run passed; exact external commands/output not supplied | Automated checks cover password hashing, five-failure lockout, attempt recording, reset expiry/single use, unauthenticated API access, session persistence, sign-out; production frontend build succeeds | Agent environment: 5/5 tests and build passed on Node 24.18.0/npm 11.16.0. User reports approved-runtime checks, authentication/reset checks, and local app run succeeded | Pass in agent environment; user-reported pass on approved setup | Accepted by user on 25 November 2026 after reporting all checks passed | plan-v08 | No commit; current branch main |
| S02 | FR-10, AC-10.1–10.2 | Hussain | User approved the minimal Resident schema and reduced current scope to operations not requiring the Room Management check | HITL; approval gate required for new schema and unavailable Room Management production interface | Current Copilot session; no external task reference recorded | AGENTS.md; PRD FR-10, AC-10.1–10.2; Architecture.md §§6.1 and 7.1; ADR-001–004; plan-v08; decisions-assumptions.md; S01 implementation | Transfer and room assignment are explicitly refused until Room Management exposes a production Room ID/capacity check; no Resident history deletion is implemented | `node --test resident-management/application-logic/resident-service.test.js` (6 tests); `npm.cmd test` (11 tests); `npm.cmd run build`; `git diff --check` | Create/find and duplicate ID; update/activity; transfer/assignment refusal; departure retention; invalid input and atomic rollback; protected API; production frontend build | Focused tests 6/6 passed; full suite 11/11 passed; production build succeeded; diff check exited 0 with line-ending warnings only | Pass for implemented bounded scope; transfer remains incomplete | User accepted the implemented bounded S02 scope on 25 November 2026; assignment/transfer remain deferred pending Room Management's production interface | plan-v10 | No commit; current branch main |
| S02 follow-up — Room assignment/transfer | FR-10, AC-10.1–10.2; FR-11, AC-11.3 | Hussain | User asked to implement the deferred integration after S03 exposed the production Room ID/capacity interface | HITL; use only the approved Room/Resident public interfaces and previously approved Resident schema | Current Copilot session; no external task reference recorded | AGENTS.md; PRD FR-10/11; Architecture.md §§6.1 and 7.1, Conversation 7; ADR-001–004; plan-v12; accepted S03 public interface | Added optional Room assignment during Resident creation and an assign/transfer action. Room ID/capacity is confirmed through Room Management's public interface; Active assignment count comes from Resident Management's own data; updates and activity are transactional. Room Management remains unchanged. | `npm.cmd test` (21 tests); `npm.cmd run build`; `git diff --check` | Confirm room before assignment; reject unknown/full room; allow up to four Active Residents; exclude Departed Residents; transfer between Rooms; preserve old assignment on failed transfer; activity rollback; Authentication-first API; build | Full suite 21/21 passed; production build succeeded; diff check exited 0 with line-ending warnings only. Node.js v26.13.1, npm 11.20.0. | Pass in current environment | User approved and accepted S02 on 25 November 2026 | plan-v14 | No commit; current branch main |
| S03 | FR-11, AC-11.1–11.3, BR-03 | Hussain | User approved the exact minimal Room schema before implementation; assignment/transfer remain outside Room Management | HITL; schema gate required prior approval and was obtained | Current Copilot session; no external task reference recorded | AGENTS.md; PRD FR-11, AC-11.1–11.3, BR-03; Architecture.md §§5, 6.1, 7.1 (Conversations 5 and 7); ADR-001–004; plan-v11; decisions-assumptions.md; existing Room/Resident public interfaces | Implemented Room CRUD for approved fields, fixed-capacity confirmation interface, calculated Room Status via Resident Management’s public residents-by-Room query, authenticated routes and screen. Resident assignment/transfer remains deferred; no Room Status column or Resident write path. | `node --test room-management/application-logic/room-service.test.js` (6 tests); `npm.cmd test` (17 tests); `npm.cmd run build`; `git diff --check` | Room create/update, capacity 4 and boundary confirmation, floor data, occupancy changes from Active Residents, activity append-only behavior, create/update transactional rollback, invalid/duplicate/missing data, unauthenticated route denial, production build | Focused tests 6/6 passed; full suite 17/17 passed; Vite production build succeeded; diff check exited 0. Node.js v26.13.1, npm 11.20.0. | Pass in current environment | Approved and accepted by the user on 25 November 2026 | plan-v12 | No commit; current branch main |
| S04 | | | | | | | | | | | | | | |
| S05 | | | | | | | | | | | | | | |
| S06 | | | | | | | | | | | | | | |
| S07 | | | | | | | | | | | | | | |
| S08 | | | | | | | | | | | | | | |
| S09 | | | | | | | | | | | | | | |
| S10 | | | | | | | | | | | | | | |
| S11 | | | | | | | | | | | | | | |
| S12 | | | | | | | | | | | | | | |
| S13 | | | | | | | | | | | | | | |

## Plan/context change history

| Date | Plan version | Change/artefact | Reason/evidence | Approved by |
|---|---|---|---|---|
| 25 Nov 2026 | plan-v02 | Expanded the proposed tree and made immutable activity-record checks explicit | Cross-check against AGENTS.md and Architecture.md/ADRs; no implementation or test result | Pending team review |
| 25 Nov 2026 | plan-v07 | Recorded S01 implementation and verification status; preserved prior plan as plan-v06.md | User reports approved-runtime testing, authentication/reset checks, and local app run passed; formal acceptance remains pending | User-reported verification |
| 25 Nov 2026 | plan-v08 | Recorded the user's explicit acceptance of S01 | User stated the approved-runtime tests, checks, and local app run passed and accepted the slice | User |
| 25 Nov 2026 | plan-v10 | Recorded acceptance of the bounded S02 scope; preserved plan-v09.md | User stated the current S02 implementation is approved; assignment/transfer remain deferred pending S03's production interface | User |
| 25 Nov 2026 | plan-v11 | Preserved plan-v10.md; recorded Room schema approval and S03 implementation/verification | User approved the exact minimal Room-owned schema before implementation; focused/full tests and production build passed. S03 review remains pending. | User (schema only; S03 review pending) |
| 25 Nov 2026 | plan-v12 | Preserved plan-v11.md; recorded S03 human approval and acceptance | User stated S03 was approved and accepted | User |
| 25 Nov 2026 | plan-v13 | Preserved plan-v12.md; recorded S02 Room assignment/transfer integration | User requested implementation after the Room Management public interface became available; 21 tests and production build passed | User instruction; implementation review pending |
| 25 Nov 2026 | plan-v14 | Preserved plan-v13.md; recorded S02 completion and acceptance | User stated Slice 2 is completed and approved | User |

## Final integration checks

| Flow/check | Requirements | Environment/data | Expected | Actual | Pass/fail | Evidence | Reviewer |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

For checks not run, leave results blank and label them not run.



