# Hostel Warden Dashboard

A local hostel-management app that gives the Warden one place to manage residents, rooms, rent payments, visitors, maintenance, and monthly reports.

The project is a single-user academic/demo application. It runs on the Warden's computer, stores data in one local SQLite database, and is only exposed on `127.0.0.1`.

## What it does

- **Dashboard:** View monthly rent and occupancy summaries, then inspect the Residents behind supported metrics.
- **Residents:** Create and update Resident records, assign or transfer Active Residents, and mark Residents Departed.
- **Rooms:** View Rooms grouped by floor, see Occupied or Vacant status and available beds, and inspect Room and Resident details.
- **Payments:** Initialize monthly Payment Records and mark a full month's rent as Paid after confirmation.
- **Payment timeline:** Search by Resident ID to view monthly status, due dates, grace periods, and applicable late fees.
- **Visitors:** Check visitors in and out, see current visits, and search visitor history.
- **Maintenance:** Record Room issues, update their status, and view Room maintenance history.
- **Reports:** Download a read-only CSV rent-collection report for a selected month.
- **Authentication:** Protect the Warden workspace with a single account, password lockout, and optional email password reset.

Room Status is calculated from Active Resident assignments. It is not stored and is not based on Payment Status. Payment Status is managed separately by Payment Management.

## Screenshots and demo

The app is currently a local-only experience; there is no hosted demo URL. For a portfolio presentation, use screenshots or a short screen recording with synthetic data. Do not show real Resident details, credentials, or payment information.

## Technology

- Node.js `26.13.1`
- npm `11.20.0`
- React `19.3.1`
- Express `5.3.0`
- SQLite through `better-sqlite3`
- Vite `8.3.8`

Dependencies are pinned in `package-lock.json`. The frontend and backend run together as one application.

## Run locally on Windows

### 1. Install the required tools

Install Node.js `26.13.1` with npm `11.20.0`. In PowerShell, confirm the versions:

```powershell
node --version
npm.cmd --version
```

### 2. Install dependencies

From the project directory:

```powershell
npm.cmd ci
```

### 3. Configure the local Warden account

Create `.env` from the example only if you do not already have a local `.env` file:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Set `WARDEN_EMAIL` and `WARDEN_INITIAL_PASSWORD` to local test credentials. Generate a session secret with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copy the generated value into `SESSION_SECRET` in `.env`. Keep `.env` private and never commit or share its contents.

On the first run, the app creates one Warden account from these settings. If a local account already exists in the database, changing `WARDEN_INITIAL_PASSWORD` does not replace its password. Use the app's password-reset flow to change an existing account's password.

Email settings in `.env` are only needed to test password-reset email delivery. Without valid SMTP settings, the rest of the local app can run, but password-reset email cannot be delivered.

### 4. Start the development app

```powershell
npm.cmd run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) in your browser. Keep the terminal open while using the app. Press `Ctrl+C` in that terminal to stop it.

The server intentionally binds to `127.0.0.1`; it is not configured for access from other computers on a network.

### Production build

To build and run the production version locally:

```powershell
npm.cmd run build
npm.cmd start
```

Then open [http://127.0.0.1:3000](http://127.0.0.1:3000).

## How to test the features

Use the **same local Warden login** for every page. The app does not need a separate login per feature. Data entered through the app is saved in the local database and remains available after you restart the server.

There is no sample-data file or automatic Resident/Room import. For a realistic walkthrough, enter a small set of **fictional** records through the screens:

1. **Rooms:** Create a few Rooms on different floors. Capacity is fixed at four beds.
2. **Residents:** Add fictional Residents and assign them to Rooms. Try one Departed Resident to see that they remain in history but do not count as occupying a Room.
3. **Room Map:** Check floor grouping, Occupied/Vacant styling, available-bed indicators, and the Resident details shown for a selected Room.
4. **Dashboard:** Select a month and review the rent, Resident, and Room summaries.
5. **Payments:** Open a billing month and follow the initialization flow for any missing records. Mark one record as Paid using the confirmation action; the Warden does not enter a payment amount.
6. **Resident search and timeline:** Search for a fictional Resident ID and inspect the monthly payment timeline.
7. **Visitors:** Check in a visitor against an Active Resident, check them out, and try the history filters.
8. **Maintenance:** Create a maintenance record for a Room, update its status, resolve it, and reopen it if needed.
9. **Reports:** Select a month and download its CSV. Report Export reads data from the owning components and does not change records.

Keep all test names, Resident IDs, deposits, and payment activity fictional. Do not use this demo database as a live hostel or financial record.

The SQLite database is stored outside the repository at:

```text
%LOCALAPPDATA%\HostelWardenDashboard\hostel-warden.sqlite
```

This keeps local records and database files out of Git. The app uses the same local database across sign-ins and restarts for the current Windows user.

## Run checks

```powershell
npm.cmd test
npm.cmd run build
```

Tests use isolated databases and synthetic fixtures. They do not use the local demo database.

## Architecture

The application is a modular monolith with eight components:

| Component | Responsibility |
|---|---|
| Authentication | Warden sign-in, sessions, lockout, and password reset |
| Resident Management | Resident profiles, assignments, transfers, and departures |
| Room Management | Room records, floor map, occupancy, and Room details |
| Payment Management | Monthly Payment Records, Mark as Paid, and payment calculations |
| Visitor Log | Visitor check-in, checkout, and history |
| Maintenance Tracking | Room maintenance records, statuses, and history |
| Dashboard and Search | Read-only dashboard summaries and Resident search |
| Report Export | Read-only monthly CSV generation |

Each component owns its data and exposes a public interface to other components. The app uses one SQLite database; Room Status, dashboard totals, and report totals are calculated rather than stored.

## Security and local configuration

- Only one Warden account is supported.
- Passwords are stored as salted bcrypt hashes.
- Five consecutive incorrect password attempts lock the account until its password is reset.
- Password-reset links are single-use and expire after 30 minutes.
- Email credentials, session secrets, and initial account settings belong in the untracked `.env` file.
- The database is local to the Windows user and must not be committed.
- This project is intended for local demonstration and coursework, not as a production-hosted service.

## Project documentation

- [Product requirements](./PRD.md)
- [Architecture](./Architecture.md)
- [Architecture decisions](./ADR-001-architecture-style.md), [persistence](./ADR-002-data-persistence.md), [authentication](./ADR-003-authentication-boundary.md), and [project structure](./ADR-004-project-structure.md)
- [Implementation plan](./plan.md)
- [Decisions and assumptions](./decisions-assumptions.md)
