# JobTrack — Development Progress Record

> Separate tracking file to support session interruptions and resumption.
> Note: `README.md` is intentionally kept at **0 bytes** throughout development.

## Current Status

- **Current Interval:** Dashboard and Application Management UI — Part 1 (Read-Only)
- **Current Day:** Completed (awaiting user review before commit/push)
- **Last Verified Milestone:** Advanced Backend (merged to `main` at `de13765`)
- **Git Branch:** `feature/dashboard-ui` (branched from `main`)
- **Git Remote:** `origin` -> `https://github.com/RudraGurung/JobTrack.git`

## Completed Milestones on `main`

- **Interval 1 — Project Foundation (`2479932`):** Express + Mongoose `9.13.6`, React 19 + Vite 6 + Tailwind CSS v4, Vitest `5.1.2` + Supertest + `mongodb-memory-server@12.1.0`, `GET /api/health` connected to Atlas, `0` audit vulnerabilities, `README.md` at `0` bytes.
- **Interval 2 — Database and Authentication (`8267b84`):** `User` & `JobApplication` Mongoose 9 models, `bcryptjs`, JWT (`HS256`), `express-rate-limit`, `GET /api/auth/me`. (Deployment note: Set `app.set('trust proxy', 1)` when deploying behind a proxy, or rate limiting will be shared by all users.)
- **Interval 3 — Job Application CRUD API (`647eafd`):** `/api/jobs` CRUD, allowlisted validation, ownership isolation (identical `404`), filters, escaped regex search, allowlisted sorting, pagination, `/api/jobs/stats` aggregation.
- **Frontend Foundation & Authentication (`560a738`):** React Router v7 (declarative), `@tanstack/react-query` (4xx no-retry, `staleTime: 30_000`, 401 cache clear), `AuthContext`, `ProtectedRoute`/`PublicOnlyRoute`, `AppLayout`, `LoginPage`, `RegisterPage`, `NotFoundPage`, `StatusPage` (`/status`), `9` frontend tests.
- **Advanced Backend (`de13765`):** `interviews`, `assessments`, `followUpDate`, `http://`/`https://` link validation, `location` filter, `/api/jobs/upcoming?days=14` (with `overdue.interviews`, `overdue.assessments`, `overdue.followUps`, excluding `rejected`/`withdrawn` follow-ups & pending assessments), extended `/api/jobs/stats` (`recent` sorted by `createdAt` desc), `38/38` backend tests.

## Dashboard & Application Management UI — Part 1 (Read-Only)

### Completed Tasks

- [x] Synced `main` (`de13765`) and created branch `feature/dashboard-ui`
- [x] Verified baseline (`lint`, `format:check`, `test` 47/47, frontend `build`)
- [x] Added `frontend/src/utils/jobs.js` (status/type metadata, sort options, `Intl.DateTimeFormat` local date/time formatters, safe `http://`/`https://` link check)
- [x] Added `fetchJobs`, `fetchJobStats`, `fetchUpcomingJobs` to `frontend/src/services/api.js` and React Query hooks (`useJobsList` with `keepPreviousData`, `useJobStats`, `useUpcomingJobs`) in `frontend/src/hooks/useJobs.js`, plus `useDebounce` (`300ms`) in `frontend/src/hooks/useDebounce.js`
- [x] Updated `StatusBadge` (`frontend/src/components/StatusBadge.jsx`) to support all 7 application statuses with text + distinct colors while keeping `StatusPage` (`variant` prop) working
- [x] Updated `AppLayout` (`frontend/src/components/AppLayout.jsx`) with Dashboard (`/`), Applications (`/jobs`), and Status (`/status`) links
- [x] Implemented `DashboardPage` (`frontend/src/pages/DashboardPage.jsx`): 4 stat cards, accessible CSS bar status distribution (all 7 statuses including zeros), recent applications, upcoming 14-day interviews/assessments/follow-ups, clearly marked Overdue group, safe external link rendering, loading skeletons, error state with Retry, and friendly empty state
- [x] Implemented `JobsPage` (`frontend/src/pages/JobsPage.jsx`): URL-synced filters (`useSearchParams` with allowlist fallback), debounced (`300ms`) search & location, status/jobType/sort controls, page reset on filter change, responsive table (desktop) + stacked cards (mobile), pagination, Clear filters, loading skeletons, error + Retry, and distinct empty states
- [x] Added `backend/scripts/seed-dev.js` and root `seed:dev` / `seed:clean` npm scripts (refuses `NODE_ENV=production`, reads `SEED_EMAIL` & `SEED_PASSWORD` from env, idempotent, `--clean` deletes only that user and their jobs)
- [x] Added `frontend/src/DashboardAndJobs.test.jsx` (`7` new tests) and updated `frontend/src/App.test.jsx` (`16` total frontend tests passing; `38` backend tests passing)
- [x] Verified `lint`, `format:check`, frontend `vite build`, `npm audit` (`0` vulnerabilities), and live Atlas seed + filter + `--clean` smoke test

### Date Window & API Semantics Reference

- **Date Window Rule (`/api/jobs/upcoming` and `/api/jobs/stats`):** `now <= date <= windowEnd` (`now = new Date()`, `windowEnd = now + days * 24h`), inclusive at both ends. Dates strictly `< now` are overdue; `rejected`/`withdrawn` jobs exclude pending assessments & follow-ups.
- **`recent` Ordering (`/api/jobs/stats`):** Sorted by `createdAt` descending, tie-broken by `_id` descending.
- **Dev Seed Usage (`npm run seed:dev` / `npm run seed:clean`):** Requires `SEED_EMAIL` ending with `@example.com` and `SEED_PASSWORD` (min 8 chars, non-production only). Marks seeded jobs with `source: 'Seed Script'`; `--clean` refuses if the user has any non-seeded applications.
