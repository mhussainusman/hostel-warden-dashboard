# Final Validated PRD: Hostel Management System

**Document status:** Updated PRD draft for Deliverable 3; Deliverable 2
baseline retained; new TA demo requirements incorporated; TA corrections
applied (FR-12, FR-14 to FR-16, NFR-01 to NFR-05, Section 13, Section 14);
some open questions remain\
**Version:** 1.1 --- Deliverable 3 update\
**Course:** SE-1001 Introduction to Software Engineering\
**Deliverable:** Deliverable 3\
**Baseline:** Final Validated PRD, Deliverable 2 (25 October 2026)\
**Update basis:** Three TA requirements supplied after the Deliverable 2
demo\
**Date:** 7 November 2026\
**Validation Session:** 25 October 2026 (Participants: Hajra Hameed,
Muhammad Zaid, Muhammad Yusha, Hussain Usman)\
**Baseline Document:** Draft_PRD.md **Validation Log:** PRD Critique and
Human Validation Log

> **Baseline Notice:** This document represents the validated product
> specification following human evaluation of the independent AI
> critique (`Independent_AI_PRD_Critique.md`). All changes align with
> Decision Log v2 decisions: no partial payments (replaces DG-01, BR-03,
> FR-09), a late fee of 500 per day after 7 days, and a unique resident
> ID. Items without a confirmed client or team decision remain in
> Section 14 (Open Questions).

------------------------------------------------------------------------

# 1. Product Overview

## 1.1 Product Description

The Hostel Management System is intended to help a hostel warden manage
resident, room, and payment information through a unified application.

The product retains the two concepts selected by the client:

1.  **Smart Warden Dashboard:** Provides an overview of hostel occupancy
    and payment information.
2.  **Ask-Your-Hostel Search with Payment Timeline:** Allows the warden
    to locate an individual resident and inspect month-by-month payment
    information.

Following the Deliverable 2 demo, three additional warden capabilities
have been requested by the TAs and are incorporated in this Deliverable
3 update:

3.  **Visitor Log \[NEW --- TA demo request\]:** Records visitor details
    and check-in/check-out activity, displays visitors currently checked
    in, and supports historical search by date or Resident ID.
4.  **Room Maintenance Records \[NEW --- TA demo request\]:** Records
    reported room issues, tracks maintenance status and resolution date,
    and preserves room-specific maintenance history independently of
    current occupancy.
5.  **Monthly Rent Collection CSV Export \[NEW --- TA demo request\]:**
    Exports a selected month's resident-level rent and payment
    information, including monthly totals, without modifying payment
    records.

These additions extend the existing warden-focused product. They do not
replace the selected dashboard and resident payment search concepts. The
underlying problem remains that relevant hostel information is scattered
across separate records, making it difficult to obtain a reliable view
and verify information quickly.

## 1.2 Background

The client manages approximately 80 to 100 hostel residents.
Responsibilities include monitoring residents, room occupancy, payments,
and other office work.

Residents pay on different days, and some residents make partial
payments (Decision Log v2 later decided that partial payments are not
supported; see A-01). The warden currently uses basic Excel files and
other records. Information may be updated in one place but not another,
and checking a payment claim can require manually searching for the
relevant record.

During Deliverable 1, the team investigated the problem through an
empathy session and the Five Whys technique. The client confirmed that
the underlying problem was the separation of resident, room, and payment
information.

The client selected the Smart Warden Dashboard and Ask-Your-Hostel
Search with Payment Timeline. The client did not select the Smart Google
Sheet System.

## 1.3 Scope Overview

In scope: Warden Dashboard, Month Selector, Room Map (grouped by floor,
vacant rendered in grey), Room Details View (showing Join Date and
Security Deposit), Resident Search by unique Resident ID, Payment
Timeline with status visualizers, Due Date and 7-day Grace Period
visualization, 500/day late-fee tracking, **Visitor Log \[NEW --- TA
demo request\]**, **Room Maintenance Records \[NEW --- TA demo
request\]**, and **Monthly Rent Collection CSV Export \[NEW --- TA demo
request\]**.

Out of scope: Partial payments or installment tracking, external payment
gateway processing (JazzCash, Easypaisa), automated SMS/WhatsApp
reminders, resident or guardian portals, complaint tracking, separate
chatbots, and interactive Add Payment UI forms.

------------------------------------------------------------------------

# 2. Problem and User Need

## 2.1 Problem Statement

A hostel warden needs a quick and simple way to see the residents,
rooms, and payment status of the whole hostel in one place because
information kept in separate records makes it slow to check payments,
increases the possibility of mistakes, and makes it difficult to
maintain an accurate overview of the hostel.

## 2.2 User Need

The warden needs to:

-   Determine who is staying in the hostel.
-   Identify occupied and vacant rooms.
-   Identify residents who have paid and residents who still owe money
    (some residents make partial payments; Decision Log v2 later decided
    that partial payments are not supported; see A-01).
-   Check a resident's payment history quickly.
-   Verify full-rent monthly settlements.
-   Access relevant resident and room information without searching
    through multiple separate records.
-   Update changing resident and room information easily.

------------------------------------------------------------------------

# 3. Goals

## 3.1 User-Level Goals

  ---------------------------------------------------------------------
  ID                                 User-level goal
  ---------------------------------- ----------------------------------
  UG-01                              Understand the hostel's overall
                                     room occupancy situation.

  UG-02                              Identify residents with
                                     outstanding dues or late fees.

  UG-03                              Verify an individual resident's
                                     recorded payment history quickly.

  UG-04                              Distinguish room occupancy status
                                     from resident payment status.

  UG-05                              Access relevant resident and room
                                     details.

  UG-06                              Maintain accurate information as
                                     residents, rooms, and payments
                                     change.
  ---------------------------------------------------------------------

## 3.2 Product Goals

-   **G-01:** Consolidate relevant resident, room, and payment
    information.
-   **G-02:** Make room occupancy visible through a room map grouped by
    floor.
-   **G-03:** Make residents with outstanding dues or late fees
    identifiable.
-   **G-04:** Support quick inspection of individual resident payment
    histories.
-   **G-05:** Represent single full-rent payment settlements and monthly
    payment statuses clearly.
-   **G-06:** Make relevant resident and room details accessible.
-   **G-07:** Reduce the manual effort involved in checking separate
    records.
-   **G-08 \[NEW --- TA demo request\]:** Enable the warden to record,
    monitor, and search visitor check-in/check-out activity.
-   **G-09 \[NEW --- TA demo request\]:** Enable the warden to record
    room maintenance issues, track their status, and inspect each room's
    maintenance history regardless of occupancy.
-   **G-10 \[NEW --- TA demo request\]:** Enable the warden to export a
    selected month's rent collection information and totals in CSV
    format without changing payment records.

## 3.3 Product Intent

Provide a simple, consolidated hostel management application that gives
the warden a hostel-wide overview through a dashboard, enables
individual payment verification through resident search and a monthly
payment timeline, and supports the three additional TA-requested
operational tasks: visitor logging, room maintenance tracking, and
monthly rent collection CSV export.

The dashboard and search capability should present consistent
information rather than maintaining separate, conflicting
representations of residents, rooms, and payments. Information is kept
up to date by automatic syncing (Decision Log v2). Here, syncing means that every view reads the current saved data from one store. There is no separate sync process and no second copy. The new visitor and
maintenance records must be available through the capabilities defined
below. The CSV export is a read-only reporting operation and must not
alter payment records.

------------------------------------------------------------------------

