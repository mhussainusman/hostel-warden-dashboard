# ADR-002: Data Persistence

**Status:** Accepted
**Date:** 10 November 2026
**Owner:** Member 2
**Related:** PRD.md (v1.1), architecture.md Sections 4 and 5, ADR-001 (architecture style), ADR-003 (authentication and security boundary), ADR-004 (project structure)

---

## 1. Context

The Hostel Management System must keep Residents, Rooms, Payment Records, Visitor Records and Maintenance Records, and show them consistently across the dashboard, room map, resident search, visitor log, maintenance history and the monthly CSV export. It must also keep the data that ADR-003 needs: the Warden's login details and the activity records. We need to decide where and how this data is stored, and which part of the system may touch it.

The requirements that drive this decision:

| Driver | Source | Why it matters for storage |
| --- | --- | --- |
| Results within 2.0 s for ~80 to 100 residents | NFR-01 | Storage must answer dashboard and Resident ID search queries quickly |
| All views show a saved update immediately | NFR-03, EC-09, FR-10, FR-11 | Every view must read the same data; no stale copies |
| Room Status and Payment Status stay separate | NFR-04, BR-03 | Occupancy and payment data must not affect each other |
| CSV export never changes payment records | BR-08, CON-06 | The export must have no write path |
| No Google Sheets | CON-03 | Rules out the spreadsheet-as-database option |
| Behaviour when a save or sync fails is undecided | OQ-09, OQ-14 | Saves must be safe so a failure never leaves half-saved data |
| Maintenance history belongs to the room | BR-07 | Maintenance data is keyed to Room, not Resident |
| Payments are recorded by a Mark as Paid action in Payment Management's own screen | FR-12 (closes OQ-11) | Only Payment Management writes Payment Records; no other component may |
| Only the signed-in Warden may use the system; passwords never stored in readable form | NFR-05, ADR-003 | The Warden's login details must be stored, and the password only as a salted hash |
| Every change and every sign-in is recorded; records are never edited | ADR-003 | Each component needs its own activity record in the same store |
| Backup policy, platform and login undecided | OQ-10, OQ-16, NFR-05 | Decision must stay valid whichever way these resolve |

## 2. Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **SQLite (single file, server-side)** | One copy of the data; transactions give safe saves; no database server to run; ample speed for ~100 residents; easy to back up (copy one file) | One writer at a time; tied to one server; limited scaling | **Selected** |
| Google Sheets | Familiar to the client | Excluded by CON-03 | Rejected |
| Excel or CSV files as the database | Familiar | No safe saves or consistency; easy to corrupt; recreates the "scattered records" problem | Rejected |
| JSON files | Simple to start | No transactions or querying; slow and error-prone as data grows | Rejected |
| NoSQL (e.g. MongoDB) | Flexible structure | Our data is relational (a Resident has many monthly Payment Records); needs a database server | Rejected |
| PostgreSQL or MySQL | Strong, scalable, many concurrent users | Needs a database server and administration; over-engineered for one warden and ~100 residents | Rejected |
| Browser storage | No server needed | Data would differ between devices; no single source of truth | Rejected |

## 3. Decision

1. The system stores all data in **one relational database: SQLite, a single file on the server**, which is the single source of truth. It holds the hostel data (Residents, Rooms, Payment Records, Visitor Records, Maintenance Records) and the data required by ADR-003 (point 8).
2. **Only the data access parts of the components may read from or write to the database.** Together these parts are the Data Access Layer (ADR-004). Each part touches only its own component's tables. Screens, application logic and business rules never touch the database.
3. **Each component owns its own data, including its own activity record** (see architecture.md Section 5). Other components ask the owner through its interface.
4. **Room Status and Payment Status are kept completely separate**, with no link from one to the other. Payment Status is stored with the Payment Records. Room Status is worked out and not stored (point 5).
5. **Calculated values are never stored:** the late fee, the currently checked-in visitor list, the report totals and Room Status (Occupied when at least one Active Resident is assigned to the room, otherwise Vacant) are calculated when needed.
6. **Report Export and Dashboard and Search are read-only and never touch the database.** They ask the owning components for data through their interfaces and have no write path.
7. **A failed save changes nothing:** each save is one transaction, the warden sees a clear error, entered data stays on the form, and views only show saved data.
8. **Login and activity data (from ADR-003):**
   - Authentication owns the Warden's email address, the password hash (a salted bcrypt or Argon2 hash, never readable text), the wrong-password count and lock state, the password reset link details (works once, expires after 30 minutes) and the sign-in activity record, including failed attempts.
   - Resident Management, Room Management, Payment Management, Visitor Log and Maintenance Tracking each own their own activity record.
   - Activity records are never edited. The Warden may delete activity records older than 12 months, and every deletion leaves a note without keeping the deleted contents.
   - Dashboard and Search and Report Export keep no activity record.

