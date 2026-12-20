# JobTrack — Development Progress Record

> Separate tracking file to support session interruptions and resumption.
> Note: `README.md` is intentionally kept at **0 bytes** throughout development.

## Current Status

- **Current Interval:** Interval 1 — Project Foundation
- **Current Day:** Day 2 — Completed (Interval 1 milestone cleanup & commit)
- **Last Verified Milestone:** Interval 1 — Project Foundation verified (`mongoose@9.13.6`, `mongodb-memory-server@12.1.0`, `vitest@5.1.2`, Atlas connected, `0` audit vulnerabilities)
- **Git Branch:** `main` (dedicated repo at `JobTrack/.git`)
- **Git Remote:** `origin` -> `https://github.com/RudraGurung/JobTrack.git`

## Interval 1 — Project Foundation (Days 1–2)

### Day 1 — Completed Tasks

- [x] Read-only repository inspection completed
- [x] Dedicated Git repository initialized inside `JobTrack/` on branch `main` with `origin` configured (parent `Project/.git` untouched)
- [x] Root `.gitignore`, `.env.example`, `.prettierrc`, `.prettierignore`, `eslint.config.js`, `scripts/dev.mjs`, and zero-byte `README.md` created
- [x] Root `package.json` updated (kept existing ESLint/Prettier devDependencies, added scripts)
- [x] Backend scaffolded (`backend/`, ES Modules, Express, Mongoose, dotenv, cors, helmet, morgan, env validation, graceful DB connection/shutdown, `GET /api/health`, centralized 404 & error handling)
- [x] Frontend scaffolded (`frontend/`, React 19 + Vite 6 + Tailwind CSS v4, `components/`, `pages/`, `services/`, `hooks/`, `VITE_API_BASE_URL`, minimal health status page)
- [x] Backend and frontend `.env.example` and gitignored `.env` files created

### Day 2 — Completed Tasks

#### Dependency Upgrades (Sequential, One Package at a Time)

- [x] **`mongoose` (prod):** `8.24.15` -> **`9.13.6`** — no code changes required; `lint`, `format:check`, `test` (4/4), and `build` passed.
  - Note for Interval 2: Mongoose 9 drops `next()` callback in `pre` middleware (use `async/await`), removes `isAsync`, returns Promise from `doValidate()`, disallows update pipelines by default, drops index `background` option, and rejects numbers in `isValidObjectId()`.
- [x] **`mongodb-memory-server` (dev):** `10.4.3` -> **`12.1.0`** — no code changes required; `lint`, `format:check`, `test` (4/4), and `build` passed.
- [x] **`vitest` (dev):** `3.2.7` -> **`5.1.2`** — added `.vitest/` and `backend/.vitest/` to `.gitignore`; `lint`, `format:check`, `test` (4/4 in `3.82s`), and `build` passed.
  - Note: Vitest 5 enables `clearMocks` by default and requires Node >= 22.12.0 (current: `v22.16.0`) and Vite >= 6.4.0.

#### Backend & MongoDB Atlas Verification

- [x] **MongoDB Atlas connection (`GET /api/health`):** HTTP `200`, `status: "ok"`, `database.state: "connected"`. (No `.env` values read, printed, or logged.)
- [x] **CORS (allowed origin `http://localhost:5173`):** HTTP `200`, `access-control-allow-origin: http://localhost:5173`, `x-content-type-options: nosniff`.
- [x] **CORS preflight (`OPTIONS` allowed origin):** HTTP `204`, `allow-origin`, `allow-methods`, and `allow-credentials: true` present.
- [x] **CORS (disallowed origin & disallowed `OPTIONS` preflight):** HTTP `403`, `code: "CORS_FORBIDDEN"`.
- [x] **404 handling (`GET /api/nonexistent-endpoint`):** HTTP `404`, `success: false`, `code: "NOT_FOUND"`.
- [x] **Centralized error handling:**
  - Malformed JSON body: HTTP `400`, `code: "INVALID_JSON"`, no stack trace.
  - Mongoose `ValidationError`: HTTP `400`, `code: "VALIDATION_ERROR"`, field details returned.
  - Mongoose `CastError`: HTTP `400`, `code: "INVALID_ID"`.
  - Duplicate key (`11000`): HTTP `409`, `code: "DUPLICATE_KEY"`.
  - Unexpected error (dev & production): HTTP `500`, `code: "INTERNAL_ERROR"`, generic `"Internal server error"`, no sensitive detail leaked, no stack trace in production.

#### Frontend Verification

- [x] Vite dev server startup (`:5173`): started cleanly with no stderr errors; `/`, `/src/main.jsx`, `/src/pages/StatusPage.jsx`, and `/src/index.css` all returned HTTP `200`.
- [x] Production build (`vite build`): succeeded in `1.15s` (`dist/index.html` `0.46 kB`, CSS `12.86 kB`, JS `228.99 kB`).

#### Security & Git Hygiene

- [x] **`backend/` `npm audit`:** `0` vulnerabilities (`0` info, `0` low, `0` moderate, `0` high, `0` critical) across `225` dependencies.
- [x] **`frontend/` `npm audit`:** `0` vulnerabilities (`0` info, `0` low, `0` moderate, `0` high, `0` critical) across `157` dependencies.
- [x] **`README.md`:** verified at exactly **`0` bytes**.
- [x] **`.gitignore` check:** confirmed `.env`, `backend/.env`, `frontend/.env`, `node_modules/`, `backend/node_modules/`, `frontend/node_modules/`, and `frontend/dist/` are ignored; `.vitest/` and `backend/.vitest/` added.
- [x] **Secret scan:** `0` findings across all `36` proposed commit files (no credentials, tokens, private keys, or `.env` files).
- [x] **Commit/push:** NOT executed — awaiting explicit user approval.

### Known Issues & Notes for Follow-Up

1. **Resolved:** Removed unexpected `"jobtrack": "file:.."` self-reference from `backend/package.json` and `frontend/package.json` and refreshed both lockfiles.
2. **Legacy root `.env`:** Left untouched as requested; user can delete it now that `backend/.env` connects cleanly to Atlas.
3. **Pre-staged files in Git index:** All `36` Day 1 files were already staged in the Git index; Day 2 changes to `.gitignore`, `backend/package.json`, `backend/package-lock.json`, and `PROGRESS.md` remain unstaged until user approves committing.
4. **Browser visual check:** Headless environment verified Vite serving, production build, and live CORS/API responses; open `http://localhost:5173` locally with `npm.cmd run dev` to visually confirm the rendered UI.
5. **PowerShell execution policy:** `npm.ps1` is blocked; use `npm.cmd` in PowerShell.

### Next Steps (Interval 2 — Database and Authentication)

- Clean up `"jobtrack": "file:.."` self-reference in `backend/package.json` and `frontend/package.json` (with approval) and delete legacy root `.env`.
- Add `JWT_SECRET` (and optional `JWT_EXPIRES_IN`) validation to `backend/src/config/env.js` and placeholders to `.env.example` files.
- Design `User` and `JobApplication` Mongoose 9 schemas (using `async` `pre` hooks without `next()`), validation, relationships, and indexes.
- Implement registration, bcrypt password hashing, login, JWT auth, auth middleware, protected routes, and duplicate/invalid-credential handling.
- Add comprehensive Vitest + Supertest + `mongodb-memory-server` tests for auth and authorization.