# 4. Non-Goals

The following are not included in the confirmed core scope of this
specification:

-   Partial payments (Decision Log v2 mandates full rent settlement in a
    single transaction; see A-01).
-   Replacing the selected application concept with a Google Sheets
    solution.
-   Integrating JazzCash or Easypaisa payment processing.
-   Implementing resident or guardian portals.
-   Implementing complaint management.
-   Sending automated SMS or WhatsApp reminders.
-   Developing a separate chatbot.
-   Developing an interactive Add Payment UI form (removed per client
    feedback; payments are recorded with the Mark as Paid action in
    FR-12).

------------------------------------------------------------------------

# 5. Users and Stakeholders

  ---------------------------------------------------------------------
  Stakeholder or actor               Documented role
  ---------------------------------- ----------------------------------
  Hostel warden                      Primary intended user who manages
                                     hostel information and needs to
                                     inspect occupancy and payment
                                     status.

  Hostel residents                   People whose room and payment
                                     information is maintained by the
                                     hostel. They are not confirmed as
                                     direct application users.

  Project team                       Responsible for deriving,
                                     reviewing, and validating
                                     requirements.

  Course instructor                  Evaluates the requirements
                                     engineering process and
                                     deliverables.
  ---------------------------------------------------------------------

------------------------------------------------------------------------

# 6. Ubiquitous Language / Glossary

  ---------------------------------------------------------------------
  Term                               Definition
  ---------------------------------- ----------------------------------
  Resident                           A person recorded as staying in
                                     the hostel, identified by a unique
                                     Resident ID.

  Room                               A hostel room represented in the
                                     room information.

  Room Status                        The recorded occupancy condition
                                     of a room (`Occupied` or
                                     `Vacant`).

  Resident Status                    The status of a resident: Active
                                     or Departed (OQ-06 closed).

  Payment Record                     Recorded information concerning a
                                     resident's monthly payment.

  Payment Status                     Classification of a resident's
                                     payment for a given month (`Paid`
                                     or `Unpaid`).

  Full Rent Settlement               Payment of the complete monthly
                                     rent in a single transaction
                                     (Decision Log v2).

  Outstanding Dues                   Unpaid monthly rent plus the late
                                     fees on it (FR-16).

  Late Fee                           A fee of PKR 500 per day applied
                                     from the 8th day after the due
                                     date (Decision Log v2; OQ-02
                                     closed).

  Payment Timeline                   A month-by-month presentation of a
                                     resident's recorded payment
                                     history.

  Due Date                           The date by which monthly rent
                                     payment is expected.

  Grace Period                       The 7-day period following the due
                                     date before late fees apply
                                     (Decision Log v2).

  Join Date                          The date recorded for when a
                                     resident joined the hostel.

  Security Deposit                   A separately identified amount
                                     tracked for a resident (Treatment
                                     relative to dues pending OQ-07).

  Dashboard Month                    The month selected for viewing
                                     month-specific dashboard
                                     information.

  Visitor Record                     A record containing a visitor's
                                     name, the Resident ID of the
                                     person visited, purpose of visit,
                                     and check-in and check-out times.
                                     \[NEW --- TA demo request\]

  Currently Checked-in Visitor       A visitor record for which a
                                     check-in time is recorded and a
                                     check-out time has not yet been
                                     recorded. \[NEW --- interpretation
                                     of TA-requested fields; confirm in
                                     OQ-17\]

  Maintenance Record                 A room-linked record containing
                                     room number, reported issue,
                                     reporting date, maintenance
                                     status, and (when resolved)
                                     resolution date. \[NEW --- TA demo
                                     request\]

  Maintenance Status                 One of `Pending`, `In Progress`,
                                     or `Resolved`. \[NEW --- TA demo
                                     request\]

  Monthly Rent Collection Report     A CSV export for a selected month
                                     containing resident-level
                                     rent/payment details and monthly
                                     collected/outstanding totals.
                                     \[NEW --- TA demo request\]

  CSV                                Comma-separated values file format
                                     requested for the monthly rent
                                     collection report. \[NEW --- TA
                                     demo request\]
  ---------------------------------------------------------------------

------------------------------------------------------------------------

# 7. Functional Requirements

## FR-01: View the Hostel Dashboard

**Requirement:** The system shall present the warden with a consolidated
overview of the hostel's available resident, room, and payment
information.

**Traceability:** G-01, UG-01, UG-02.

## FR-02: Select the Dashboard Month

**Requirement:** The system shall allow the warden to select a month for
viewing month-specific dashboard summaries.

**Traceability:** G-03, UG-02.

## FR-03: Inspect Dashboard Summaries

**Requirement:** The system shall allow the warden to open relevant
resident lists from supported dashboard summary cards.

**Traceability:** G-03, UG-02.

## FR-04: View Room Occupancy Map

**Requirement:** The system shall present the room map grouped by floor
and distinguish occupied rooms from vacant rooms.

**Traceability:** G-02, UG-01, UG-04.

## FR-05: View Room and Resident Details

**Requirement:** The system shall allow the warden to inspect the
details associated with a selected room, including available resident
join date and security deposit information.

**Traceability:** G-01, G-06, UG-04, UG-05.

## FR-06: Search for a Resident

**Requirement:** The system shall allow the warden to search for a
resident using their unique Resident ID (Decision Log v2).

**Traceability:** G-04, UG-03, UG-05.

## FR-07: View the Resident Payment Timeline

**Requirement:** The system shall present a selected resident's payment
history in a month-by-month timeline, showing monthly payment status as
Paid or Unpaid (Decision Log v2).

**Traceability:** G-04, G-05, UG-03.

## FR-08: Display Due Date, Grace Period, and Late Fee

**Requirement:** The system shall display payment due date information,
the 7-day grace period, and late fee tracking of PKR 500 per day starting on the 8th day after
the due date, on the resident payment timeline (Decision Log v2).

**Traceability:** G-03, G-05, UG-02, UG-03.

## FR-09: Single Transaction Rent Settlement

**Requirement:** A month shall show as Paid only when the full monthly
rent is recorded; there are no partial payment states (Decision Log v2).

**Traceability:** G-05, UG-02, UG-03.

## FR-10: Maintain Resident Master Data

**Requirement:** The system shall support maintaining resident master
data required by dashboard, room detail, and search capabilities.
Information is kept up to date by automatic syncing (Decision Log v2). Here, syncing means that every view reads the current saved data from one store. There is no separate sync process and no second copy.

**Rules (closes OQ-06):**

-   **Resident Status:** A resident is `Active` or `Departed`. A new
    resident is `Active`.
-   **Departure:** When a resident leaves, the warden sets the status to
    `Departed`. The resident then no longer counts toward the room. The
    resident's payment records and visitor records stay and can still be
    found by Resident ID. New monthly payment records are not created
    for a `Departed` resident.
-   **Transfer:** A transfer is a change of the resident's assigned Room
    ID to another room. The old room is freed automatically. Payment and
    visitor history stay with the Resident ID. Maintenance records stay
    with the room (BR-07).

**Traceability:** G-01, G-06, UG-05, UG-06.

## FR-11: Maintain Room Master Data

**Requirement:** The system shall support maintaining room occupancy
information required for the room map layout. Information is kept up to
date by automatic syncing (Decision Log v2). Here, syncing means that every view reads the current saved data from one store. There is no separate sync process and no second copy.

**Rules (closes OQ-05):**

-   **Capacity:** Every room has 4 beds, so at most 4 `Active` residents
    can be assigned to one room. The system refuses a fifth resident,
    shows a clear error, and keeps the entered data on the form. This
    applies to a new assignment and to a transfer.