## 4. Rationale

- **One copy of the data** means every view agrees (NFR-03, EC-09). FR-10 and FR-11 mention "automatic syncing" without saying what syncs with what; with one store there is nothing to sync.
- **Transactions** make saves all-or-nothing, which gives a safe default for OQ-09 and OQ-14.
- **Size:** about 80 to 100 residents is very small for SQLite, so the 2.0-second target (NFR-01) is easy to meet. The 40-bed vs 80-100 question (OQ-15) does not change this.
- **Simplicity:** no database server to install or maintain, and the login and activity data live in the same store instead of a second one.
- **Separate tables for rooms and payments** protect NFR-04.
- **Calculated values stay calculated** so they cannot go stale, and the late-fee rule (PKR 500 per day from the 8th day after the due date, OQ-02 closed) can change in one place.
- **Report Export has no write path and no database access of its own,** so BR-08 and CON-06 are enforced by structure, not by trust.
- **Each component's data access part touches only its own tables** (ADR-004), so no component can reach into another component's data.

## 5. Trade-offs and consequences

**Positive**
- Simple to build, run, back up and demonstrate.
- The same data on every device.
- Clear data ownership gives the AI coding agent firm boundaries.

**Negative / accepted limits**
- SQLite accepts one write at a time. This is fine for one warden. If many users must write at once, this decision should be revisited (and a superseding ADR written).
- The database is tied to one server, so the hosting must provide a **persistent disk**. A host that wipes its disk on restart would lose data.
- Backups are a manual or scheduled file copy. The policy is still open (OQ-10).
- The database file now holds the password hash and the activity records, so it must be protected, kept out of the code repository, and backed up with the same care.
- Database code sits in each component's data access part instead of one module (ADR-004). Review must check that each part touches only its own tables.
- A save and its own activity record are written in one transaction, so the data access parts use the same shared database connection.

**Constraints this places on the AI agent (carried into AGENTS.md)**
- Do not add another database, ORM, caching layer or external storage without human approval.
- Do not access the database outside the data access parts, and never touch another component's tables.
- Do not store calculated values.
- Never store, show or log a password in readable form (ADR-003).

## 6. Assumptions and open questions

- **Assumption:** the product is a web application used from more than one device (platform is still open, OQ-16).
- **Assumption:** the Resident record holds the assigned Room ID. A Payment Record is one per Resident per month and holds the monthly rent amount, due date, payment date and Payment Status. A month with no record yet is shown as Unpaid (FR-12, closes OQ-12). The monthly rent amount is set per Resident in Payment Management and carried into each new month (PRD A-03, team to confirm).
- **Decided (PRD):** Resident Status is Active or Departed (OQ-06). Every room has a capacity of 4 beds (OQ-05); the capacity is room data owned by Room Management.
- **Assumption (ADR-003):** the Warden's email address is stored for password reset. Which outside email service is used is still open.
- **Decided (FR-12, closes OQ-11):** a payment is recorded only by the Mark as Paid action on Payment Management's own screen. Payment Management owns the write.
- **Open (OQ-10):** backup policy.
- **Open (EC-20):** which update wins when two updates happen at once.
- **Open (OQ-14):** behaviour when syncing fails. OQ-05 (room capacity) and OQ-06 (departures and transfers) are closed by PRD FR-10 and FR-11.
