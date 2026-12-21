# JobTrack — Development Progress Record

> Separate tracking file to support session interruptions and resumption.
> Note: `README.md` is intentionally kept at **0 bytes** throughout development.

## Current Status

- **Current Interval:** Dashboard and Application Management UI — Part 2A (Create & Edit Forms)
- **Current Day:** Completed (awaiting user review before commit/push)
- **Last Verified Milestone:** Dashboard & Application Management UI — Part 1 (merged to `main` at `e97c2af`)
- **Git Branch:** `feature/job-forms` (branched from `main`)
- **Git Remote:** `origin` -> `https://github.com/RudraGurung/JobTrack.git`

## Completed Milestones on `main`

- **Interval 1 — Project Foundation (`2479932`):** Express + Mongoose `9.13.6`, React 19 + Vite 6 + Tailwind CSS v4, Vitest `5.1.2` + Supertest + `mongodb-memory-server@12.1.0`, `GET /api/health` connected to Atlas, `0` audit vulnerabilities, `README.md` at `0` bytes.
- **Interval 2 — Database and Authentication (`8267b84`):** `User` & `JobApplication` Mongoose 9 models, `bcryptjs`, JWT (`HS256`), `express-rate-limit`, `GET /api/auth/me`. (Deployment note: Set `app.set('trust proxy', 1)` when deploying behind a proxy, or rate limiting will be shared by all users.)
- **Interval 3 — Job Application CRUD API (`647eafd`):** `/api/jobs` CRUD, allowlisted validation, ownership isolation (identical `404`), filters, escaped regex search, allowlisted sorting, pagination, `/api/jobs/stats` aggregation.
- **Frontend Foundation & Authentication (`560a738`):** React Router v7 (declarative), `@tanstack/react-query` (4xx no-retry, `staleTime: 30_000`, 401 cache clear), `AuthContext`, `ProtectedRoute`/`PublicOnlyRoute`, `AppLayout`, `LoginPage`, `RegisterPage`, `NotFoundPage`, `StatusPage` (`/status`), `9` frontend tests.
- **Advanced Backend (`de13765`):** `interviews`, `assessments`, `followUpDate`, `http://`/`https://` link validation, `location` filter, `/api/jobs/upcoming?days=14`, extended `/api/jobs/stats`, `38/38` backend tests.
- **Dashboard & Jobs UI — Part 1 (`e97c2af`):** `DashboardPage`, `JobsPage` (URL-synced filters, debounced search/location, pagination, responsive table/cards), `StatusBadge`, `backend/scripts/seed-dev.js` (`seed:dev` / `seed:clean` with `@example.com` + `Seed Script` safety), `17` frontend tests.

## Dashboard & Application Management UI — Part 2A (Create & Edit Forms)

### Completed Tasks

- [x] Synced `main` (`e97c2af`) and created branch `feature/job-forms`
- [x] Verified baseline (`lint`, `format:check`, `test` 55/55, frontend `build`)
- [x] Added `fetchJob`, `createJob`, `updateJob` in `frontend/src/services/api.js` and `useJob`, `useCreateJob`, `useUpdateJob` (invalidating `jobKeys.all`) in `frontend/src/hooks/useJobs.js`
- [x] Added local date/datetime conversion helpers (`toLocalDateInputValue`, `toLocalDateTimeInputValue`, `localDateInputToIsoUtc`, `localDateTimeInputToIsoUtc`, `getTodayLocalDateString`) in `frontend/src/utils/jobs.js`
- [x] Created `frontend/src/utils/jobValidation.js` matching backend rules identically (required/max lengths, enums, `http://`/`https://` links max 2000, 20-item subdoc cap, future `appliedDate` rejected while allowing local "today" in UTC+5:30, allowlisted `buildJobPayload`)
- [x] Created `InterviewsEditor.jsx`, `AssessmentsEditor.jsx`, shared `JobForm.jsx` (server `VALIDATION_ERROR` field mapping, 429/general banner, focus first invalid field, disabled submit while saving, unsaved-changes warning via `beforeunload` + `confirm`)
- [x] Created `NewJobPage.jsx` (`/jobs/new`) and `EditJobPage.jsx` (`/jobs/:id/edit` with loading skeleton & 404 state), added `New application` & `Edit` entry points, and added dismissible success banner on `/jobs`
- [x] Added `frontend/src/utils/jobValidation.test.js` (`4` unit tests) and `frontend/src/JobForms.test.jsx` (`6` component/page tests) — total `38` backend + `27` frontend = `65` tests passing
- [x] Verified `lint`, `format:check`, `vite build`, `npm audit` (`0` vulnerabilities), and live Atlas create + edit + stats/upcoming smoke test with cleanup

### Date Window & API Semantics Reference

- **Date Window Rule (`/api/jobs/upcoming` and `/api/jobs/stats`):** `now <= date <= windowEnd` (`now = new Date()`, `windowEnd = now + days * 24h`), inclusive at both ends. Dates strictly `< now` are overdue; `rejected`/`withdrawn` jobs exclude pending assessments & follow-ups.
- **`appliedDate` Future Tolerance:** Backend allows `appliedDate` up to **14 hours** ahead of `Date.now()` to accommodate client timezones ahead of UTC (e.g. UTC+5:30 through UTC+14); values beyond `now + 14h` are rejected with `400 VALIDATION_ERROR`.
- **`recent` Ordering (`/api/jobs/stats`):** Sorted by `createdAt` descending, tie-broken by `_id` descending.
- **Dev Seed Usage (`npm run seed:dev` / `npm run seed:clean`):** Requires `SEED_EMAIL` ending with `@example.com` and `SEED_PASSWORD` (min 8 chars, non-production only). Marks seeded jobs with `source: 'Seed Script'`; `--clean` refuses if the user has any non-seeded applications.
