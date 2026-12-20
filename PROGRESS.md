# JobTrack — Development Progress Record

> Separate tracking file to support session interruptions and resumption.
> Note: `README.md` is intentionally kept at **0 bytes** throughout development.

## Current Status

- **Current Interval:** Interval 4 — Frontend Foundation and Authentication
- **Current Day:** Day 1 — Completed (awaiting user review before commit/push)
- **Last Verified Milestone:** Interval 3 — Job Application CRUD API (merged to `main` at `647eafd`)
- **Git Branch:** `feature/interval-4-frontend` (branched from `main`)
- **Git Remote:** `origin` -> `https://github.com/RudraGurung/JobTrack.git`

## Interval 1 — Project Foundation (Days 1–2) [Verified & Pushed]

- Commit `2479932` on `main`.
- Express + Mongoose `9.13.6`, React 19 + Vite 6 + Tailwind CSS v4, Vitest `5.1.2` + Supertest + `mongodb-memory-server@12.1.0`, `GET /api/health` connected to Atlas, `0` audit vulnerabilities, `README.md` at `0` bytes.

## Interval 2 — Database and Authentication (Days 3–4) [Verified & Merged]

- Merged into `main` at `8267b84`.
- `User` & `JobApplication` Mongoose 9 models, `bcryptjs` hashing, `JWT` auth (`HS256`), `express-rate-limit`, `GET /api/auth/me`, live Atlas smoke test with cleanup, `18/18` tests passing.
- Deployment note: Set `app.set('trust proxy', 1)` when deploying behind a proxy, or rate limiting will be shared by all users.

## Interval 3 — Job Application CRUD API (Days 5–6) [Verified & Merged]

- Merged into `main` at `647eafd`.
- `/api/jobs` CRUD, allowlisted validation, ownership isolation (identical `404`), filters, escaped regex search, allowlisted sorting, pagination, `/api/jobs/stats` aggregation, operator injection & edge-case tests (`31/31` backend tests passing).

## Interval 4 — Frontend Foundation and Authentication (Days 7–8)

### Day 1 — Completed Tasks

- [x] Synced `main` (`647eafd`) and created branch `feature/interval-4-frontend`
- [x] Added `.gitattributes` (`* text=auto eol=lf`) to eliminate Windows CRLF diff noise
- [x] Verified baseline (`lint` passed, `test` 31/31 passed, `build` passed; `format:check` reported 6 CRLF files fixed by Prettier)
- [x] Installed `react-router` (v7 declarative mode), `@tanstack/react-query`, and test tooling (`vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`) in `frontend/`
- [x] Updated `frontend/src/services/api.js` with centralized `apiRequest` fetch wrapper, `ApiError`, safe `try/catch` `localStorage` token helpers, Bearer header injection, and automatic `401` logout handling
- [x] Created `AuthContext` (`frontend/src/context/AuthContext.jsx`) and `useAuth` (`frontend/src/hooks/useAuth.js`) with session restore (`GET /api/auth/me`) and React Query cache clearing on logout
- [x] Created `ProtectedRoute`, `PublicOnlyRoute`, and `AppLayout` components
- [x] Created `LoginPage`, `RegisterPage` (client-side validation matching backend, inline field errors, server error banner, password visibility toggle, disabled loading state), `HomePage` placeholder, and `NotFoundPage`
- [x] Kept existing `StatusPage` reachable at `/status`
- [x] Configured `frontend/vitest.config.js`, `frontend/src/test/setup.js`, `frontend/package.json` `test` script, root `package.json` `test` script (runs both backend & frontend), and `eslint.config.js`
- [x] Added `frontend/src/App.test.jsx` (`7/7` mocked tests passing)
- [x] Verified `lint`, `format:check`, all tests (`38/38`), frontend `vite build`, and `npm audit` (`0` vulnerabilities in both `backend/` and `frontend/`)

### Decisions

- Used `react-router` v7 in declarative mode (`<BrowserRouter>`, `<Routes>`, `<Route>`).
- Token stored in `localStorage` under `jobtrack_token` with all reads/writes wrapped in `try/catch` (never logged).
- No commit or push performed yet (awaiting user approval).
