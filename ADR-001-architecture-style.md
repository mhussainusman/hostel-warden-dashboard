# ADR-001: Architectural Style: Modular Monolith with Layered Components

| Field | Value |
|---|---|
| **Status** | Accepted |
| **Date** | 10 November 2026 |
| **Owner** | Member 1 |
| **Related ADRs** | ADR-002 (data persistence), ADR-003 (authentication and security boundary), ADR-004 (codebase structure and conventions) |
| **PRD references** | FR-01 to FR-16, NFR-01 to NFR-06, BR-01 to BR-09, CON-01 to CON-06, OQ-10, OQ-16 |
| **Used in** | `architecture.md` Sections 1, 2 and 3 |

## 1. Context

The Hostel Management System serves one primary user, the **Warden**, for about **80 to 100 Residents** (PRD §1.2). The PRD defines three groups of capability:

- **Baseline (Deliverable 2):** Smart Warden Dashboard, Room Map, Resident search by Resident ID, Payment Timeline with a 7-day grace period and a late fee of 500 per day (FR-01 to FR-12).
- **TA-requested additions (Deliverable 3):** Visitor Log (FR-14), Room Maintenance Records (FR-15), Monthly Rent Collection Report as CSV (FR-16).
- **Rules that shape the structure:**
  - Room Status and Payment Status must stay separate (BR-03, NFR-04).
  - Every view must show consistent information after a save (NFR-03, EC-09, EC-15).
  - The CSV export must never modify Payment Records (BR-08, CON-06).
  - Google Sheets architecture is excluded (CON-03).

The PRD also carries many open questions (OQ-01 to OQ-21), such as the late-fee start boundary, security deposit treatment, how payment records enter the system, the login method and CSV details. The architecture must accommodate the answers to these questions without requiring a complete redesign.

The project is built with an AI coding agent. Component boundaries must therefore be explicit enough for the agent to follow and for humans to detect inconsistencies.

## 2. Decision Drivers

| # | Driver | PRD source |
|---|---|---|
| D1 | Consistent data across dashboard, search, timeline and export | NFR-03, EC-09, EC-15 |
| D2 | Hard separation of Room Status from Payment Status | BR-03, NFR-04 |
| D3 | Results within 2.0 seconds for about 80 to 100 Residents | NFR-01 |
| D4 | Read-only export that cannot alter Payment Records | BR-08, CON-06, AC-16.5 |
| D5 | Open decisions should be handled within their owning components, with cross-component effects documented | OQ-01 to OQ-21 |
| D6 | New TA features must be addable without unnecessarily changing existing components | FR-14, FR-15, FR-16 |
| D7 | Small team, short timeline, one user, no stated need to scale | PRD §1.2, §5 |
| D8 | Boundaries must be clear, checkable and readable by an AI agent | Deliverable 3 brief |
| D9 | Security and access rules are not yet fully approved | NFR-05, OQ-16 |

## 3. Options Considered

**Option A — Single-layer application with no boundaries.**

Screens, logic and data access are mixed in one codebase.

- (+) Fastest to start.
- (–) Dashboard, search and export would share logic informally. There is a high risk of mixing Room Status and Payment Status (D2). The AI agent has no clear boundaries to respect (D8). Each new feature could affect several unrelated parts of the system (D6).

**Option B — Plain layered application (screens, services, data), organised by technical layer.**

- (+) Familiar structure and one deployment.
- (–) Organised by technical layer rather than business area, so requirements share common service and data folders. Data ownership per business area is less clear (D2, D5). Each new TA feature would require changes across multiple layers.

**Option C — Modular monolith with layered components (chosen).**

One deployable application divided into business components. Each component owns its logic and data and exposes a small public interface. Components may communicate with each other only through those interfaces.

- (+) One deployment and one data store fit the scale (D7). Components communicate within the same application, avoiding network hops and supporting the 2.0-second target (D3).
- (+) Component ownership of data supports the separation of Room Status and Payment Status (D2) and the read-only export requirement (D4).
- (+) Each TA-requested feature has a clear component responsible for it (D6).
- (+) Open questions can be handled by their primary owning components. Any effects on other components can be documented through the relevant interfaces (D5).
- (+) Boundaries are explicit in the project structure and can be checked through manual review, with automated dependency checks available as an optional improvement (D8).
- (–) Boundaries are enforced through project structure, rules and team discipline rather than separate network processes.

**Option D — Microservices.**

A separate deployable service per business area, each with its own database.

