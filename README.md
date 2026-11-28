# Hostel Management System

Existing D3 context remains authoritative and unchanged: PRD.md, Architecture.md, AGENTS.md, and ADR-001 through ADR-004.

## Current state

- S01–S13 are accepted. S05 (monthly Payment Record initialization and Mark as Paid) and S06 (Resident Payment Timeline) were accepted by the user on 27 November 2026.
- The app provides Warden authentication, Resident and Room management, payment records and timelines, a dashboard and Resident search, Visitor Log, Maintenance Tracking and history, and a monthly rent collection CSV export.
- Report Export uses only saved Payment Records for the selected month, includes Active and Departed Residents with records, gets Room Number through Room Management, and uses Payment Management for fees and totals. It is read-only.
- Latest full checks: `npm.cmd test` passed 95/95; `npm.cmd run build` succeeded; `git diff --check` passed. These checks used Node.js v24.21.0 and npm 11.19.0. The approved target toolchain is Node.js 26.13.1 and npm 11.20.0, so rerun final checks on that toolchain before submission.
- S11–S13 are integrated into `main`; S13 was accepted after the user reviewed November and December CSV exports on 27 November 2026.
- Demo data must be synthetic only. Do not use the demo as a live financial record.

## Project context

Review PRD.md, Architecture.md, AGENTS.md, ADR-001-architecture-style.md, ADR-002-data-persistence.md, ADR-003-authentication-boundary.md, ADR-004-project-structure.md, plan.md, and decisions-assumptions.md.

The approved code tree and exact library pins are in plan.md. Authentication's minimal SQLite schema was approved before implementation; any further database schema change still requires human approval.

## Local run instructions

Use the approved Node.js 26.13.1 and npm 11.20.0 toolchain. The database is created outside the repository at `%LOCALAPPDATA%\HostelWardenDashboard\hostel-warden.sqlite`.

1. Copy `.env.example` to `.env` with `Copy-Item .env.example .env` if `.env` does not exist.
2. Set `WARDEN_EMAIL` and `WARDEN_INITIAL_PASSWORD` in `.env` only when creating the first Warden account. Generate a random `SESSION_SECRET` locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Never share or commit `.env`; remove `WARDEN_INITIAL_PASSWORD` after the first account is seeded.
3. Configure the dedicated Gmail account locally: set `SMTP_USER` and `SMTP_APP_PASSWORD` after enabling 2-Step Verification and creating its App Password. Do not paste credentials into chat. Without SMTP configuration, password-reset requests return an explicit configuration/delivery error.
4. Install the approved pins from the lockfile with `npm.cmd ci`.
5. Run checks with `npm.cmd test` and `npm.cmd run build`.
6. Start the combined localhost-only development app with `npm.cmd run dev`, then open `http://127.0.0.1:3000`. For the built app, run `npm.cmd start` after `npm.cmd run build`.

The first start creates the one Warden account using the local initial credentials. Passwords are stored only as bcrypt hashes. Authentication sessions, reset-token digests, and sign-in activity use the same SQLite database.

## Evidence and plan history

- Record actual slice loops in workflow-evidence-log.md.
- Record actual member work in group-contribution-log.md.
- Complete final-project-report.md using verified results and actual member/course information; do not invent prompts, results, tests, or contributions.
- plan.md is the living plan (current version: plan-v25). Numbered plan files preserve prior meaningful versions and branch-specific snapshots.
- plan.md is the living plan (current version: plan-v26); plan-v25.md preserves the pre-acceptance version.