-   **Room Status:** A room is `Occupied` when at least one `Active`
    resident is assigned to it, otherwise `Vacant`. The system works
    Room Status out from the assigned `Active` residents when it is
    shown. It changes by itself when a resident is assigned,
    transferred or departs, and the warden does not set it by hand. It
    never changes, and is never changed by, Payment Status (BR-03).

**Traceability:** G-02, G-06, UG-01, UG-06.

## FR-12: Maintain Payment Records

**Requirement:** The system shall maintain one payment record per
resident per month, required for dashboard summaries, resident payment
timelines and the monthly CSV report. A month starts as Unpaid. The
warden shall record a payment with a **Mark as Paid** action on the
Payment Management screen: the warden selects a resident and a month,
confirms, and the system records the full monthly rent as paid together
with the payment date. The warden does not type an amount. A month that
is already Paid cannot be marked again (BR-02, BR-04).

**How records are created (team assumption, closes OQ-11 and OQ-12):**
The system creates a month's payment records (Unpaid, with the monthly
rent amount and due date) for each active resident when the warden opens
the Payment Management screen for that month. A resident registered
during a month gets a record the next time the warden opens that month.
Until then, a month that has no record yet is shown as Unpaid. This is
not an error.

**Limits:** Mark as Paid is a single action on an existing monthly
record. It is not the Add Payment form removed in FR-13. Only the
Payment Management screen can record a payment; the dashboard, search
and report screens stay read-only. Undoing a Mark as Paid is not part of
this version (OQ-22).

**Traceability:** G-01, G-05, G-06, UG-03, UG-06.

## FR-13: Dedicated Add Payment UI Interface

**Decision:** REJECTED.\
**Reason:** Client feedback explicitly removed the Add Payment screen
from prototype development. The Mark as Paid action in FR-12 is not this
form: it has no amount or payment fields and acts only on an existing
monthly record. How payment records enter the system was OQ-11 and is
now closed by FR-12.

## FR-14: Maintain the Hostel Visitor Log \[NEW --- TA demo request\]

**Requirement:** The system shall allow the warden to create and
maintain a visitor record containing the visitor's name, the Resident ID
of the person being visited, the purpose of the visit, and check-in and
check-out times. The system shall display visitors currently checked in
and allow the warden to search historical visitor records by date or
Resident ID.

**Rules (closes OQ-17; duplicate-visit rule of OQ-18):**

-   **Empty check-out time:** A new visitor record has a check-in time
    and no check-out time. The check-out time stays empty until the
    visitor leaves. The warden then records it. A record with a check-in
    time and an empty check-out time is active (currently checked in).
    A check-out time cannot be earlier than the check-in time.
-   **Invalid Resident ID:** The system checks the Resident ID with
    Resident Management before saving. If the Resident ID does not
    exist or belongs to a `Departed` resident, nothing is saved, a clear error is shown, and the entered
    data stays on the form.
-   **Duplicate active check-in:** The system refuses a new check-in
    when the same visitor name and the same Resident ID already have an
    active record. The warden must record the check-out on the existing
    record first.

**Traceability:** G-08.\
**Source/status:** New requirement explicitly supplied in the TA demo
feedback for Deliverable 3.

## FR-15: Maintain Room Maintenance Records \[NEW --- TA demo request\]

**Requirement:** The system shall allow the warden to create a room
maintenance record containing the room number, reported issue, reporting
date, and maintenance status (`Pending`, `In Progress`, or `Resolved`).
The warden shall be able to update the maintenance status, record the
resolution date, and view the maintenance history of each room
independently of its current occupancy status.

**Rules (closes OQ-20):**

-   **Resolution date:** A resolution date is required whenever the
    status is set to `Resolved`. It cannot be earlier than the reporting
    date and cannot be in the future.
-   **Reopening:** A `Resolved` record can be reopened by setting its
    status back to `In Progress`. The resolution date is then cleared.
-   **Repeated resolutions:** Every status change, including each
    resolution and each reopening, is kept in the activity record
    (ADR-003), so repeated resolution events stay visible.

**Traceability:** G-09.\
**Source/status:** New requirement explicitly supplied in the TA demo
feedback for Deliverable 3.

## FR-16: Export the Monthly Rent Collection Report as CSV \[NEW --- TA demo request\]

**Requirement:** The system shall allow the warden to export a CSV
report for a selected month. The report shall include each resident's
unique Resident ID, room number, monthly rent amount, payment status
(`Paid` or `Unpaid`), and applicable late fees, together with the total
recorded rent collected and outstanding dues for that month. Exporting
the report shall not modify any payment records.

**Report definitions (closes OQ-19):**

-   **Late fee:** For an `Unpaid` month, the late fee is PKR 500 per day for
    each day from the 8th day after the due date, counted up to the
    export date (BR-01, FR-08). A month marked `Paid` shows a late fee of 0, because
    the full payment settles the month (FR-09).
-   **Total recorded rent collected:** The sum of the monthly rent
    amounts of all residents whose month is `Paid`. Late fees are not
    part of this total.
-   **Outstanding dues:** The sum of the monthly rent amounts of all
    residents whose month is `Unpaid`, **plus the late fees of those
    residents**.
-   **Checking the totals:** The report has one row per resident. The
    two totals must equal the sums of those rows (collected = rent of
    the Paid rows; outstanding = rent plus late fee of the Unpaid rows).
    The report also shows the selected month, the export date, and the
    number of residents included.
-   **Amounts:** Amounts are whole numbers in PKR, so no rounding is
    needed.
    Every active resident is counted for the whole month, with no
    part-month calculation.

**Traceability:** G-10, G-03, G-05.\
**Source/status:** New requirement explicitly supplied in the TA demo
feedback for Deliverable 3.

------------------------------------------------------------------------

# 8. Non-Functional Requirements

All four baseline NFR targets below were approved as project acceptance
targets for Deliverable 2. The new TA requirements introduce additional
data-handling and export concerns, but the TA notes do not provide
measurable performance, security, retention, or availability targets for
those capabilities. No numerical target or security mechanism has
therefore been invented in this update. This approval is recorded at the
project team's request during preparation of the submission-ready
evidence package on 25 October 2026. The open product questions in
Section 14 remain open and are not resolved by this NFR approval.
Verification still requires documented test conditions.

## NFR-01: Performance

**Proposed Requirement:** Under a test dataset representing \~80 to 100
residents, dashboard loading and Resident ID search execution should
complete within 2.0 seconds.

**Verification Method:** Measure elapsed response time under documented
test conditions.

**Test conditions:** 100 residents, 12 months of payment records, one
warden session on a normal laptop. Run the dashboard load and a Resident
ID search 10 times each. Pass if all 10 runs of each task finish within
2.0 seconds.

**Status:** Approved project target.

## NFR-02: Usability

**Proposed Requirement:** A first-time warden should be able to complete
a resident payment history lookup task without instructor assistance.

**Verification Method:** Conduct usability testing observing task
completion and assistance requests.

**Test conditions:** 3 first-time test users. Task: find one named
resident's payment history for the last 3 months. Pass if at least 2 of
3 users finish within 2 minutes and nobody asks for help.

**Status:** Approved project target.

## NFR-03: Reliability and Consistency

**Proposed Requirement:** When a payment or room record update is saved,
all re-opened views should immediately present consistent updated
information.

**Verification Method:** Perform record update and verify cross-view
consistency upon refresh.