- (+) Strong isolation between services.
- (–) Far beyond the needs of one Warden and about 100 Residents (D7). Adds network delay, distributed consistency problems and operating cost. It works against NFR-03, which requires every view to show updates consistently.

**Option E — Google Sheets or spreadsheet-based system.**

- Rejected: CON-03 excludes it, and it recreates the original problem of scattered records (PRD §1.2).

**Option F — Serverless or backend-as-a-service functions.**

- (–) Consistency and read-only guarantees are harder to prove. It adds a vendor dependency and ties the system to a platform while OQ-16 is still open.

## 4. Decision Matrix

Scores run from 1 (poor) to 5 (strong). Weights show each driver's importance to the PRD. Weighted total = sum of (weight × score); the maximum is 170.

The weights reflect the team's judgement about the relative importance of each driver for this project. They are comparative decision values, not measured performance results.

| Driver (weight) | A: Single-layer | B: Layered | **C: Modular monolith** | D: Microservices | F: Serverless |
|---|---:|---:|---:|---:|---:|
| D1 Consistency (5) | 3 | 4 | **5** | 2 | 2 |
| D2 Room Status / Payment Status separation (5) | 1 | 3 | **5** | 5 | 3 |
| D3 Performance (4) | 4 | 4 | **5** | 2 | 3 |
| D4 Read-only export (4) | 2 | 3 | **5** | 4 | 3 |
| D5 Open-question isolation (4) | 1 | 2 | **5** | 5 | 3 |
| D6 Extensibility for TA features (3) | 1 | 2 | **5** | 5 | 4 |
| D7 Simplicity for team and scale (5) | 5 | 5 | **4** | 1 | 3 |
| D8 Boundaries readable by AI agent (4) | 1 | 2 | **5** | 4 | 2 |
| **Weighted total (max 170)** | **80** | **110** | **165** | **115** | **96** |

| Rank | Option | Total |
|---|---|---:|
| 1 | **C — Modular monolith** | **165** |
| 2 | D — Microservices | 115 |
| 3 | B — Layered | 110 |
| 4 | F — Serverless | 96 |
| 5 | A — Single-layer | 80 |
| — | E — Google Sheets | Excluded (CON-03) |

D9 (security) is not scored. NFR-05 is not yet an approved requirement, so no option can be fairly rated against it. It is handled in ADR-003.

## 5. Decision

**We adopt a modular monolith: one deployable application, divided into business components. Each component is internally layered (screen, application logic, business rules, data access; Dashboard and Search and Report Export keep only screens and application logic). Components communicate with each other only through declared public interfaces.**

### 5.1 Component Set

These eight names are binding across `architecture.md`, all ADRs and `AGENTS.md`. They were agreed at the team meeting and must be used consistently.

| Component | Responsibility | PRD requirements |
|---|---|---|
| **Authentication** | Checks the Warden's identity before system access and manages login credentials and sessions. | NFR-05 |
| **Resident Management** | Resident master data, unique Resident ID, profile, assigned Room ID, Join Date, Security Deposit and Resident Status. | FR-10 |
| **Room Management** | Room master data (including the 4-bed capacity), floor grouping, Room Status (Occupied or Vacant, worked out when asked), room map and room details. | FR-04, FR-05, FR-11 |
| **Payment Management** | Payment Records, due date, grace period, late fee and Payment Status (Paid or Unpaid). It records payments only through its own Mark as Paid screen. | FR-08, FR-09, FR-12 |
| **Visitor Log** | Visitor Records, check-in and check-out, currently checked-in visitors and visit history search. | FR-14 |
| **Maintenance Tracking** | Maintenance Records, Maintenance Status, resolution date and room maintenance history. | FR-15 |
| **Dashboard and Search** | Read-only hostel overview, month selector, summary cards, Resident ID search and Payment Timeline. | FR-01, FR-02, FR-03, FR-06, FR-07 |
| **Report Export** | Read-only Monthly Rent Collection Report as a CSV file. | FR-16 |

The Data Store and database access method are decided in ADR-002. Authentication and its security rules are further defined in ADR-003. The project structure and naming conventions are defined in ADR-004.

### 5.2 Structural Rules

1. **R1 — Single source of truth.** Each kind of data has exactly one owning component. Only the owner writes it.

2. **R2 — Public interfaces only.** A component may call another only through its public interface. It may never read or write another component's tables or internal files.

