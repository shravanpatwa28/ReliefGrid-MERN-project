# ReliefGrid — Disaster Incident, Shelter & Resource Dispatch System

> **Frigga Cloud Software Developer Intern Technical Assessment**  
> Built with the **MERN Stack** (MongoDB, Express.js, React.js, Node.js).

---

## 1. Project Name & Description

**ReliefGrid** is a full-stack emergency operations and resource coordination platform designed to solve a practical disaster-response bottleneck: during floods, fires, cyclones, or urban emergencies, incoming SOS requests arrive through fragmented channels while relief shelters, medical units, and rescue assets lack unified real-time capacity tracking.

ReliefGrid connects **public SOS emergency intake** with a **JWT-authenticated Coordinator Operations Console** that tracks incident triage lifecycles, prevents concurrent over-allocation of shelter beds or supplies through atomic MongoDB updates, and records an auditable response timeline.

---

## 2. Features & Functionality

### Public Emergency Intake & Situational Visibility
- **Submit SOS Incident Reports (`POST /api/incidents`)**: Citizens or field scouts can report emergencies with disaster type, severity, operational zone, address, optional coordinates, affected headcount, and reporter contact details.
- **Live Situation Overview**: Real-time operational KPIs powered by MongoDB aggregations (active incidents, critical unresolved alerts, people impacted, available beds/supplies, and disaster type mix).
- **Search, Filter & Sort**: Filter incidents by status, severity, disaster type, zone, or keyword search (regex-escaped on the server), and sort by newest, highest severity, or most affected.

### Coordinator Triage & Atomic Resource Dispatch (JWT Authenticated)
- **Authentication & Demo Access**: Secure coordinator/responder registration and login (`bcryptjs` password hashing + JWT bearer tokens), plus a 1-click **Demo Login** button for quick evaluation.
- **Incident Lifecycle State Machine**: Enforces valid transitions across `Reported` → `Verified` → `Dispatched` → `Resolved` (plus reopening `Resolved` → `Verified`) with actor-attributed audit timeline entries.
- **Atomic Shelter & Resource Dispatch (`POST /api/incidents/:id/dispatch`)**:
  - Reserves capacity from online hubs (`Shelter`, `Medical`, `Food & Water`, `Rescue Team`, `Power & Comms`) using a guarded atomic MongoDB `findOneAndUpdate` (`capacityUsed + quantity <= capacityTotal`) and automatically updates hub status (`Available` → `Limited` at ≥75% → `Full` at 100%).
  - Includes a compensating rollback if saving the incident fails, preventing leaked capacity on standalone MongoDB instances.
- **Capacity Release & Hub Lifecycle Management**:
  - Coordinators can release individual allocations (`POST /api/incidents/:id/allocations/:allocationId/release`) or automatically release active allocations upon resolving an incident.
  - Full CRUD for Relief Hubs with `Offline` toggle and deletion guard (blocks deleting hubs with active unreleased incident allocations).

---

## 3. Technologies Used

| Layer | Technologies |
| --- | --- |
| **Database** | MongoDB 8.0, Mongoose 8 (indexes, virtuals, aggregation `$facet`, atomic pipeline updates) |
| **Backend** | Node.js 22, Express 4, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `morgan`, `dotenv` |
| **Frontend** | React 18, Vite 6, `lucide-react`, Context API, Fetch API client |
| **Testing** | Node.js built-in test runner (`node --test`), `supertest` |

---

## 4. Application Architecture

Detailed architecture diagrams, MongoDB schemas, API contracts, and known limitations are documented in [`docs/architecture.md`](docs/architecture.md).

```text
c:\frigga labs/
├── docs/
│   └── architecture.md        # System diagram, schemas, API table & known limitations
├── server/
│   ├── src/
│   │   ├── config/            # env.js, db.js
│   │   ├── controllers/       # authController.js, incidentController.js, resourceController.js
│   │   ├── middleware/        # auth.js, validate.js, errorHandler.js
│   │   ├── models/            # User.js, Incident.js, ReliefResource.js
│   │   ├── routes/            # healthRoutes.js, authRoutes.js, incidentRoutes.js, resourceRoutes.js
│   │   ├── utils/             # appError.js, asyncHandler.js, incidentTransitions.js, resourceStatus.js, regex.js
│   │   ├── app.js             # Express app factory
│   │   ├── server.js          # HTTP startup & graceful shutdown
│   │   └── seed.js            # Idempotent sample data seeder
│   └── tests/
│       ├── helpers/mongoHarness.js
│       └── api.test.js        # Integration tests against real MongoDB
├── client/
│   └── src/
│       ├── api/client.js      # Fetch wrapper & typed API modules
│       ├── context/AuthContext.jsx
│       ├── components/        # Navbar, MetricsOverview, IncidentFilters, IncidentList,
│       │                      # IncidentDetailModal, ReportSosModal, ResourcesPanel,
│       │                      # ResourceFormModal, AuthModal, Toast
│       ├── styles/app.css
│       └── utils/formatters.js
├── CODE0_WORKFLOW_GUIDE.md    # Tasks to execute & verify in VS Code with Code0 (frigga.code0)
└── package.json               # Root scripts (dev, seed, test, build)
```

### Known Limitations
1. **Standalone MongoDB Compatibility**: Uses single-document atomic guards with compensating rollback rather than multi-document ACID transactions (which require a MongoDB replica set).
2. **Manual / Action-Triggered Refresh**: UI refreshes metrics and lists immediately after user actions rather than streaming updates over WebSockets across multiple open browser tabs.
3. **Geospatial Coordinates**: Latitude/longitude pairs are validated and stored per incident, without rendering an external interactive tile map.

---

## 5. Setup & Installation Instructions