**Test conditions:** Make 10 updates (5 Mark as Paid actions and 5 room
changes). After each one, re-open the dashboard, the room detail, the
payment timeline and the CSV report. Pass if all 4 views show the new
value every time.

**Status:** Approved project target.

## NFR-04: Data Integrity

**Proposed Requirement:** The system shall preserve strict isolation
between Room Occupancy Status (`Occupied`/`Vacant`) and Resident Payment
Status (`Paid`/`Unpaid`).

**Verification Method:** Update room occupancy status and verify
resident payment status remains unaffected.

**Test conditions:** Assign, transfer or depart residents so that 10
rooms change between Occupied and Vacant, and check that the Payment
Status of those residents did not change. Mark 10 months as
Paid and check that the Room Status of those residents' rooms did not
change. Pass if there are 0 changes in the other status.

**Status:** Approved project target.

## NFR-05: Security and Access Control

**Requirement:** Visitor records contain visitor and resident-linked
information, while maintenance and payment reports contain operational
and financial information. Access is limited to the warden, who is the
only user. The team approved the following rules in ADR-003:

-   One account with one password, usable on any device.
-   The sign-in check happens first, before any other part of the system
    answers a request.
-   The warden stays signed in until signing out.
-   A forgotten password is reset with an email link that works once and
    expires after 30 minutes.
-   After 5 wrong passwords in a row, the account is locked until the
    password is reset by email.
-   Passwords are stored only as salted hashes, never in readable form.
-   Every sign-in attempt, including failed ones, is recorded. Each
    change to hostel information is recorded in an activity record that
    cannot be edited. The warden may delete activity records older than
    12 months.

**Verification Method and test conditions:**

-   Open each screen and each data request without signing in. Pass if
    none returns hostel data.
-   Enter 5 wrong passwords in a row. Pass if the 6th attempt with the
    correct password is also rejected until the reset is done.
-   Use a reset link twice, and use one after 30 minutes. Pass if both
    attempts are rejected.
-   Inspect the database. Pass if no readable password exists.
-   Make 3 failed and 3 successful sign-ins. Pass if all 6 appear in the
    sign-in record.

**Status:** Approved by the team (ADR-003). Client confirmation is still
pending, and the platform stays open under OQ-16.

## NFR-06: Export Performance and Compatibility --- Open

**Requirement candidate:** The selected-month CSV export should complete
within an agreed response-time target and produce a file that can be
opened by the spreadsheet software used by the warden.

**Status:** Open. The TA requested a CSV export but did not specify a
maximum export time, file encoding, delimiter convention, or target
spreadsheet application. These must be agreed before setting measurable
acceptance thresholds.

------------------------------------------------------------------------

# 9. Business Rules and Constraints

## 9.1 Business Rules

-   **BR-01:** Rent payments have a 7-day grace period following the due
    date. A late fee of PKR 500 per day applies from the 8th day after
    the due date, so the first fee is charged on day 8 (Decision Log v2;
    closes OQ-02). The late fee for a month is PKR 500 multiplied by the
    number of days after the 7th day, counted up to the current date (or
    the export date for the report).
-   **BR-02:** Rent payments must be settled in a single full-amount
    transaction. Partial payments are not supported (Decision Log v2).
-   **BR-03:** Room Occupancy Status (`Occupied`/`Vacant`) and Resident
    Payment Status (`Paid`/`Unpaid`) represent distinct concepts and
    must be displayed separately.
-   **BR-04:** Dashboard summaries and resident timelines evaluate
    payment status per calendar month. Each month accepts at most one
    full payment transaction (Decision Log v2).
-   **BR-05:** Security deposits are tracked as independent
    informational records. Their treatment relative to monthly rent dues
    remains conditional on OQ-07.
-   **BR-06 \[NEW --- TA demo request\]:** A visitor log record must
    contain the visitor's name, the Resident ID of the person being
    visited, purpose, check-in time, and check-out time. The check-out
    time is empty until the visitor leaves. A record with a check-in time
    and an empty check-out time is active, meaning currently checked in
    (FR-14).
-   **BR-07 \[NEW --- TA demo request\]:** Maintenance status values are
    limited to `Pending`, `In Progress`, and `Resolved`. A maintenance
    record is associated with a room and its history remains viewable
    independently of current room occupancy.
-   **BR-08 \[NEW --- TA demo request\]:** Monthly rent collection CSV
    export is read-only and shall not create, update, delete, or
    otherwise modify payment records.
-   **BR-09 \[NEW --- TA demo request\]:** The monthly rent collection
    report must include the selected month's resident-level rent/payment
    fields and the two month-level totals specified in FR-16. Late fees
    count in outstanding dues and not in collected rent, as defined in
    FR-16.

## 9.2 Constraints

-   **CON-01:** Must solve the validated hostel management problem from
    Deliverable 1.
-   **CON-02:** Selected concepts are Smart Warden Dashboard and
    Ask-Your-Hostel Search with Payment Timeline.
-   **CON-03:** Google Sheets architecture is strictly excluded.
-   **CON-04:** Dedicated interactive Add Payment UI form is removed per
    client feedback.
-   **CON-05 \[NEW --- TA demo request\]:** The rent collection report
    must be exported in CSV format.
-   **CON-06 \[NEW --- TA demo request\]:** CSV export must not modify
    payment records.

------------------------------------------------------------------------

