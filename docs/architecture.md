# ReliefGrid System Architecture

## 1. High-Level Overview

ReliefGrid follows a decoupled three-tier MERN architecture:

```
┌──────────────────────────────────┐
│  React 18 + Vite Client (5173)   │
│  - AuthContext + Fetch API Layer │
│  - Incidents Board & SOS Intake  │
│  - Resource Hub & Dispatch UI    │
└────────────────┬─────────────────┘
                 │ REST / JSON (Authorization: Bearer <JWT>)
┌────────────────▼─────────────────┐
│   Express + Node.js API (5000)   │
│  - Helmet, CORS, JSON Guard      │
│  - Auth & ObjectId Middleware    │
│  - State Machine & Capacity Ctrl │
└────────────────┬─────────────────┘
                 │ Mongoose 8 ODM
┌────────────────▼─────────────────┐
│        MongoDB 8.0 (27017)       │
│  - users                         │
│  - incidents (+ allocations/log) │
│  - reliefresources               │
└──────────────────────────────────┘
```

## 2. MongoDB Data Model

### `User`
- `name`, `email` (unique, indexed), `password` (bcrypt hashed, `select: false`)
- `role`: `'coordinator' | 'responder'`
- `organization`

### `ReliefResource`
- `name`, `category` (`Shelter`, `Medical`, `Food & Water`, `Rescue Team`, `Power & Comms`)
- `zone`, `address`, `unit` (`beds`, `medical kits`, `ration packs`, `boats`, `relay kits`)
- `capacityTotal`, `capacityUsed` (validated `0 <= capacityUsed <= capacityTotal`)
- `status`: `'Available' | 'Limited' | 'Full' | 'Offline'`
  - Derived automatically from utilization unless set `Offline`:
    - `capacityUsed >= capacityTotal` -> `'Full'`
    - `capacityUsed / capacityTotal >= 0.75` -> `'Limited'`
    - Otherwise -> `'Available'`

### `Incident`
- `title`, `description`, `disasterType`, `severity`, `status`
- `location`: `{ zone, address, coordinates?: { lat, lng } }`
- `affectedCount`, `reporter`: `{ name, contact }`
- Embedded `allocations[]`: `{ resource, resourceName, category, unit, quantity, allocatedBy, allocatedAt, released, releasedAt }`
- Embedded `timeline[]`: `{ status, note, actorName, actorId, timestamp }`

## 3. Core Workflows & Concurrency Safety

### Incident Status State Machine
Implemented in `server/src/utils/incidentTransitions.js`:
- `Reported` -> `Verified`, `Dispatched`, `Resolved`
- `Verified` -> `Dispatched`, `Resolved`
- `Dispatched` -> `Verified`, `Resolved`
- `Resolved` -> `Verified` (reopen)

Invalid or no-op transitions return HTTP `400`.

### Atomic Resource Dispatch & Compensating Rollback
In `server/src/controllers/incidentController.js` (`dispatchResource`):
1. Executes a single atomic `ReliefResource.findOneAndUpdate` guarded by `status: { $ne: 'Offline' }` and `$expr: { $lte: [{ $add: ['$capacityUsed', quantity] }, '$capacityTotal'] }`.
2. Uses a MongoDB aggregation pipeline update to increment `capacityUsed` and recompute `status` (`Available` / `Limited` / `Full`) in one write, preventing race-condition over-allocation under concurrent requests.
3. Appends the allocation and timeline entry to `Incident` and saves. If saving `Incident` fails, a compensating decrement restores `ReliefResource.capacityUsed` so capacity is never leaked on standalone MongoDB instances (where multi-document replica-set transactions are unavailable).

## 4. API Endpoint Summary

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server & MongoDB connectivity check |
| `POST` | `/api/auth/register` | Public | Register coordinator/responder account |
| `POST` | `/api/auth/login` | Public | Authenticate & receive JWT |
| `GET` | `/api/auth/me` | JWT | Fetch authenticated user profile |
| `GET` | `/api/incidents` | Public | Filter, search, sort & paginate incidents |
| `GET` | `/api/incidents/stats` | Public | Aggregation metrics & zone directory |
| `GET` | `/api/incidents/:id` | Public | Fetch full incident detail & timeline |
| `POST` | `/api/incidents` | Public | Citizen/scout SOS incident intake |
| `PATCH` | `/api/incidents/:id/status` | JWT | Transition status & optionally release allocations |
| `POST` | `/api/incidents/:id/dispatch` | JWT | Atomically reserve & dispatch hub capacity |
| `POST` | `/api/incidents/:id/allocations/:allocationId/release` | JWT | Return allocated units back to hub |
| `GET` | `/api/resources` | Public | List/filter relief shelters & supply hubs |
| `POST` | `/api/resources` | JWT | Create relief resource hub |
| `PATCH` | `/api/resources/:id` | JWT | Update capacity, details, or Offline state |
| `DELETE` | `/api/resources/:id` | JWT | Remove hub (blocked if active allocations exist) |

## 5. Known Limitations

1. **Standalone MongoDB Compatibility**: Designed for standalone local MongoDB (`localhost:27017`) using single-document atomic guards plus compensating rollback rather than multi-document ACID transactions (which require a MongoDB replica set).
2. **Polling / Refresh Instead of WebSockets**: Dashboard updates refresh after mutations and view switches; real-time push across multiple concurrent browser sessions (e.g., via Socket.IO or SSE) is not included in this scope.
3. **Geospatial Rendering**: Incident coordinates (`lat`, `lng`) are validated and stored, but a live map tile layer (e.g., Leaflet) is deferred to keep bundle footprint lightweight and dependency-free of external map API keys.
4. **Role Granularity**: `coordinator` and `responder` share triage/dispatch permissions on protected endpoints; finer-grained admin-only deletion rules can be layered onto `protect` middleware as needed.
