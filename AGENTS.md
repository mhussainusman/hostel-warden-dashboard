## **AGENTS.md \- Hostel Management System**

## **1\. Project Intent and References**

* **Product intent:** Build the Hostel Management System. It gives one hostel warden a single, consistent place to see Residents, Rooms and Payment Records, replacing scattered Excel files. It has a dashboard with a room map, Resident ID search with a Payment Timeline, a Visitor Log, Maintenance Records and a Monthly Rent Collection Report (CSV). Scale: about 80 to 100 Residents, one hostel.   
* **Primary user:** The Warden, the only confirmed user. Residents are stored in the system but never use it. No resident or guardian portal exists.   
* **Source of requirements:** PRD.md (validated, v1.1)  
* **Architecture:** architecture.md  
* **Decisions:** ADR-001 to ADR-004 (ADR folder)

### **2\. Architectural Style and General Rules**

* **Architectural style:** Modular monolith (ADR-001)   
* **General rules:**  
* Do not create microservices, separate servers per component, message queues or serverless functions.  
* Keep the code modular. Put each component’s code in its own folder and keep its logic inside it.  
* Each kind of data has one owning component. Only the owner changes it.  
* Components talk only through the public interfaces and the approved conversations in architecture.md Section 7.1. Never reach into another component’s internals or data.  
* Keep business rules in the owning component’s business-rule layer, and never repeat them in the screen, Dashboard and Search or Report Export. The grace period, the late fee, full payment only and one payment per month belong to Payment Management.  
* Dashboard and Search and Report Export are read-only. They must never insert, update or delete anything.  
* Never mix Room Status and Payment Status. Show them side by side only.  
* Payments are recorded only by the Mark as Paid action on Payment Management’s own screen (FR-12). No amount is typed in. Do not build any other payment-entry screen.  
* Every component, class and route must have a header comment naming the FR or NFR it serves, for example `// FR-16, BR-08`.  
* For a PRD open question (OQ-xx), use the smallest possible assumption and mark it `// ASSUMPTION OQ-xx: ...`. If the assumption changes behaviour the Warden would notice, stop and ask (see Section 8).  
* Do not build features outside the PRD: partial payments, payment gateways, SMS or WhatsApp, resident or guardian portals, complaints or a chatbot.  
* Do not change the main project layout without human approval.  
    
* **Agreed technologies (only where already decided and justified):**   
* SQLite for storage (ADR-002).  
* JavaScript: Node.js backend and React front end, deployed together as one unit (ADR-001, ADR-004). This stack is the team’s proposal and is pending confirmation under OQ-16. Do not change it without human approval. React must call the backend only through the defined interfaces and never access data directly.  
* Passwords are stored as salted bcrypt or Argon2 hashes (ADR-003).  
* An external email service is used only for password-reset links (ADR-003).  
* Use only the libraries the team has approved (ADR-004 point 9), and  the agreed stack.


### **3\. Data Rules**

**3.1 Storage**

* Use **one SQLite database file** as the only data store.  
* Do **not** introduce another database, ORM, cache, file-based store or external storage service without raising it as an architectural decision for human approval.  
* Do **not** use browser storage or spreadsheet files (including Google Sheets) as a data store.

**3.2 Data access boundary**

* Only the data access part of a component may read from or write to the database. All the data access parts together are the Data Access Layer (ADR-002, ADR-004).  
* Each data access part may touch only its own component’s tables.  
* Screens, application logic and business rules never touch the database. Dashboard and Search and Report Export never touch it at all. They ask the owners.  
* A data access part only stores and loads data. It must not contain business rules.


**3.3 Ownership**

* Each component owns its own data. **Only the owning component may change it.**  
* A component that needs another component’s data must **ask the owner through its interface**. It must not read or write the owner’s tables directly.

| Component | Owns |
| ----- | ----- |
| Resident Management | Resident records (Resident ID, profile, assigned Room ID, Join Date, Security Deposit, Resident Status) |
| Room Management | Rooms and their capacity (4 beds). Room Status is calculated and not stored |
| Payment Management | Payment Records and Payment Status |
| Visitor Log | Visitor Records |
| Maintenance Tracking | Maintenance Records and Maintenance Status |
| Authentication | Warden account (email address, password stored only as a salted hash), wrong-password count and lock state, password reset link details, sign-in activity record, sessions  |
| Dashboard and Search, Report Export | Nothing (read-only) |