# 10. Main User Flows

  ------------------------------------------------------------------------------------------
  Flow / FR      Trigger          Main sequence    Expected outcome      Open decisions
  -------------- ---------------- ---------------- --------------------- -------------------
  MF-01 (FR-01)  Warden opens the 1\. System shows Warden sees the       None added.
                 dashboard.       resident, room   hostel situation in   
                                  and payment      one place.            
                                  overview. 2.                           
                                  Warden reviews                         
                                  the overview.                          

  MF-02 (FR-02)  Warden selects a 1\. System shows Warden knows which    None added.
                 month.           that month's     month the figures     
                                  summaries. 2.    cover.                
                                  System indicates                       
                                  which month is                         
                                  selected.                              

  MF-03 (FR-03)  Warden clicks a  1\. System shows Warden moves from a   None added.
                 dashboard card.  the matching     summary to the        
                                  residents.       relevant records.     

  MF-04 (FR-04)  Warden views the 1\. Rooms are    Warden identifies     None added.
                 room map.        shown by floor.  occupied and vacant   
                                  2. Vacant rooms  rooms by floor.       
                                  appear grey.                           

  MF-05 (FR-05)  Warden selects a 1\. System shows Warden inspects the   None added.
                 room.            residents in the room and its resident 
                                  room. 2. System  information.          
                                  shows each                             
                                  resident's join                        
                                  date and                               
                                  security deposit                       
                                  where recorded.                        
                                  3. Each                                
                                  resident's                             
                                  payment status                         
                                  is displayed                           
                                  separately from                        
                                  the room's                             
                                  status.                                

  MF-06 (FR-06)  A resident says  1\. Warden       Warden can identify   What the system
                 they have        searches using   the correct resident  displays when the
                 already paid,    the resident ID. record using a unique ID is not assigned
                 and the warden   2. System checks ID.                   (OQ-13). Other
                 needs to find    whether the ID                         search fields
                 their record.    is assigned to a                       (OQ-01).
                                  resident. 3.                           
                                  System lists the                       
                                  matching record,                       
                                  if one exists.                         
                                  4. Warden                              
                                  selects the                            
                                  record.                                

  MF-07 (FR-07)  Warden opens a   1\. System shows Warden checks the     A month with no
                 resident record. a month-by-month resident's monthly    record shows
                                  payment          payment history.      Unpaid (FR-12).
                                  timeline. 2.                           
                                  Each month's                           
                                  status is shown                        
                                  as Paid or                             
                                  Unpaid.                                

  MF-08 (FR-08)  Warden views the 1\. System shows Warden can review the Exact start
                 payment          each month's due due date, grace       boundary and
                 timeline.        date and the     period and late-fee   currency (OQ-02).
                                  one-week grace   rule.                 
                                  period. 2. If                          
                                  rent remains                           
                                  unpaid after 7                         
                                  days, a late fee                       
                                  of 500 per day                         
                                  is charged.                            

  MF-09 (FR-09)  Warden views a   1\. System shows Warden sees whether   Handling of
                 month's payment  Paid or Unpaid.  the month's rent is   rejected or
                 status.          2. Partial       paid in full or       incomplete
                                  payments are not unpaid.               transactions is not
                                  allowed; full                          defined.
                                  rent must be                           
                                  paid in one                            
                                  transaction.                           

  MF-10 (FR-10,  Resident         1\. System keeps Resident information  Update operations
  provisional)   information      resident         stays current across  undefined;
                 changes.         information up   the relevant views.   behaviour if
                                  to date for the                        automatic syncing
                                  dashboard, room                        fails (OQ-14).
                                  and search                             
                                  views.                                 

  MF-11 (FR-11,  Room information 1\. System keeps Room occupancy        Update operations
  provisional)   changes.         room information information stays     undefined;
                                  up to date for   current.              behaviour if
                                  the occupancy                          automatic syncing
                                  display.                               fails (OQ-14).

  MF-12 (FR-12)  Warden marks a   1. Warden opens  The month shows Paid  How to correct a
                 month as Paid.   the Payment      in every view. A Paid month marked Paid
                                  Management       month cannot be       by mistake (OQ-22).
                                  screen and       marked again.
                                  selects a
                                  resident and
                                  month. 2. Warden
                                  confirms. 3.
                                  System records
                                  the full rent
                                  and the payment
                                  date.

  MF-13 (FR-14)  A visitor        1\. Warden       Visitor activity is   Handling of
  \[NEW\]        arrives at the   records visitor  recorded and can be   invalid/unmatched
                 hostel.          name, Resident   monitored or          Resident IDs,
                                  ID being         retrieved.            duplicate/open
                                  visited,                               visits, and
                                  purpose, and                           date/time
                                  check-in time.                         conventions (OQ-17,
                                  2. System                              OQ-18).
                                  includes the                           
                                  visitor in the                         
                                  currently                              
                                  checked-in list                        
                                  while no                               
                                  check-out time                         
                                  is recorded. 3.                        
                                  When the visitor                       
                                  leaves, warden                         
                                  records                                
                                  check-out time.                        
                                  4. Warden can                          
                                  later search                           
                                  historical                             
                                  records by date                        
                                  or Resident ID.                        

  MF-14 (FR-15)  A room issue is  1\. Warden       The issue and its     Whether resolution
  \[NEW\]        reported.        records room     status/history are    date is mandatory
                                  number, issue,   available for that    only for Resolved,
                                  reporting date,  room regardless of    and how reopened
                                  and status. 2.   occupancy.            issues are handled
                                  Warden updates                         (OQ-20).
                                  status to                              
                                  Pending, In                            
                                  Progress, or                           
                                  Resolved. 3.                           
                                  When resolved,                         
                                  warden records                         
                                  resolution date.                       
                                  4. Warden opens                        
                                  the room's                             
                                  maintenance                            
                                  history.                               

  MF-15 (FR-16)  Warden requests  1\. Warden       A selected-month CSV  Rules for late-fee
  \[NEW\]        a rent report    selects a month. report is produced    calculation,
                 for a month.     2. System        without altering      aggregation,
                                  prepares one row source payment        residents with
                                  per resident     records.              missing/changed
                                  with Resident                          room assignments,
                                  ID, room number,                       and CSV format
                                  monthly rent,                          details (OQ-19,
                                  payment status,                        OQ-21).
                                  and applicable                         
                                  late fees. 3.                          
                                  System includes                        
                                  total recorded                         
                                  rent collected                         
                                  and outstanding                        
                                  dues. 4. Warden                        
                                  exports the                            
                                  report as CSV.                         
                                  5. Payment                             
                                  records remain                         
                                  unchanged.                             
  ------------------------------------------------------------------------------------------

------------------------------------------------------------------------

# 11. Edge Cases and Failure Conditions

