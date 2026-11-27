# Hostel Management System

Existing D3 context remains authoritative and unchanged: PRD.md, Architecture.md, AGENTS.md, and ADR-001 through ADR-004.

## Current state

- S01–S04 are accepted. S05 (monthly Payment Record initialization and Mark as Paid) and S06 (resident Payment Timeline) are implemented and verified; user review/acceptance is pending. S07–S13 remain incomplete.
- S05 initializes Unpaid records only after explicit Warden action for the selected billing month. The first initialization collects each Active Resident's rent; later months carry forward each Resident's latest recorded rent. The monthly due date is the 7th.
- Mark as Paid requires confirmation, records full rent and the payment date, refuses duplicates, and has no amount entry or undo/correction flow. Payment Management alone changes Payment Records; each change and its activity record share a transaction.
- S06 displays the selected Resident's timeline in Dashboard and Search. Payment Management supplies status, due dates, grace-period end, and late fees; the screen is read-only and contains no payment calculations. Active timelines run from Join Date through the current month; Departed timelines fall back to the last saved Payment Record month and visibly flag that unresolved cutoff because Resident Management exposes no departure timestamp.
- Latest observed checks: focused S06 timeline tests 5/5 passed; focused S05/S06 tests 14/14 passed; full suite 41/41 passed; Vite production build succeeded. Node.js v26.13.1 / npm 11.20.0. Git diff check could not run because Git was unavailable in the coding environment.
- S01 was accepted by the user on 25 November 2026 after they reported that approved-runtime tests, authentication/reset checks, and the local app run passed.
- The approved stack is React + Node.js + one SQLite database in a localhost-only application.
- Demo data must be synthetic only. Do not use the demo as a live financial record.

## Project context

Review PRD.md, Architecture.md, AGENTS.md, ADR-001-architecture-style.md, ADR-002-data-persistence.md, ADR-003-authentication-boundary.md, ADR-004-project-structure.md, plan.md, and decisions-assumptions.md.

The approved code tree and exact library pins are in plan.md. Authentication's minimal SQLite schema was approved before implementation; any further database schema change still requires human approval.

## Local run instructions

Use the approved Node.js 26.13.1 and npm 11.20.0 toolchain. The database is created outside the repository at `%LOCALAPPDATA%\HostelWardenDashboard\hostel-warden.sqlite`.

1. Copy `.env.example` to `.env` with `Copy-Item .env.example .env`.
2. Set `WARDEN_EMAIL` and `WARDEN_INITIAL_PASSWORD` in `.env`. Generate a random `SESSION_SECRET` locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Never share or commit `.env`; remove `WARDEN_INITIAL_PASSWORD` after the first account is seeded.
3. Configure the dedicated Gmail account locally: set `SMTP_USER` and `SMTP_APP_PASSWORD` after enabling 2-Step Verification and creating its App Password. Do not paste credentials into chat. Without SMTP configuration, reset requests for the Warden account return an explicit configuration/delivery error.
4. Install the approved pins from the lockfile with `npm.cmd ci`.
5. Run checks with `npm.cmd test` and `npm.cmd run build`.
6. Start the combined localhost-only development app with `npm.cmd run dev`, then open `http://127.0.0.1:3000`. For the built app, run `npm.cmd start` after `npm.cmd run build`.

The first start creates the one Warden account using the local initial credentials. Passwords are stored only as bcrypt hashes. Authentication sessions, reset-token digests, and sign-in activity use the same SQLite database.

## Evidence and plan history

- Record actual slice loops in workflow-evidence-log.md.
- Record actual member work in group-contribution-log.md.
- Complete final-project-report.md only after implementation results exist.
- plan.md is the living plan (current version: plan-v18). plan-v01.md through plan-v17.md preserve prior meaningful versions; before the next meaningful plan change, preserve this version as plan-v18.md, then advance plan.md.
- Use four member chats described in plan.md and record genuine references. Do not invent prompts, results, tests, or contributions.