Resident Management, Room Management, Payment Management, Visitor Log and Maintenance Tracking each also own their own activity record. Activity records are never edited (ADR-003). 

**3.4 Separation rules**

* **Room Status and Payment Status are independent.** Never derive one from the other (NFR-04).  
* **Maintenance Records belong to the Room**, never to a Resident (BR-07).  
* **Resident rules (FR-10, FR-11):** Resident Status is Active or Departed. A Departed Resident keeps payment and visitor history. A transfer changes the assigned Room ID. A room holds at most 4 Active Residents.  
* **Visitor Log rules (FR-14):** the check-out time is empty until the visitor leaves; refuse an unknown or Departed Resident ID; refuse a duplicate active check-in.  
* **Maintenance rules (FR-15):** a resolution date is required when a record is Resolved; a Resolved record may be reopened to In Progress.  
* **Security Deposit** is stored separately and never merged into rent dues (BR-05).  
* A **Visitor Record** stores a Resident ID and checks it through Resident Management.

**3.5 Calculated values**

* **Never store** the late fee, the currently checked-in visitors list, report totals or Room Status. Calculate them when needed. Room Status is Occupied when at least one Active Resident is assigned to the room, otherwise Vacant. Total rent collected and outstanding dues (rent plus late fees of Unpaid months) are worked out by Payment Management when asked (FR-16).  
* Keep the late-fee rule in **one place**: PKR 500 per day from the 8th day after the due date (BR-01).

**3.6 Read-only components**

* **Report Export** must never create, update or delete any record, and must never touch the database. It asks the owning components through their interfaces (BR-08, CON-06).   
* **Dashboard and Search** only read.

**3.7 Saving and failures**

* Every save is **one transaction**: it fully succeeds or fully fails.  
* On failure: show a clear error, keep the entered data on the form for a retry, and show only successfully saved data.  
* Do not build a background “sync” between copies of data. There is one store.

### **4\. Component Boundaries and Interface Rules**

* **Components and responsibilities the agent must preserve:** Build exactly eight components: Authentication, Resident Management, Room Management, Payment Management, Visitor Log, Maintenance Tracking, Dashboard and Search, and Report Export. Preserve each component's responsibilities and data ownership as defined in architecture.md Section 6\. Do not add, remove, merge, split or rename components without human approval.  
* **Allowed interactions:** Allow only the 13 conversations defined in architecture.md Section 7.1. Every component must request information through the owning component's interface. Route every incoming request from the Warden’s device through Authentication first. The 13 conversations between components happen inside the application after that check and do not pass through Authentication again. Only signing in and asking for a password reset can be reached before sign-in (ADR-003).Every conversation is a question only. An answering component answers from its own data and must not call a third component, with one exception: Room Management may ask Resident Management for the Active Residents of a room when it works out Room Status (ADR-001, R6).   
* **Banned interactions:** Do not allow any conversation outside the 13 approved interactions. Components must never directly read or modify another component's information. Dashboard and Search and Report Export must remain read-only. Never allow Room Management to change Payment Status or Payment Management to change Room Status.  
* **Dependency and interface rules:** Each component must access only its own information through the Data Access Layer. Never access another component's database tables directly or maintain copies of another component's data. Before saving, require confirmation from the owning component for Resident IDs and Room IDs as defined in architecture.md Sections 6 and 7\.


### **5\. Security and External Connection Rules**