Rows marked Open, not discussed are in scope but no team decision was
made. They are carried as open.

  ------------------------------------------------------------------------------
  EC ID        Edge case        FR IDs       Team decision        Status
                                             (Decision Log v2)    
  ------------ ---------------- ------------ -------------------- --------------
  EC-01        No search match: FR-06        Every resident has a Unresolved
               resident ID is                unique ID, and the   
               not assigned.                 warden should be     
                                             able to check easily 
                                             whether an ID is     
                                             assigned to a        
                                             resident. Behaviour  
                                             when no ID is        
                                             assigned remains     
                                             undecided.           

  EC-02        Missing resident FR-05,       Open, not discussed  Open
               information.     FR-06, FR-10                      

  EC-03        Resident has no  FR-05,       Open, not discussed  Open
               room assigned.   FR-06,                            
                                FR-10, FR-11                      

  EC-04        Vacant room has  FR-04,       Open, not discussed  Open
               historical       FR-05, FR-11                      
               residents.                                         

  EC-05        Partial payment. FR-03,       Partial payments are Resolved
                                FR-05,       not allowed. Full    
                                FR-07, FR-09 rent must be paid in 
                                             one transaction. If  
                                             rent remains unpaid  
                                             after 7 days, a      
                                             daily late fee       
                                             starts accruing.     

  EC-06        Payment recorded FR-07,       Open, not discussed  Open
               for the wrong    FR-08, FR-12                      
               month.                                             

  EC-07        Payment occurs   FR-08, FR-09 If rent remains      Unresolved
               around the                    unpaid after 7 days, 
               grace-period                  a late fee of 500    
               boundary.                     per day is charged.  
                                             The exact start      
                                             boundary and         
                                             currency remain      
                                             undecided.           

  EC-08        Missing or       FR-07, FR-08 Open, not discussed  Open
               incorrect due                                      
               date.                                              

  EC-09        Room and payment FR-01,       One synchronised     Unresolved
               status conflict. FR-03,       tracking system      
                                FR-04,       should supply        
                                FR-05,       consistent           
                                FR-07,       information. The     
                                FR-09, FR-11 monthly payment      
                                             status is Paid or    
                                             Unpaid.              

  EC-10        No dashboard     FR-01,       Open, not discussed  Open
               records for the  FR-02, FR-03                      
               selected month.                                    

  EC-11        Duplicate names  FR-06        Every resident has a Resolved
               or multiple                   unique ID; duplicate 
               search results.               IDs are not allowed, 
                                             and one ID           
                                             corresponds to one   
                                             resident record.     

  EC-12        No payment       FR-07,       Every resident       Resolved
               record for a     FR-08, FR-09 should have a        (assumption)
               month.                        payment record for
                                             every month. A month
                                             with no record yet
                                             is shown as Unpaid
                                             and is not an error
                                             (FR-12).

  EC-13        Summary count    FR-01,       Open, not discussed  Open
               differs from     FR-02, FR-03                      
               matching                                           
               records.                                           

  EC-14        Resident changes FR-05,       Open, not discussed  Open
               rooms.           FR-10, FR-11                      

  EC-15        Dashboard and    FR-01,       Open, not discussed  Open
               timeline show    FR-02,                            
               conflicting      FR-03,                            
               payment          FR-07,                            
               statuses.        FR-08, FR-09                      

  EC-16        Selected-month   FR-01,       Open, not discussed  Open
               records are      FR-02,                            
               incomplete.      FR-03, FR-07                      

  EC-17        Resident update  FR-06, FR-10 Open, not discussed  Open
               fails or is not                                    
               reflected in                                       
               search.                                            

  EC-18        Room update      FR-04,       Open, not discussed  Open
               conflicts with   FR-05,                            
               resident         FR-10, FR-11                      
               assignment.                                        

  EC-19        Payment-record   FR-12        Open, not discussed  Open
               maintenance                                        
               requested before                                   
               permitted                                          
               operations are                                     
               approved.                                          

  EC-20        Two wardens      FR-10,       Open, not discussed. Open
               update the same  FR-11, FR-12 No team decision was 
               record at the                 provided for         
               same time.                    concurrent updates.  

  EC-21        Visitor arrives  FR-14        TA notes require a   Resolved (FR-14)
  \[NEW\]      but the Resident              Resident ID but do   
               ID is invalid,                not define           
               unknown, or no                validation or error  
               longer active.                handling.            

  EC-22        Visitor has      FR-14        Show as currently    Resolved (FR-14)
  \[NEW\]      checked in but                checked in based on  
               no check-out                  the supplied         
               time has been                 check-in/check-out   
               recorded.                     fields; confirm      
                                             whether manual       
                                             correction or        
                                             stale-visit handling 
                                             is needed.           

  EC-23        Visitor record   FR-14        Not specified by the Open --- OQ-18
  \[NEW\]      is duplicated or              TA notes.            
               a visitor                                          
               attempts a                                         
               second check-in                                    
               while an earlier                                   
               visit remains                                      
               open.                                              

  EC-24        Historical       FR-14        Search by date is    Open --- OQ-18
  \[NEW\]      visitor search                required; date/time  
               date is                       conventions and      
               ambiguous or                  matching semantics   
               spans multiple                are not specified.   
               days/time                                          
               boundaries.                                        

  EC-25        Maintenance      FR-15        TA requires          Resolved (FR-15)
  \[NEW\]      record is marked              recording a          
               Resolved without              resolution date but  
               a resolution                  does not define      
               date, or has a                validation           
               resolution date               conditions.          
               while not                                          
               Resolved.                                          

  EC-26        A room becomes   FR-15        Maintenance history  Resolved for
  \[NEW\]      vacant or                     must remain viewable history
               occupied while                independently of     visibility;
               it has open or                occupancy status.    other
               historical                                         occupancy
               maintenance                                        interactions
               records.                                           not specified.

  EC-27        Maintenance      FR-15        Reopening and        Resolved (FR-15)
  \[NEW\]      issue is                      multiple resolution  
               reopened after                dates are not        
               being marked                  specified.           
               Resolved.                                          

  EC-28        A selected-month FR-16        Missing-payment and  Open
  \[NEW\]      report includes               room-history         
               a resident with               behaviour is not     
               a missing                     defined by the TA    
               payment record                notes; see existing  
               or a room                     OQ-06/OQ-12 and      
               transfer during               OQ-21.               
               that month.                                        

  EC-29        Late fee is      FR-16        Existing late-fee    Open
  \[NEW\]      accrued only for              rule is 500 per day  
               part of the                   after 7 days, but    
               selected month                exact boundary and   
               or its amount is              currency remain open 
               not yet                       under OQ-02.         
               confirmed.                                         

  EC-30        CSV export is    FR-16        Export must not      Open --- OQ-21
  \[NEW\]      repeated or                   modify payment       
               interrupted                   records. Recovery,   
               during                        duplicate download   
               generation.                   naming, and          
                                             partial-file         
                                             behaviour are not    
                                             specified.           

  EC-31        Export totals do FR-16        Report requires      Resolved (FR-16)
  \[NEW\]      not reconcile                 total recorded rent  
               with                          collected and        
               resident-level                outstanding dues;    
               rows.                         precise aggregation  
                                             and rounding rules   
                                             are not specified.   
  ------------------------------------------------------------------------------

------------------------------------------------------------------------

