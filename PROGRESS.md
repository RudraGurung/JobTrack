# JobTrack — Development Progress Record

> Separate tracking file to support session interruptions and resumption.
> Note: `README.md` is intentionally kept at **0 bytes** throughout development.

## Current Status

- **Current Interval:** Advanced Backend (Day 1)
- **Current Day:** Day 1 — Completed (awaiting user review before commit/push)
- **Last Verified Milestone:** Frontend Foundation & Auth (merged to `main` at `560a738`)
- **Git Branch:** `feature/advanced-backend` (branched from `main`)
- **Git Remote:** `origin` -> `https://github.com/RudraGurung/JobTrack.git`

## Completed Milestones on `main`

- **Interval 1 — Project Foundation (`2479932`):** Express + Mongoose `9.13.6`, React 19 + Vite 6 + Tailwind CSS v4, Vitest `5.1.2` + Supertest + `mongodb-memory-server@12.1.0`, `GET /api/health` connected to Atlas, `0` audit vulnerabilities, `README.md` at `0` bytes.
- **Interval 2 — Database and Authentication (`8267b84`):** `User` & `JobApplication` Mongoose 9 models, `bcryptjs`, JWT (`HS256`), `express-rate-limit`, `GET /api/auth/me`. (Deployment note: Set `app.set('trust proxy', 1)` when deploying behind a proxy, or rate limiting will be shared by all users.)
- **Interval 3 — Job Application CRUD API (`647eafd`):** `/api/jobs` CRUD, allowlisted validation, ownership isolation (identical `404`), filters, escaped regex search, allowlisted sorting, pagination, `/api/jobs/stats` aggregation.
- **Frontend Foundation & Authentication (`560a738`):** React Router v7 (declarative), `@tanstack/react-query` (4xx no-retry, `staleTime: 30_000`, 401 cache clear), `AuthContext`, `ProtectedRoute`/`PublicOnlyRoute`, `AppLayout`, `LoginPage`, `RegisterPage`, `NotFoundPage`, `StatusPage` (`/status`), `9` frontend tests.

## Advanced Backend (Day 1)

### Completed Tasks

- [x] Synced `main` (`560a738`) and created branch `feature/advanced-backend`
- [x] Verified baseline (`lint`, `format:check`, `test` 40/40, frontend `build`)
- [x] Updated `backend/src/models/JobApplication.js`: added optional `interviews` subdocument array (max 20), `assessments` subdocument array (max 20), `followUpDate`, `http://`/`https://` URL validator, and supporting indexes (`{ user: 1, 'interviews.scheduledAt': 1 }`, `{ user: 1, 'assessments.dueDate': 1 }`, `{ user: 1, followUpDate: 1 }`)
- [x] Updated `backend/src/middleware/validateJob.js`: added POST/PATCH validation for `interviews`, `assessments` (ignoring client-supplied `_id`, rejecting unsafe link schemes), `followUpDate`, `location` query filter, and `days` (`1..90`) query validation for `/upcoming`
- [x] Updated `backend/src/controllers/jobController.js` and `backend/src/routes/jobRoutes.js`:
  - `GET /api/jobs` `location` filter (case-insensitive, regex-escaped, combines with `status`, `jobType`, `search`, `sort`, `pagination`)
  - `GET /api/jobs/upcoming?days=14` (registered before `/:id`)
  - Extended `GET /api/jobs/stats`
- [x] Expanded `backend/tests/jobs.test.js` (`20` tests; `38` backend + `9` frontend = `47` total tests passing)
- [x] Verified `lint`, `format:check`, frontend `vite build`, `npm audit` (`0` vulnerabilities in `backend/` & `frontend/`), and live Atlas smoke test with cleanup

### Rules & Semantics

- **Date Window Rule (`/api/jobs/upcoming` and `/api/jobs/stats`):** The window starts at the **exact current UTC timestamp (`now = new Date()`)** and ends at **`windowEnd = new Date(now.getTime() + days * 24 * 60 * 60 * 1000)`**. Both endpoints are **inclusive** (`now <= date <= windowEnd`) for upcoming items; dates strictly `< now` are **overdue**; dates strictly `> windowEnd` are outside the window.
- **Terminal Job Status Exclusions:** Follow-ups (`followUpDate`) and pending assessments (`status: "pending"`) on jobs with `status` `"rejected"` or `"withdrawn"` are **excluded** from `/api/jobs/upcoming` (both upcoming and `overdue`), `followUpsDue`, and `pendingAssessments`.
- **`recent` Ordering (`/api/jobs/stats`):** Sorted by `createdAt` descending (newest added first), tie-broken by `_id` descending.

### API Response Shapes

#### `GET /api/jobs/stats`

```json
{
  "success": true,
  "data": {
    "total": 6,
    "byStatus": {
      "saved": 1,
      "applied": 2,
      "assessment": 1,
      "interview": 1,
      "offer": 1,
      "rejected": 0,
      "withdrawn": 0
    },
    "upcomingInterviews": 1,
    "pendingAssessments": 1,
    "followUpsDue": 2,
    "recent": [
      {
        "id": "...",
        "company": "Newest Co",
        "position": "Dev 6",
        "status": "offer",
        "appliedDate": "2025-06-01T00:00:00.000Z"
      }
    ]
  }
}
```

#### `GET /api/jobs/upcoming?days=14`

```json
{
  "success": true,
  "data": {
    "days": 14,
    "interviews": [
      {
        "id": "...",
        "jobId": "...",
        "company": "Second Co",
        "position": "SRE",
        "scheduledAt": "2026-12-21T00:00:00.000Z",
        "type": "technical",
        "status": "scheduled",
        "link": "",
        "notes": ""
      }
    ],
    "assessments": [
      {
        "id": "...",
        "jobId": "...",
        "company": "Second Co",
        "position": "SRE",
        "title": "Soon OA",
        "dueDate": "2026-12-21T00:00:00.000Z",
        "platform": "",
        "status": "pending",
        "link": "",
        "notes": ""
      }
    ],
    "followUps": [
      {
        "jobId": "...",
        "company": "First Co",
        "position": "SWE",
        "followUpDate": "2026-12-25T00:00:00.000Z"
      }
    ],
    "overdue": {
      "interviews": [],
      "assessments": [],
      "followUps": []
    }
  }
}
```