3. **R3 — Room Status is not Payment Status.** Room Management owns Room Status. Payment Management owns Payment Status. Neither may derive or change the other's status. Room Management may only ask Payment Management for Payment Status (conversation 6) so that a screen can show it beside Room Status. Screens that show both place them side by side without merging them.

4. **R4 — Read-side components are read-only.** Dashboard and Search and Report Export have no write path to any data.

5. **R5 — Business rules live in the owner's business-rule layer.** The grace period, late fee, full-payment and one-payment-per-month rules (BR-01, BR-02, BR-04) exist only in Payment Management. Screens, Dashboard and Search and Report Export use the owning component's interface and never repeat these rules.

6. **R6 — Dependencies follow only the allowed conversations, and every conversation is a question.** Components may communicate only in the directions listed below. No other component-to-component conversation is allowed. Two conditions apply to every listed conversation:

   - **Questions only.** Each conversation is a read-only question or existence check. The asking component never changes the answering component's data.
   - **No chains.** The answering component answers from its own data. It must not call another component in order to answer, so a question can never trigger a chain of calls.

   Because of these two conditions, a two-way pair of conversations is safe and is **explicitly allowed**: **Room Management ↔ Resident Management** (conversations 5 and 7). Longer loops on paper, such as Room Management → Payment Management → Resident Management → Room Management (conversations 6, 8 and 7), are safe for the same reason: every answer comes from the answering component's own data. So the rule is "no call chains", not "no loops". Resident Management and Room Management are the only pair that asks each other directly. Any new conversation that changes another component's data, or that makes an answering component call a third component, is forbidden and needs human approval.

   **One exception to "no chains":** when Room Management answers a question about Room Status or occupancy (conversation 4, or its own screens), it may ask Resident Management for the Active Residents assigned to the room (conversation 5). This is needed because Room Status is worked out from those Residents (A-ARCH-04). Resident Management answers from its own data and must not call back. Answering conversation 7 (a Room ID check) never needs this call.

   - **1. Authentication:** Checks every request from the Warden before it reaches any other component.
   - **2. Dashboard and Search → Resident Management:** Requests Resident information by Resident ID and Resident lists for dashboard summary cards.
   - **3. Dashboard and Search → Payment Management:** Requests Payment Records for the Payment Timeline and Payment Status and totals for dashboard summary cards.
   - **4. Dashboard and Search → Room Management:** Requests room information and occupancy for the overview.
   - **5. Room Management → Resident Management:** Requests Resident details for a selected room, such as Join Date and Security Deposit, and the Active Residents assigned to a room so that Room Status can be worked out.
   - **6. Room Management → Payment Management:** Requests Payment Status for Residents in a selected room.
   - **7. Resident Management → Room Management:** Checks whether a Room ID exists and asks for its capacity (4 beds) before assigning or transferring a Resident. Resident Management compares the capacity with its own count of Active Residents.
   - **8. Payment Management → Resident Management:** Checks whether a Resident ID exists before saving a Payment Record, and asks which Resident IDs are Active so that a month's Unpaid records can be created.
   - **9. Visitor Log → Resident Management:** Checks whether a Resident ID exists and belongs to an Active Resident before saving a Visitor Record.
   - **10. Maintenance Tracking → Room Management:** Checks whether a room number exists before saving a Maintenance Record.
   - **11. Report Export → Resident Management:** Requests Resident ID and resident information for each CSV row.
   - **12. Report Export → Room Management:** Requests the room number for each CSV row.
   - **13. Report Export → Payment Management:** Requests Payment Status, late fees, totals and monthly rent amount for each Resident, as of the export date.

7. **R7 — Open questions have a primary owner.** Each PRD open question must have a primary owning component. If its answer affects another component, that cross-component effect must be documented and handled through the allowed public interface. Until resolved, the owning component must keep the relevant assumption within its responsibility and identify it as an assumption.

### Data Access Layer Clarification

Each component owns its own data and controls changes to that data. Its own data access part handles the database operations required by that component. All component-level data access parts collectively form the **Data Access Layer** described in ADR-002 and ADR-004.

Only these data access parts may touch the database. A component must never use another component's data access part or access another component's tables directly.

## 6. Consequences

**Positive**

- Fits the real scale. One deployment, low latency and no unnecessary operating overhead (NFR-01).
- Consistency is simpler to maintain: one application, one data store and one owner per kind of data (NFR-03).
- R3 and R4 turn NFR-04 and BR-08 into structural properties that can be checked.
- Each TA addition has a clear home, and future additions can follow the same pattern.
- The AI agent gets component names, ownership and dependency rules it can follow, while reviewers can check whether the implementation follows them.
- Open questions can be handled by their primary owning components without hiding cross-component effects.

