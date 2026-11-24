# ADR-003: Authentication and Security Boundary

**Status:** Accepted
**Date:** 10 November 2026
**Owner:** Member 3 (Muhammad Yusha)
**Related:** PRD.md (v1.1), architecture.md Sections 5, 6 and 7, ADR-001 (architecture style), ADR-002 (data persistence), ADR-004 (project structure)

---

## 1. Context

NFR-05 says visitor, maintenance and payment information should only be available to authorized users. The PRD does not say how people log in (NFR-05, OQ-10, OQ-16). We had to decide:

- how the Warden logs in
- how long the Warden stays signed in
- what happens when the password is forgotten or guessed
- how the other components know the Warden is signed in
- whether activity is recorded

**Facts and assumptions**

| Item | Source or type |
| --- | --- |
| The Warden is the only confirmed user | PRD Section 5 |
| Only the Warden uses the system, with no assistants | Assumption |
| The system is used on several devices, for example a laptop and a phone | Assumption (OQ-16 is still open in the PRD) |
| This version is meant for the client to really use | Assumption |
| Google Sheets is excluded; SMS and WhatsApp reminders and resident portals are Non-Goals | CON-03, PRD Non-Goals |

## 2. Alternatives considered

**How the Warden logs in**

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| No login | Simplest | Goes against NFR-05. Anyone who opens the system on any device sees everything | Rejected |
| **One password for the Warden** | Simple to explain and build; works on any device | If the password is guessed or shared, everything is exposed | **Selected** |
| Sign in with an outside account, for example Google | Familiar to many people | Adds an outside service the PRD does not mention, needs internet access, and needs the Warden to have that kind of account | Rejected |
| Password plus an extra code | Stronger security | Most work to build; the code needs a way to reach the Warden; clashes with the PRD exclusion of SMS and WhatsApp messages | Rejected |
| Personal logins with different access levels | Flexible | There is only one user, so there is nobody to separate | Rejected |

**Where the sign-in check happens**

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| **Authentication checks every request first, in front of all other components** | The other components trust that anything reaching them is already signed in, so they stay simple | A mistake in Authentication would expose everything behind it | **Selected** |
| Each component asks Authentication every time | More careful | More to build, and easy to forget in one component | Rejected |

## 3. Decision

1. **Login:** one password for the one Warden account, usable on any device.
2. **Where the check happens:** Authentication checks every request first, in front of all other components. This covers every incoming request from the Warden's device. Conversations between components happen inside the application after that check and do not pass through Authentication again. Signing in and asking for a password reset are the only requests allowed before sign-in.
3. **Staying signed in:** until the Warden signs out.
4. **Forgotten password:** Authentication sends a reset link by email, directly to the outside email service. There is no separate email component. The link works once and expires after 30 minutes.
5. **Repeated wrong passwords:** after 5 wrong passwords in a row, the account is locked until the password is reset by email.
6. **Password storage:** the password is stored only as a salted hash (for example bcrypt or Argon2). It is never stored, logged or shown in readable form.
7. **Activity records:**
   - Authentication records every sign-in, including failed attempts.
   - Each component that changes information records its own changes in its own activity record.
   - Activity records can never be edited.
   - The Warden may delete activity records older than 12 months. Every deletion leaves a note that activity records were deleted, without keeping their contents.
   - CSV exports are not recorded.
8. **Where the data is stored:** the Warden's email address, the password hash, the wrong-password count and lock state, the reset link details and all activity records are stored in the same SQLite database as the hostel data (ADR-002, point 8). Authentication owns the login data and the sign-in record. Each other component owns its own activity record.

## 4. Rationale

- Only one person uses the system, so one account is enough, and it is simple to explain and to build.
- The email reset lets the Warden fix a forgotten password without help.
- Putting the sign-in check in front of everything means no component can be reached by accident without it, and the other components stay simple because they do not check it themselves.
- Storing only a hash means that even if the database file is copied, the password cannot be read.
- Activity records let the Warden see what changed and when, which matters because the system holds money records.

## 5. Trade-offs and consequences

**Positive**
- Simple for the Warden to use every day.
- The Warden can recover from a forgotten password without help.
- Other components stay simple because they trust Authentication.
- Every change and every sign-in can be traced.

**Negative / accepted limits**
- With a single password, if it is guessed or shared, everything is exposed.
- Staying signed in until sign-out means a lost or unlocked device stays open. This is the weakest option for financial information and was chosen knowingly, to keep daily use simple.
- Locking after 5 wrong passwords means a few typos in a row force a full reset, and the Warden depends on email working. Anyone who types wrong passwords on purpose can also lock the Warden out until the reset.
- Email reset adds an outside connection that the PRD does not mention.
- Because the other components trust Authentication completely, a mistake in Authentication would expose everything behind it.
- Activity records are more to build and store.

**Constraints this places on the AI agent (carried into AGENTS.md)**
- Only Authentication may connect to the outside email service, and only to send password reset links.
- Never store, show or log a password or reset token in readable form.
- Read email service credentials and other secrets from environment settings. Never hardcode or commit them.
- Do not change the login method, number of accounts, lockout, reset or session rules without human approval.

## 6. Assumptions and open questions

- **Assumption:** only the Warden uses the system, on one account.
- **Assumption:** the system is used on more than one device (OQ-16).
- **Assumption:** the Warden's email address is stored for password reset.
- **Open:** which outside email service is used, and who sets it up.
- **Open (NFR-05, OQ-10, OQ-16):** the PRD still leaves the login method and platform open. If the client's answer differs from our assumptions, this ADR is the record to update.
