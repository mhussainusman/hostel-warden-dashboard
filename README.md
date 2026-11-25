# Hostel Management System

Existing D3 context remains authoritative and unchanged: PRD.md, Architecture.md, AGENTS.md, and ADR-001 through ADR-004.

## Current state

- S01 provides the runnable Authentication foundation; no other product slices are implemented.
- The focused Authentication tests and React production build passed in the coding environment under Node.js 24.18.0 / npm 11.16.0. The user reports that approved-runtime tests, reset-email checks, and running the local app all succeeded.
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
- plan.md is the current plan (plan-v08); plan-v01.md is its unchanged initial snapshot; plan-v02.md through plan-v07.md preserve earlier versions. Preserve future meaningful versions as plan-v09.md, etc.
- Use four member chats described in plan.md and record genuine references. Do not invent prompts, results, tests, or contributions.



