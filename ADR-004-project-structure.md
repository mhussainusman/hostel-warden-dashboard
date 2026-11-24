# ADR-004: Project Structure That Mirrors the Components and Protects Their Boundaries

- **Status:** Accepted
- **Date:** 10 November 2026
- **Owner:** Member 4
- **Related drivers:** D8 (boundaries must be checkable and readable by an AI agent) from ADR-001. It supports NFR-04 / BR-03 (status separation), BR-08 / CON-06 (read-only export), and BR-01, BR-02, BR-04 (payment rules in one place).
- **Related ADRs:** ADR-001 (rules R1 to R6, and the technology assumption A-ARCH-01), ADR-002 (Data Access Layer), ADR-003 (access boundary)

## 1. Context

ADR-001 decided the eight components (section 5.1) and the rules between them. ADR-003 defines Authentication and its security rules in more detail. ADR-001 (A-ARCH-01) also proposes the technology stack, which this ADR records. The team uses these names for the components: Resident Management, Room Management, Payment Management, Visitor Log, Maintenance Tracking, Dashboard and Search, Report Export, and Authentication. ADR-002 decided that only the Data Access Layer touches the database.

These decisions are only on paper. An AI coding agent will create the real project. If we give it no rule for how the project is organised, it may mix components together, repeat the payment rules in several places, or let one component reach into another's data. That would break R1 to R6 without anyone noticing. The structure must make the boundaries easy for the AI to follow and easy for humans to check.

## 2. Options considered

1. **No structure rule (the AI chooses the layout).**
   - (+) Nothing to write or maintain.
   - (-) This is the AI silently making an architecture decision. Boundaries have no fixed place in the code, so drift is hard to spot.
2. **Organise by technical layer** (all screens together, all logic together, all data access together).
   - (+) Common and simple to start with.
   - (-) A component's rules are spread across the project. It is hard to see who owns what, and hard to tell if Room Management has touched Payment Management. ADR-001 already rejected this style for the architecture.
3. **Structure that mirrors the components, with one public entry point each, checked by manual review (chosen).**
   - (+) Boundaries are visible in the project layout. A reviewer can see a wrong link quickly.
   - (+) Gives the AI clear places for each rule, so it can propose a structure and we can judge it.
   - (-) Needs discipline. Nothing stops a wrong link except people reviewing it.

## 3. Decision

The project structure must follow these rules. The exact folder tree is **not** fixed here. The AI proposes it and the team approves it.

