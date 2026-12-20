# JobTrack — Development Progress Record

> Separate tracking file to support session interruptions and resumption.
> Note: `README.md` is intentionally kept at **0 bytes** throughout development.

## Current Status

- **Current Interval:** Interval 2 — Database and Authentication
- **Current Day:** Day 1 — Completed (awaiting user review before commit/push)
- **Last Verified Milestone:** Interval 1 — Project Foundation (`2479932`, pushed to `origin/main`)
- **Git Branch:** `feature/interval-2-auth` (branched from `main`)
- **Git Remote:** `origin` -> `https://github.com/RudraGurung/JobTrack.git`

## Interval 1 — Project Foundation (Days 1–2) [Verified & Pushed]

- Commit `2479932` (`24799326ba5a09eae44f6b325ce07e1fdcffbb29`) on `main`, pushed to `origin/main`.
- Foundation: Express + Mongoose `9.13.6`, React 19 + Vite 6 + Tailwind CSS v4, Vitest `5.1.2` + Supertest + `mongodb-memory-server@12.1.0`, `GET /api/health` verified connected to Atlas, `0` audit vulnerabilities, `README.md` at `0` bytes.
- Removed `"jobtrack": "file:.."` self-references from backend and frontend `package.json` and refreshed lockfiles.

## Interval 2 — Database and Authentication (Days 3–4)

### Day 1 — Completed Tasks

- [x] Created and switched to branch `feature/interval-2-auth`
- [x] Installed backend auth dependencies (`bcryptjs`, `jsonwebtoken`, `express-rate-limit`) inside `backend/` (`0` vulnerabilities)
- [x] Added `JWT_SECRET` (required, min `32` chars) and `JWT_EXPIRES_IN` (default `7d`) validation to `backend/src/config/env.js`; placeholders added to `.env.example` and `backend/.env.example` (no `.env` read/modified)
- [x] Added test-only `JWT_SECRET` / `JWT_EXPIRES_IN` defaults to `backend/vitest.config.js`
- [x] Created `backend/src/utils/asyncHandler.js` (Express 4 async error forwarding) and `backend/src/utils/jwt.js` (`HS256` sign/verify)
- [x] Created Mongoose 9 `User` model (`backend/src/models/User.js`): `name`, unique lowercase validated `email`, `password` (`select: false`), `timestamps`, async `pre('save')` hook without `next()`, `comparePassword`, `toJSON`/`toObject` password stripping, `sanitizeUser`
- [x] Created Mongoose 9 `JobApplication` model (`backend/src/models/JobApplication.js`): `user` ref, `company`, `position`, `status` enum, `location`, `jobType` enum, `source`, `appliedDate`, `notes`, `timestamps`, indexes on `user`/`status` and `{ user, appliedDate }` without legacy `background` option
- [x] Implemented `backend/src/middleware/rateLimit.js` (named `rateLimit` import, `429 RATE_LIMITED` JSON response)
- [x] Implemented `backend/src/middleware/validateAuth.js` (`validateRegister`, `validateLogin`)
- [x] Implemented `backend/src/middleware/auth.js` (`protect` Bearer JWT middleware with user existence verification)
- [x] Implemented `backend/src/controllers/authController.js` (`register`, `login` with dummy bcrypt compare + identical generic `INVALID_CREDENTIALS` error, `getMe`) and `backend/src/routes/authRoutes.js`
- [x] Updated `backend/src/middleware/errorHandler.js` (`TokenExpiredError`, `JsonWebTokenError` -> `401`) and mounted `/api/auth` in `backend/src/app.js`
- [x] Added `backend/tests/auth.test.js` and updated `backend/tests/health.test.js` (`15/15` tests passing)
- [x] Verified `lint`, `format:check`, `test`, frontend `vite build`, and `npm audit` (`0` vulnerabilities in both `backend/` and `frontend/`)

### Known Issues & Decisions to Review

- No `git add`, `git commit`, or `git push` executed yet (awaiting user approval after file review).
- Enum defaults chosen for `JobApplication`:
  - `status`: `saved`, `applied`, `assessment`, `interview`, `offer`, `rejected`, `withdrawn`
  - `jobType`: `full-time`, `part-time`, `internship`, `contract`, `freelance`, `remote`
- Rate limiter defaults: `20` auth requests per `15` minutes per IP in dev/prod (`1000` in `test` mode so normal test suites aren't blocked; rate limiting itself is tested with a custom `limit: 2` instance).
- Set `app.set('trust proxy', 1)` when deploying behind a proxy, or rate limiting will be shared by all users.
- Password validation limit tightened to `72` characters / `72` UTF-8 bytes (matching bcrypt's input limit).
- Legacy root `.env` note: confirm whether you have already deleted it locally.
- Note: only `frontend/` has a `build` script; `backend/` runs native ESM directly on Node.js.

### Next Steps (Interval 2, Day 2)

- Review and adjust any `JobApplication` enums or auth rate-limit thresholds if desired.
- Optionally verify live `POST /api/auth/register` / `login` / `GET /api/auth/me` against Atlas (cleaning up any test user afterward) if desired.
- Review `git status` & diff, verify `README.md` remains `0` bytes and zero secrets are staged, then commit and push `feature/interval-2-auth` once approved.