# 12. Acceptance Criteria Table

  -----------------------------------------------------------------------
  Requirement ID          Acceptance Criteria ID  Acceptance Criterion
                                                  Text
  ----------------------- ----------------------- -----------------------
  **FR-01**               AC-01.1                 Given that relevant
                                                  records exist, when the
                                                  warden opens the
                                                  dashboard, the system
                                                  displays the available
                                                  overview information.

  **FR-01**               AC-01.2                 Room occupancy
                                                  information is visually
                                                  separate from payment
                                                  information.

  **FR-01**               AC-01.3                 The dashboard does not
                                                  present room status as
                                                  resident payment
                                                  status.

  **FR-02**               AC-02.1                 The dashboard provides
                                                  a month selector.

  **FR-02**               AC-02.2                 The selected month is
                                                  displayed on the
                                                  dashboard.

  **FR-02**               AC-02.3                 Month-specific
                                                  summaries update to
                                                  reflect data for the
                                                  selected month.

  **FR-03**               AC-03.1                 Selecting a supported
                                                  summary opens the
                                                  corresponding resident
                                                  list.

  **FR-03**               AC-03.2                 The displayed residents
                                                  match the category
                                                  represented by the
                                                  selected summary.

  **FR-03**               AC-03.3                 The system shows an
                                                  explicit empty-result
                                                  indication.

  **FR-04**               AC-04.1                 Room-map rows are
                                                  labelled with their
                                                  corresponding floor
                                                  names.

  **FR-04**               AC-04.2                 Occupied and vacant
                                                  room statuses are
                                                  visually
                                                  distinguishable.

  **FR-04**               AC-04.3                 Vacant rooms are
                                                  rendered in grey.

  **FR-04**               AC-04.4                 The displayed status
                                                  corresponds to recorded
                                                  room occupancy.

  **FR-05**               AC-05.1                 Selecting a room
                                                  presents its recorded
                                                  details.

  **FR-05**               AC-05.2                 The view displays the
                                                  resident join date and
                                                  security deposit where
                                                  recorded.

  **FR-05**               AC-05.3                 Individual resident
                                                  status is visually
                                                  separate from room
                                                  status.

  **FR-05**               AC-05.4                 Conditional on OQ-07
                                                  (Security deposit
                                                  treatment). Resident
                                                  Status values are
                                                  Active and Departed
                                                  (OQ-06 closed).

  **FR-06**               AC-06.1                 The warden can enter a
                                                  unique Resident ID
                                                  query.

  **FR-06**               AC-06.2                 Entering a matching
                                                  Resident ID displays
                                                  the corresponding
                                                  resident record and
                                                  payment timeline.

  **FR-06**               AC-06.3                 The system indicates
                                                  that no resident record
                                                  matches. Exact display
                                                  conditional on OQ-13.

  **FR-06**               AC-06.4                 Conditional on OQ-01
                                                  (Secondary search
                                                  fields).

  **FR-07**               AC-07.1                 The timeline displays
                                                  monthly status blocks.

  **FR-07**               AC-07.2                 A month with a recorded
                                                  full rent payment
                                                  displays status as
                                                  `Paid`.

  **FR-07**               AC-07.3                 A month without a
                                                  recorded payment
                                                  displays status as
                                                  `Unpaid` (FR-12).

  **FR-07**               AC-07.4                 The timeline shows the
                                                  due date and the 7-day
                                                  grace period. A late
                                                  fee starts on the 8th
                                                  day after the due date
                                                  (OQ-02 closed).

  **FR-08**               AC-08.1                 The timeline displays
                                                  the applicable rent due
                                                  date.

  **FR-08**               AC-08.2                 The timeline visually
                                                  indicates the 7-day
                                                  grace period.

  **FR-08**               AC-08.3                 The late fee is PKR 500
                                                  for each day from the
                                                  8th day after the due
                                                  date, counted up to the
                                                  current date (OQ-02
                                                  closed).

  **FR-09**               AC-09.1                 Given a month with a
                                                  full monthly rent
                                                  recorded, the timeline
                                                  shows Paid.

  **FR-09**               AC-09.2                 The system does not
                                                  support partial
                                                  payments or installment
                                                  balances.

  **FR-09**               AC-09.3                 A month transitions to
                                                  `Paid` only when full
                                                  monthly rent is settled
                                                  in a single
                                                  transaction.

  **FR-10**               AC-10.1                 Resident master records
                                                  store unique Resident
                                                  ID and profile
                                                  information.

  **FR-10**               AC-10.2                 A resident is Active or
                                                  Departed. A departed
                                                  resident keeps payment
                                                  and visitor history. A
                                                  transfer changes the
                                                  assigned Room ID and
                                                  frees the old room
                                                  (OQ-06 closed).

  **FR-11**               AC-11.1                 Room master data
                                                  reflects accurate
                                                  floor-wise groupings.

  **FR-11**               AC-11.2                 Displayed room status
                                                  corresponds to recorded
                                                  occupancy.

  **FR-11**               AC-11.3                 A room holds at most 4
                                                  Active residents; a
                                                  fifth is refused with a
                                                  clear error. Room
                                                  Status is Occupied with
                                                  at least one Active
                                                  resident, otherwise
                                                  Vacant (OQ-05 closed).

  **FR-12**               AC-12.1                 Approved payment-record
                                                  changes are reflected
                                                  in the timeline and
                                                  dashboard. A Mark as
                                                  Paid action updates the
                                                  month to Paid in every
                                                  view.

  **FR-12**               AC-12.2                 Interactive Add Payment
                                                  UI form is strictly
                                                  excluded (`FR-13`
                                                  rejected).

  **FR-12**               AC-12.3                 The warden can mark a
                                                  resident's month as
                                                  Paid in the Payment
                                                  Management screen. The
                                                  system records the full
                                                  monthly rent and the
                                                  payment date; no amount
                                                  is typed in.

  **FR-12**               AC-12.4                 A month that is already
                                                  Paid cannot be marked
                                                  again. A month with no
                                                  record yet is shown as
                                                  Unpaid, not as an
                                                  error.

  **FR-12**               AC-12.5                 Only the Payment
                                                  Management screen can
                                                  record a payment. The
                                                  dashboard, search and
                                                  report screens have no
                                                  Mark as Paid action.

  **FR-14 \[NEW\]**       AC-14.1                 The warden can create a
                                                  visitor record
                                                  containing visitor
                                                  name, Resident ID being
                                                  visited, purpose, and
                                                  check-in time.

  **FR-14 \[NEW\]**       AC-14.2                 The warden can record a
                                                  check-out time for a
                                                  visitor record.

  **FR-14 \[NEW\]**       AC-14.3                 The system displays
                                                  records with a check-in
                                                  time and no recorded
                                                  check-out time in the
                                                  currently checked-in
                                                  visitors view.

  **FR-14 \[NEW\]**       AC-14.4                 The warden can search
                                                  historical visitor
                                                  records by date.

  **FR-14 \[NEW\]**       AC-14.5                 The warden can search
                                                  historical visitor
                                                  records by Resident ID.

  **FR-14 \[NEW\]**       AC-14.6                 Retrieved visitor
                                                  records contain all
                                                  fields specified in
                                                  FR-14.

  **FR-14 \[NEW\]**       AC-14.7                 A visitor record with
                                                  an unknown Resident ID
                                                  is not saved. A clear
                                                  error is shown and the
                                                  entered data stays on
                                                  the form.

  **FR-14 \[NEW\]**       AC-14.8                 A new check-in is
                                                  refused when the same
                                                  visitor name and
                                                  Resident ID already
                                                  have an active record.
                                                  A check-out time can be
                                                  empty and is recorded
                                                  when the visitor
                                                  leaves.

  **FR-15 \[NEW\]**       AC-15.1                 The warden can create a
                                                  maintenance record with
                                                  room number, reported
                                                  issue, reporting date,
                                                  and a permitted status.

  **FR-15 \[NEW\]**       AC-15.2                 Only Pending, In
                                                  Progress, or Resolved
                                                  are accepted as
                                                  maintenance statuses.

  **FR-15 \[NEW\]**       AC-15.3                 The warden can update
                                                  the status of an
                                                  existing maintenance
                                                  record.

  **FR-15 \[NEW\]**       AC-15.4                 The warden can record a
                                                  resolution date. A
                                                  resolution date is
                                                  required when the
                                                  status is set to
                                                  Resolved.

  **FR-15 \[NEW\]**       AC-15.5                 The warden can view
                                                  maintenance history for
                                                  a selected room.

  **FR-15 \[NEW\]**       AC-15.6                 Room maintenance
                                                  history remains
                                                  accessible whether the
                                                  room is vacant or
                                                  occupied.

  **FR-15 \[NEW\]**       AC-15.7                 A Resolved record can
                                                  be reopened by setting
                                                  it back to In Progress.
                                                  The resolution date is
                                                  cleared.

  **FR-15 \[NEW\]**       AC-15.8                 Each resolution and
                                                  each reopening appears
                                                  in the activity record.

  **FR-16 \[NEW\]**       AC-16.1                 The warden can select a
                                                  month and request its
                                                  rent collection report.

  **FR-16 \[NEW\]**       AC-16.2                 The CSV contains each
                                                  resident's Resident ID,
                                                  room number, monthly
                                                  rent amount, payment
                                                  status, and applicable
                                                  late fees.

  **FR-16 \[NEW\]**       AC-16.3                 The report includes
                                                  total recorded rent
                                                  collected (rent of Paid
                                                  residents) and
                                                  outstanding dues (rent
                                                  plus late fees of
                                                  Unpaid residents) for
                                                  the selected month.

  **FR-16 \[NEW\]**       AC-16.4                 The report identifies
                                                  the month to which it
                                                  applies.

  **FR-16 \[NEW\]**       AC-16.5                 Payment records are
                                                  unchanged by the
                                                  export.

  **FR-16 \[NEW\]**       AC-16.6                 The exported file is in
                                                  CSV format. File
                                                  compatibility details
                                                  remain open under
                                                  OQ-21.

  **FR-16 \[NEW\]**       AC-16.7                 The two totals equal
                                                  the sums of the
                                                  resident rows in the
                                                  same file.

  **FR-16 \[NEW\]**       AC-16.8                 The report shows the
                                                  selected month, the
                                                  export date and the
                                                  number of residents
                                                  included.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 13. Assumptions

-   **A-01:** Decision Log v2 sets monthly status to Paid or Unpaid only
    and allows no partial payments. This departs from the
    client-approved Prototype 2 (Partial and Overdue statuses) and has
    not been confirmed with the client.
