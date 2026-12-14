# Code0 (`frigga.code0`) Verification & Development Guide

The Frigga Cloud Technical Assessment requires using the **Code0 VS Code Extension** (`frigga.code0`) during development and documenting **3–5 specific tasks** where you used Code0, what you independently verified, and the final outcome.

Install Code0 in VS Code:
https://marketplace.visualstudio.com/items?itemName=frigga.code0

Below are **4 concrete tasks** tailored to this repository so you can use Code0 directly in VS Code, review/extend real code, verify every change with the automated test suite (`npm test`), and fill in genuine notes in `README.md` before submitting.

---

### Task 1 — Codebase Architecture & Data Flow Understanding
- **Where to run Code0:** Open the repository root in VS Code and ask Code0 to explain how `server/src/controllers/incidentController.js`, `server/src/models/ReliefResource.js`, and `client/src/components/IncidentDetailModal.jsx` interact during an atomic dispatch.
- **What to independently verify:**
  - Confirm how `dispatchResource` guards against concurrent over-allocation (`$expr` check on `capacityUsed + parsedQty <= capacityTotal`) and how `client/src/components/IncidentDetailModal.jsx` triggers `onUpdated()` to refresh metrics and hub capacities.
  - Record any edge case Code0 highlights in `README.md` Section 9.

### Task 2 — Add Automated Unit Tests for Pure State & Status Utilities
- **Target files:**
  - `server/src/utils/incidentTransitions.js`
  - `server/src/utils/resourceStatus.js`
  - New file: `server/tests/utils.test.js`
- **What to do with Code0:** Ask Code0 to generate `node:test` unit tests covering every valid/invalid transition in `canTransitionStatus` and boundary conditions in `computeResourceStatus` (`0%`, `74%`, `75%`, `100%`, and `'Offline'`).
- **What to independently verify:**
  - Update `server/package.json` `"test"` script to `node --test tests/*.test.js` and run `npm test` to confirm all unit and API tests pass.

### Task 3 — Enhance Frontend UX (e.g., Zone Quick-Filter Chips or CSV Export)
- **Target files:** `client/src/components/MetricsOverview.jsx` or `client/src/components/IncidentFilters.jsx`
- **What to do with Code0:** Use Code0 to add a small, practical enhancement such as clicking a disaster-type chip in `MetricsOverview.jsx` to filter the Incidents Board, or adding an "Export Filtered Incidents (CSV)" button in `IncidentFilters.jsx`.
- **What to independently verify:**
  - Run `npm run build` (`vite build`) and verify in the running browser (`npm run dev`) that clicking the new UI control filters or exports accurately without console errors.

### Task 4 — API Validation & Edge-Case Debugging Check
- **Target files:** `server/src/controllers/resourceController.js` and `server/src/middleware/errorHandler.js`
- **What to do with Code0:** Ask Code0 to audit `updateResource` and `createIncident` for edge cases (such as negative coordinates, empty whitespace-only strings, or shrinking `capacityTotal` below `capacityUsed`), add any helpful test cases to `server/tests/api.test.js`, and fix any issue discovered.
- **What to independently verify:**
  - Run `npm test` after edits and inspect HTTP status codes (`400` / `409`) manually with `curl` or the React UI.
