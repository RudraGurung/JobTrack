# JobTrack — Development Progress Record

> Separate tracking file to support session interruptions and resumption.
> Note: `README.md` is intentionally kept at **0 bytes** throughout development.

## Current Status

- **Current Interval:** Interval 3 — Job Application CRUD API
- **Current Day:** Day 1 — Completed (awaiting user review before commit/push)
- **Last Verified Milestone:** Interval 2 — Database and Authentication (merged to `main` at `8267b84`)
- **Git Branch:** `feature/interval-3-jobs` (branched from `main`)
- **Git Remote:** `origin` -> `https://github.com/RudraGurung/JobTrack.git`

## Interval 1 — Project Foundation (Days 1–2) [Verified & Pushed]

- Commit `2479932` on `main`.
- Express + Mongoose `9.13.6`, React 19 + Vite 6 + Tailwind CSS v4, Vitest `5.1.2` + Supertest + `mongodb-memory-server@12.1.0`, `GET /api/health` connected to Atlas, `0` audit vulnerabilities, `README.md` at `0` bytes.

## Interval 2 — Database and Authentication (Days 3–4) [Verified & Merged]

- Merged into `main` at `8267b84`.
- `User` & `JobApplication` Mongoose 9 models, `bcryptjs` hashing, `JWT` auth (`HS256`), `express-rate-limit`, `GET /api/auth/me`, live Atlas smoke test with cleanup, `18/18` tests passing.
- Deployment note: Set `app.set('trust proxy', 1)` when deploying behind a proxy, or rate limiting will be shared by all users.

## Interval 3 — Job Application CRUD API (Days 5–6)

### Day 1 — Completed Tasks

- [x] Synced `main` (`8267b84`) and created branch `feature/interval-3-jobs`
- [x] Verified baseline (`lint` passed, `test` 18/18 passed; `format:check` reported CRLF line-ending differences on 17 files from pull)
- [x] Created `backend/src/middleware/validateJob.js` (allowlisted create/update validation, ObjectId validation, safe list query validation, future/invalid `appliedDate` rejection)
- [x] Created `backend/src/controllers/jobController.js` (`createJob`, `listJobs` with status/jobType filter + escaped regex search + allowlisted sort + pagination, `getJobStats` aggregation, `getJobById`, `updateJob`, `deleteJob`)
- [x] Created `backend/src/routes/jobRoutes.js` (all routes protected by `protect`; `/stats` registered before `/:id`) and mounted `/api/jobs` in `backend/src/app.js`
- [x] Ownership isolation enforced: requests for another user's record or a nonexistent record return the identical `404 NOT_FOUND`
- [x] Added comprehensive test suite `backend/tests/jobs.test.js`
- [x] Verified `lint`, `format:check`, `test`, frontend `build`, and `npm audit` in `backend/` and `frontend/`

### Notes & Decisions

- Kept the existing `JobApplication` schema unchanged (all required fields and indexes already exist).
- `PATCH /api/jobs/:id` rejects empty updates (when no allowlisted fields are provided) with `400 VALIDATION_ERROR`.
- Pagination defaults: `page=1`, `limit=10`, max `limit=50`.
- Allowed sort fields: `appliedDate`, `-appliedDate`, `createdAt`, `-createdAt`, `company`, `-company` (default `-appliedDate`).
- No commit or push performed yet (awaiting user approval).