### Prerequisites
- **Node.js** v18+ (tested with Node v22.17.1)
- **MongoDB** Community Server running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas connection URI)

### Installation
1. Install root, server, and client dependencies:
   ```bash
   npm install
   cd server && npm install
   cd ../client && npm install
   cd ..
   ```
   *(On Windows PowerShell, if `npm.ps1` execution policy is restricted, run `npm.cmd` instead of `npm`, or use Command Prompt / Git Bash.)*
2. Configure environment variables:
   - Copy `server/.env.example` to `server/.env` and verify `MONGO_URI` and `JWT_SECRET`.
   - Copy `client/.env.example` to `client/.env` (optional; Vite proxies `/api` to `http://localhost:5000` by default).

---

## 6. Instructions to Run the Application

1. **Ensure MongoDB is running** on `127.0.0.1:27017` (or update `server/.env` `MONGO_URI`).
2. **Seed sample incidents, relief hubs, and demo coordinator account**:
   ```bash
   npm run seed
   ```
   Demo Coordinator Credentials:
   - **Email:** `coordinator@reliefgrid.org`
   - **Password:** `Relief@2026`
   *(Or click the **Demo Login** button inside the Coordinator Sign In modal.)*
3. **Start both Backend API (`:5000`) and Frontend (`:5173`)**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.
4. **Run Automated Integration Tests**:
   ```bash
   npm test
   ```
   *(Automatically connects to `TEST_MONGO_URI`, an active `127.0.0.1:27017/reliefgrid_test`, or spawns an isolated temporary `mongod` test instance if installed locally.)*
5. **Build Frontend for Production**:
   ```bash
   npm run build
   ```

---

## 7. Screenshots / Demonstration


> 1. Live Incident Triage Board & KPI Overview (`docs/screenshots/incidents-board.png`)
> 2. Public SOS Incident Submission Modal (`docs/screenshots/sos-report.png`)
> 3. Shelters & Relief Hubs Capacity Directory (`docs/screenshots/resources-directory.png`)

---

## 8. AI Development Experience — Using Code0 (`frigga.code0`)

- **How Code0 was integrated into workflow:**
  I installed the Code0 (`frigga.code0`) extension in VS Code and connected it to the `ReliefGrid` repository so it could index both the Express/Mongoose backend (`server/`) and the React/Vite frontend (`client/`) into a unified codebase context. Rather than generating code blindly, I used Code0 alongside local testing (`npm test`, `npm run build`, and browser verification) to trace cross-layer data flows, validate edge cases in API controllers and MongoDB updates, and review frontend state synchronization.
- **What worked well / what required manual verification:**
  Code0 was particularly effective at explaining how backend models, controllers, and frontend modals connect across files without switching context. Every suggestion or finding still required independent verification—such as running the Node integration test suite (`node --test tests/api.test.js`) against real MongoDB 8.0, checking HTTP status codes (`400`, `401`, `409`), and verifying the live UI flows (`Report SOS`, `Demo Login`, and `Inspect & Dispatch`) in the browser.

---

## 9. Specific Tasks Completed with Code0 (3 Tasks)

1. **Task 1 — Tracing & Verifying Atomic Resource Dispatch Concurrency**
   - **How Code0 helped:** Used Code0 to trace the end-to-end dispatch workflow across `client/src/components/IncidentDetailModal.jsx`, `client/src/api/client.js`, `server/src/controllers/incidentController.js` (`dispatchResource`), and `server/src/models/ReliefResource.js`, specifically checking how the app prevents two simultaneous dispatches from over-allocating a shelter or supply hub.
   - **Independently verified:** Inspected the atomic `ReliefResource.findOneAndUpdate` query using `$expr` (`capacityUsed + quantity <= capacityTotal`) and the compensating rollback block, and verified the concurrent dispatch integration test in `server/tests/api.test.js` (confirming one request succeeds with `200` and the conflicting request fails cleanly with `409`).
   - **Final outcome:** Confirmed race-safe capacity updates (`Available` → `Limited` at 75% → `Full` at 100%) on standalone MongoDB without requiring multi-document replica-set transactions.

2. **Task 2 — Auditing API Input Validations, Search Safety & Error Handling**
   - **How Code0 helped:** Asked Code0 to review `server/src/controllers/resourceController.js`, `server/src/middleware/errorHandler.js`, and `server/src/utils/regex.js` for edge cases around malformed IDs, regex special characters in search filters, shrinking hub capacity below allocated units, and deleting hubs with active dispatches.
   - **Independently verified:** Tested invalid payloads, search strings containing brackets (e.g., `[Sector-A]`), capacity shrink attempts, and blocked deletions via `server/tests/api.test.js`, confirming `errorHandler` and controller guards return structured `400`, `401`, `404`, and `409` JSON responses.
   - **Final outcome:** Validated predictable API error reporting and safe query handling across all incident and resource endpoints.

3. **Task 3 — Reviewing Incident State-Machine Rules & Frontend Modal Sync**
   - **How Code0 helped:** Used Code0 to cross-check `server/src/utils/incidentTransitions.js` (`canTransitionStatus`, `ALLOWED_TRANSITIONS`) against `client/src/components/IncidentDetailModal.jsx` and `client/src/App.jsx` so frontend triage buttons, hub selection dropdowns, and KPI cards stay synchronized after mutations.
   - **Independently verified:** Ran `npm run build` (`vite build`) to verify zero frontend bundle issues and manually walked through the lifecycle (`Reported` → `Verified` → `Dispatched` → `Resolved` with automatic capacity release) in the browser while inspecting MongoDB updates and the audit timeline.
   - **Final outcome:** Confirmed that invalid status transitions are rejected server-side (`400`) and that dashboard metrics, incident timelines, and hub capacity bars update accurately after every action.