* **Login and access rules:** Only the Warden may use the system. Maintain one account with one password. Authentication must check every request before allowing access to other components. Keep the Warden signed in until they sign out. Allow password reset through an email link that works once and expires after 30 minutes. Lock the account after 5 consecutive incorrect password attempts until the password is reset by email.  
* **Security guardrails:** Store passwords only as salted hashes using bcrypt or Argon2. Never store, display, log or return passwords in readable form. Record every sign-in attempt, including failed attempts. Each component that changes information must maintain its own activity record. Activity records must never be edited. Only the Warden may delete activity records older than 12 months, and every deletion must leave a note without retaining the deleted contents. Read email service credentials and other secrets from environment settings. Never hardcode or commit secrets. See ADR-003.  
* **Allowed outside connections:** Only Authentication may connect to an external email service to send password reset links. Report Export may generate a monthly CSV file for the Warden to download (FR-16). The Warden may access the system through their own devices (an assumption recorded in ADR-003). Do not introduce any other external connections without human approval.


### **6\. Project Structure and Conventions**

**Folder layout:**

* Before writing any code, propose the full folder tree and wait for human approval (ADR-004). Do not start building until it is approved.  
* Create one top-level folder per component. Use exactly eight, matching the names in architecture.md: Authentication, Resident Management, Room Management, Payment Management, Visitor Log, Maintenance Tracking, Dashboard and Search, Report Export.  
* Inside each component folder, keep four parts apart:  
  * screens (React)  
  * application logic  
  * business rules  
  * data access  
* Screens must hold no business rules.  
* Dashboard and Search and Report Export have only screens and application logic. They have no data access part and no business rules part.  
* Only the data access part may touch the database. All the data access parts together are the Data Access Layer of ADR-002.  
* Each component has one public entry point (`index.js`, the server-side interface). Other components may call only that entry point, never its inner files or tables. React screens are loaded only by the client composition root and never imported by another component. Screens talk to the backend only through server routes, never by importing application logic, business rules or data access.  
* A small shared folder is allowed for plain helpers, such as the database connection. It must hold no business rules and no component data. Only data access parts may import the database connection. Start with the database connection helper only, and ask before adding any other shared helper.  
* A small composition root is allowed at the project root (the server start-up file and the React entry file). It only connects each component’s public entry point to routes and screens, with Authentication first. At start-up it hands each component the public interfaces it is allowed to ask (for example Resident Management and Room Management receive each other’s), so no module import cycles are created. Routes are registered here. Each component’s `index.js` exposes handler functions and never registers routes itself. It holds no business rules, no component data and calls no use cases. It is not a ninth component.  
* Dependencies must follow ADR-001 rule R6 only. Every conversation is a question only, and an answering component must never call a third component to answer. The only allowed call chain is Room Management asking Resident Management while it works out Room Status. Loops on paper (for example Room Management → Payment Management → Resident Management → Room Management) are allowed, because every answer comes from the answering component’s own data. The rule is “no call chains”, not “no loops”. Resident Management and Room Management are the only pair that asks each other directly. Dashboard and Search and Report Export must have no write path.  
* Frontend and backend are deployed together as one unit (ADR-001, ADR-004). Do not split them into separate servers.

**Naming conventions:**

* Folder and file names must match the component names in architecture.md, written in lowercase with hyphens, for example `payment-management`.  
* Use the exact shared names from architecture.md (Resident ID, Room ID, Room Status, Payment Status, Payment Record, and so on) for code names. Do not invent synonyms.  
* Name the public entry point the same way in every component, for example `index.js`.  
* Every component, class and route must have a header comment naming the FR or NFR it serves (see Section 2).

**Where each component lives:** each component lives only in its own folder.

| Component | Folder (proposed name) |
| :---- | :---- |
| Authentication | authentication |
| Resident Management | resident-management |
| Room Management | room-management |
| Payment Management | payment-management |
| Visitor Log | visitor-log |
| Maintenance Tracking | maintenance-tracking |
| Dashboard and Search | dashboard-and-search |
| Report Export | report-export |

* Payment rules (grace period, late fee, full payment only, one payment per month) must exist only in `payment-management` (BR-01, BR-02, BR-04).  
* No other folder may repeat them.

### **7\. Actions Requiring Human Approval**

The agent must **ask a human before**:

* Changing the architectural style: splitting the system into separately deployed parts, or adding microservices, serverless functions, message queues or separate servers per component (ADR-001). (Member 1\)  
* Turning any of the 13 conversations from a question into a request that changes another component’s data, or making a component call a third component in order to answer a question (ADR-001, R6). (Member 1\)  
* Building any feature that does not trace back to an FR or NFR in PRD.md, including the out-of-scope items: partial payments, payment gateways, SMS or WhatsApp reminders, resident or guardian portals, complaint management and a chatbot. (Member 1\)  
* Resolving a PRD open question (OQ-xx) with anything beyond the smallest assumption, or deciding how a still-open item works, such as what happens when a save fails (OQ-14) or how a wrong Mark as Paid is undone (OQ-22). (Member 1\)  
* Editing PRD.md, architecture.md, any ADR file or AGENTS.md. (Member 1\)  
* Adding any new framework, database, ORM, cache or external storage service. (Member 2\)  
* Changing the database schema (adding, removing or renaming tables or fields). (Member 2\)  
* Changing which component owns which data. (Member 2\)  
* Letting anything other than a component’s data access part touch the database, letting a data access part touch another component’s tables, or giving Report Export or Dashboard and Search any write access or database access (BR-08, CON-06). (Member 2\)   
* Adding any payment-entry screen or mechanism other than the Mark as Paid action in Payment Management (FR-12; FR-13 is rejected), or letting any component other than Payment Management change a Payment Record. (Member 2\)  
* Changing how late fees are calculated, including the PKR 500-per-day rate, the 7-day grace period and the first fee on day 8 (BR-01). (Member 2\)  
* Deleting or purging any resident, payment, visitor or maintenance records (Departed Residents keep their records, FR-10). (Member 2\)  
* Storing any new type of personal or financial data. (Member 2\)  
* Storing Room Status, or adding any way for a component to set it. Room Status is calculated by Room Management from the Active Residents assigned to the room (ADR-001 A-ARCH-04). (Member 2\)   
* Changing the main project layout. (Member 1\)  
* Changing the authentication method, number of accounts, login requirements or access permissions defined in ADR-003. (Member 3\)  
* Changing the password hashing, account lockout, password reset or session rules. (Member 3\)  
* Adding a new external service or changing how Authentication communicates with the email service. (Member 3\)  
* Changing activity record rules, including what gets recorded, who may delete activity records or the 12-month retention rule. (Member 3\)  
* Storing passwords in readable form or exposing credentials, reset tokens or other secrets. (Member 3\)  
* Adding a ninth component, or adding, removing, merging, splitting or renaming any of the eight. (Member 4\)  
* Changing the approved folder tree, or moving code from one component folder into another. (Member 4\)  
* Putting any code in the shared folder other than plain helpers (no business rules, no component data), or putting anything in the composition root other than wiring. (Member 4\)  
* Letting a component use another component’s inner files instead of its public entry point. (Member 4\)  
* Adding or changing any dependency between components that is not one of the 13 conversations in architecture.md Section 7.1. (Member 4\)  
* Adding or swapping any library that the team has not approved (ADR-004 point 9), or anything outside the agreed stack. (Member 4\)   
* Putting any payment rule (grace period, late fee) outside Payment Management. (Member 4\)

### **8\. Handling Ambiguity and Conflicts**

* If a requirement touches an open PRD question (OQ-xx), follow the assumption rule in Section 2\. Stop and ask only if the assumption would change what the Warden sees or does   
* If these instructions conflict with the PRD, architecture.md or an ADR, **do not choose silently**. Report the conflict and wait for a human decision.  
* If the task is unclear, make the smallest safe assumption, mark it `// ASSUMPTION: ...`, and list it in your reply. If the assumption would change what the Warden sees or does, stop and ask first.  
* Before you finish any task, check your own work against the checks in ADR-004 Section 6\. Report any failed check instead of hiding it.  
* When you are unsure which component owns something, check architecture.md Section 6\. Never decide by yourself.  
* When you stop to ask, say which document and section is involved (PRD, architecture.md or ADR), and give the options.

### **9\. Respecting ADRs**

* Respect all accepted ADRs. Do not work around them.  
* If a task seems to need a decision that an ADR already covers differently, stop and raise it as a proposed architectural change for human approval.  
* ADR list: ADR-001 Architecture style, ADR-002 Data persistence, ADR-003 Authentication and security boundary, ADR-004 Project structure and conventions.