-   **A-02:** **Final payment policy for this submission:** a month is
    settled by one full payment (BR-02, BR-04). The team treats this as
    the agreed policy until the client answers. If the client asks for
    partial payments, FR-07, FR-08, FR-09, FR-16, BR-02 and BR-04 must be
    revised. *Client confirmation of A-01 is still pending.*
-   **A-03:** The monthly rent amount is set for each resident in the
    Payment Management screen when the resident's first payment record
    is created. It is then carried into each new month. *Team to
    confirm.*
-   **A-04:** The due date of the rent is the same day every month. The
    exact day of the month is still to be confirmed with the client.
-   **A-05:** A month marked Paid shows a late fee of 0 (FR-16). *Team to
    confirm with the client.*

------------------------------------------------------------------------

# 14. Open Questions Register

The following unresolved matters are retained as Open Questions.
Requirements and acceptance criteria depending on them are marked
conditional.

  -----------------------------------------------------------------------
  ID                      Open question           Dependencies
  ----------------------- ----------------------- -----------------------
  **OQ-01**               Which secondary         FR-06, AC-06.4
                          resident fields (e.g.,  
                          Full Name, Room #)      
                          should be indexed for   
                          search in addition to   
                          unique Resident ID?     

  **OQ-02**               *CLOSED: PKR 500 per    FR-08, BR-01, AC-08.3
                          day from the 8th day
                          after the due date
                          (BR-01).*

  **OQ-03**               *CLOSED (Decision Log   N/A
                          v2: No partial          
                          payments; single full   
                          rent settlement removes 
                          need for balance        
                          formula).*              

  **OQ-04**               *CLOSED (Decision Log   N/A
                          v2: Single payment per  
                          month; multiple payment 
                          aggregation rule        
                          rendered obsolete).*    

  **OQ-05**               *CLOSED: Every room has FR-04, FR-05, FR-11
                          4 beds; at most 4
                          Active residents per
                          room (FR-11).*

  **OQ-06**               *CLOSED: Resident       FR-05, FR-10, FR-11,
                          Status is Active or     AC-05.4, AC-10.2
                          Departed; history is
                          kept; a transfer
                          changes the Room ID
                          (FR-10).*

  **OQ-07**               How are security        FR-05, BR-05, AC-05.4
                          deposits treated        
                          relative to monthly     
                          rent dues?              

  **OQ-08**               What exact figures and  FR-01, FR-02, FR-03
                          metrics are displayed   
                          on month-specific       
                          dashboard summary       
                          cards?                  

  **OQ-09**               What failure feedback   FR-10, FR-11, FR-12
                          and recovery procedures 
                          apply when record       
                          updates fail?           

  **OQ-10**               *PARTLY CLOSED: Test    NFR-01 to NFR-05
                          conditions are in
                          NFR-01 to NFR-05 and
                          the login rules are in
                          NFR-05 (ADR-003). The
                          backup policy is still
                          open.*

  **OQ-11**               *CLOSED: Payment        FR-12, AC-12.1
                          records change only
                          through the Mark as
                          Paid action in Payment
                          Management (FR-12).*

  **OQ-12**               *CLOSED: A month with   FR-07, AC-07.3, EC-12
                          no record yet is shown
                          as Unpaid (FR-12,
                          EC-12).*

  **OQ-13**               What does the system    FR-06, AC-06.3, EC-01
                          show when a searched    
                          Resident ID is not      
                          assigned?               

  **OQ-14**               What happens when       FR-10, FR-11, EC-09,
                          automatic syncing       EC-17
                          fails?                  

  **OQ-15**               The prototype shows 40  Scope, FR-04
                          beds while the client   
                          has 80 to 100           
                          residents. Which figure 
                          applies?                

  **OQ-16**               Which platform, login   Platform and access
                          method and language     decisions (NFR-01 to
                          does the application    NFR-06)
                          use?                    

  **OQ-17 \[NEW\]**       *CLOSED: An unknown     FR-14, BR-06, AC-14.1--
                          Resident ID is refused; 14.3, EC-21--EC-22
                          active means check-in
                          with no check-out
                          (FR-14, BR-06).*

  **OQ-18 \[NEW\]**       Duplicate-visit rule is FR-14, AC-14.4--14.5,
                          resolved in FR-14. What EC-23--EC-24
                          date/time format, time
                          zone, and
                          correction/deletion
                          permissions apply to
                          visitor records?

  **OQ-19 \[NEW\]**       *CLOSED: Late fees      FR-16, BR-09, AC-16.2--
                          count in outstanding    16.3, EC-29, EC-31;
                          dues, not in collected  OQ-02
                          rent; no rounding
                          (FR-16).*

  **OQ-20 \[NEW\]**       *CLOSED: A resolution   FR-15, AC-15.3--15.4,
                          date is required; a     EC-25, EC-27
                          Resolved record can be
                          reopened; each event is
                          in the activity record
                          (FR-15).*

  **OQ-21 \[NEW\]**       What CSV encoding,      FR-16, NFR-06,
                          delimiter/quoting       AC-16.4--16.6, EC-30
                          convention, filename,   
                          download/retry          
                          behaviour, and          
                          spreadsheet             
                          compatibility target    
                          are required? Are any   
                          additional report       
                          filters or access       
                          restrictions required?  

  **OQ-22 \[NEW\]**       How does the warden     FR-12, AC-12.3
                          correct a month that
                          was marked Paid by
                          mistake?
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# Appendix: Traceability Matrix

  -----------------------------------------------------------------------
  Product Goal            Functional Requirements Acceptance Criteria
  ----------------------- ----------------------- -----------------------
  **G-01 (Consolidate     FR-01, FR-05, FR-10,    AC-01.1--01.3,
  Data)**                 FR-11, FR-12            AC-05.1--05.3, AC-10.1,
                                                  AC-11.1--11.2, AC-12.1

  **G-02 (Room Occupancy  FR-04, FR-05, FR-11     AC-04.1--04.4,
  Map)**                                          AC-05.1--05.3,
                                                  AC-11.1--11.2

  **G-03 (Identify Dues & FR-01, FR-02, FR-03,    AC-01.1, AC-02.1--02.3,
  Late Fees)**            FR-08                   AC-03.1--03.3,
                                                  AC-08.1--08.2

  **G-04 (Quick Payment   FR-06, FR-07, FR-08     AC-06.1--06.3,
  Verification)**                                 AC-07.1--07.3,
                                                  AC-08.1--08.2

  **G-05 (Represent Full  FR-07, FR-08, FR-09     AC-07.1--07.3,
  Rent Settlements)**                             AC-08.1--08.2,
                                                  AC-09.1--09.3

  **G-06 (Accessible      FR-05, FR-06, FR-10     AC-05.1--05.3,
  Details)**                                      AC-06.1--06.3, AC-10.1

  **G-07 (Reduce Manual   FR-01, FR-03, FR-06,    AC-01.1--01.3,
  Effort)**               FR-07                   AC-03.1--03.3,
                                                  AC-06.1--06.3,
                                                  AC-07.1--07.3

  **G-08 (Visitor Log)    FR-14                   AC-14.1--14.6
  \[NEW\]**                                       

  **G-09 (Room            FR-15                   AC-15.1--15.6
  Maintenance) \[NEW\]**                          

  **G-10 (Monthly CSV     FR-16                   AC-16.1--16.6
  Report) \[NEW\]**                               
  -----------------------------------------------------------------------

Edge cases EC-01 to EC-31 are linked to FR IDs in Section 11.