**Negative or risky**

- Boundaries rely on project structure, rules and team discipline. The chosen programming language and framework do not automatically enforce all component boundaries. **Mitigation:** ADR-004 defines the project structure to mirror the eight components, and the team checks the proposed structure through manual review. Automated dependency checks may be added as an optional improvement.
- Room Management and Resident Management ask each other questions (conversations 5 and 7). This is allowed because both are read-only and answered from the component's own data (R6). It must be watched in review so it never grows into a call chain or a write.
- One deployable unit means one failure can affect the whole system. **Accepted:** the system serves one Warden, has a small expected scale, and no availability target is approved (OQ-10).
- If the client later needs multiple hostels or portals, components could potentially be extracted into services along the same boundaries, at some cost.

## 7. Dependencies on Other Decisions

| Item | Decided by | Note |
|---|---|---|
| Database type, access method and schema ownership | ADR-002 (Member 2) | Must keep one owner per kind of data (R1). Each component has its own data access part, and these parts collectively form the Data Access Layer. |
| Login, sessions and roles | ADR-003 (Member 3) | NFR-05 and OQ-16 are open; the authentication design must be treated according to ADR-003. |
| Folder layout and naming | ADR-004 (Member 4) | Must mirror the eight components in §5.1, with one public entry point per component. |
| Programming language and UI framework | Team decision, recorded in ADR-004 | JavaScript, Node.js backend and React front end are proposed, but must be confirmed under OQ-16. The architectural style does not depend on this choice. Libraries are handled under ADR-004 point 9: the AI proposes the libraries it needs and the team approves each one. |

## 8. Assumptions

- **A-ARCH-01:** The system is a single-Warden, web-based application. JavaScript, a Node.js backend and a React front end are the proposed technology choices. *Reason:* the dashboard has a month selector, clickable summary cards and a room map (FR-01 to FR-04), and the team prefers this stack. **The platform and technology choice remain subject to confirmation under OQ-16.** If this stack is confirmed, the Node.js server and built React front end will be deployed together as one unit, keeping the system a single deployable application.
- **A-ARCH-02:** One installation serves one hostel. No multi-hostel support.
- **A-ARCH-03:** Two Wardens editing the same record at once (EC-20) is not designed for in the first version and remains open.
- **A-ARCH-04:** Room Status is not stored. Room Management works it out when asked: a room is Occupied when at least one Active Resident is assigned to it, otherwise Vacant (PRD FR-11, which closes OQ-05 and OQ-06). To do this, Room Management asks Resident Management (conversation 5), which is the one allowed exception to "no chains" in R6. Because Room Status is calculated, no component ever changes it, so Resident Management never needs to write to Room Management.
- **A-ARCH-05:** Payments are recorded only by a Mark as Paid action on Payment Management's own screen (PRD FR-12, which closes OQ-11). The screen belongs to Payment Management, not to Dashboard and Search, so R4 still holds and no new conversation is added. Dashboard and Search and Report Export never record or change a payment.

## 9. How the Decision Is Verified

| Check | Method |
|---|---|
| R2 and R6 respected | Review the proposed project structure and component dependencies against the allowed conversations in §5.2 and the checks in ADR-004 and `AGENTS.md`. Automated dependency checking may be used as an optional improvement. |
| R6 questions only, no chains | Review: every cross-component call is a read or existence check, and no component calls a third component to answer a question. |
| R3 separation | Test: change Room Status and confirm Payment Status stays the same (NFR-04 verification). |
| R4 read-only | Test: run the export and open the dashboard, then compare Payment Records before and after. They must be identical (AC-16.5). |
| R5 single rule location | Code review: confirm that no grace-period, late-fee, full-payment or one-payment-per-month business logic exists outside Payment Management. |
| Data ownership and access | Review component data access parts and confirm that no component accesses another component's tables directly. |
| Performance | Measure dashboard loading and Resident ID search with about 100 Residents (NFR-01). |

## 10. Revisit Triggers

Revisit this ADR if:

- The client requires multiple hostels or portals.
- The platform decision under OQ-16 changes so that the system cannot run as one deployable application.
- Measured performance misses NFR-01 and cannot be fixed inside the monolith.
- The team changes the agreed component set or finds that the current boundaries cannot support the required features.