1. **One part of the project per component** from ADR-001 section 5.1 and ADR-003: Resident Management, Room Management, Payment Management, Visitor Log, Maintenance Tracking, Dashboard and Search, Report Export, and Authentication. Names must match architecture.md exactly. Folder names use the same names in lowercase with hyphens, for example `payment-management`, as listed in AGENTS.md Section 6.
2. **One public entry point per component.** Other components may use only that entry point, never the component's inner files or tables (R2). The entry point (`index.js`) is the server-side interface. React screens are loaded only by the client composition root and are never imported by another component. Screens talk to the backend only through the routes the server exposes, and never import application logic, business rules or data access.
3. **Inside each component, keep four parts apart, as in ADR-001: screens, application logic, business rules and data access.** Screens hold no business rules. Only the data access part touches the database (ADR-002). Each component's data access part, taken together, is the Data Access Layer of ADR-002. Dashboard and Search and Report Export have no data access part, because they never touch the database, and no business rules part, because they hold no business rules. They keep only screens and application logic.
4. **Payment rules exist only in Payment Management** (R5). No other component repeats them.
5. **Dependencies follow R6 only.** R6 allows only the 13 listed conversations, and each one is a question. The answering component must not call a third component to answer. Resident Management and Room Management are the only pair that asks each other directly. Loops on paper, such as Room Management → Payment Management → Resident Management → Room Management, are allowed because every answer comes from the answering component's own data. What is forbidden is a call chain. Dashboard and Search and Report Export have no write path (R4).
6. **A small shared area is allowed** for plain helpers, such as the database connection. It holds no business rules and no component data. Only data access parts may import the database connection. Screens, application logic and business rules never do. The shared area starts with the database connection helper only, and every other helper needs team approval.
7. **Check by manual review.** The team reviews the AI's proposed structure using the checks in section 6 of this ADR. An automatic dependency tool is optional and is not required by this decision.
8. **Technology stack.** JavaScript with a Node.js backend and a React front end, built and deployed together as one unit (see ADR-001, A-ARCH-01). React calls the backend only through the component interfaces and never touches data directly. This choice stays subject to confirmation under OQ-16.
9. **Libraries: the AI proposes, the team approves.** This ADR does not fix a library list. The AI proposes the libraries it needs (for example the SQLite driver, the backend framework, password hashing, email sending, the front-end build tool and the package manager) and the team approves each one before it is used. Libraries must fit ADR-002 (SQLite) and ADR-003 (salted bcrypt or Argon2, email only for password reset). The same approach is used for the folder tree.
10. **A small composition root is allowed at the project root** (the server start-up file and the React entry file). It only connects each component's public entry point to routes and screens, with Authentication first. Routes are registered in the server composition root. Each component's `index.js` exposes handler functions for its routes and never registers routes itself. At start-up it hands each component the public interfaces it is allowed to ask (for example Resident Management and Room Management receive each other's), so no module import cycles are created. It calls no use cases itself. It holds no business rules, no component data and no calls from one component to another. It is not a ninth component.

## 4. Rationale

- ADR-001 gives us rules (R1 to R6), but they only exist on paper. The AI will build the project from our documents, so the rules need a visible place in the code.
- If each component has its own part of the project, we can compare the AI's structure with architecture.md Section 6 one component at a time.
- We did not fix the exact folder tree. The assignment wants the AI to propose the structure and us to judge it. If we wrote the tree ourselves, we could not test whether our documents are clear enough.
- Each component has its own data access part, and together these parts are the Data Access Layer of ADR-002. ADR-001 (R1) says each component owns its data, and a single central database module used by every component would let components reach each other's tables.
- Organising by layer would spread the payment rules across the whole project. We already rejected that style in ADR-001, and it would make it harder to see if Room Management touches Payment Management.
- Manual review is enough for this project. There is one Warden, about 100 Residents, a student team and a short deadline. The assignment also asks us to check the AI's structure by hand.

## 5. Consequences

- **Good:**
  - We can check the AI's structure against architecture.md part by part.
  - The payment rules have one home, so the timeline, Dashboard and Search and Report Export cannot disagree.
  - Each component's data access part supports R1, because each component owns its own data.
- **Bad:**
  - Nothing stops a wrong link between components except someone noticing it in review, so we could miss one.
  - Database code is repeated in each component instead of being in one place.
  - The shared helper area could become a hiding place for code that links components.
- **Risk:** the AI may add a ninth component or put a business rule in the shared area. We check for it using the list in section 6 of this ADR. We look at the shared area first.
- **Revisit when:** the AI keeps breaking the boundaries even after we improve our instructions to the AI (then we add an automatic dependency check), or the list of components changes.

## 6. Verification

Review the structure the AI proposes, and check:
- Does each of the eight components have its own part, with matching names?
- Does any component use another component's inner files or tables?
- Is any payment rule (grace period, late fee) found outside Payment Management?
- Is every call between components one of the 13 conversations, and is each one a question only, with no component calling a third component to answer?
- Is any loop between components kept alive by a call chain, meaning an answering component calls a third component, other than Room Management asking Resident Management when it works out Room Status?
- Do Dashboard and Search and Report Export contain any code that writes data?
- Does anything outside the data access part touch the database?
- Does the composition root hold anything except wiring (routes, screens, handing over public interfaces, Authentication first)?
- Do components get each other's interfaces from the composition root, with no module import cycles and no import of another component's inner files or screens?
- Does the shared area hold any business rule?
- Was any new component, framework, library or service added without approval, or any library used that is outside the agreed stack?

Record the answers in the AI Evaluation and Refinement Log.
