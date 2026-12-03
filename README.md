# auth-service

<!-- Replace <owner> once pushed: -->
<!-- ![CI](https://github.com/<owner>/auth-service/actions/workflows/ci.yml/badge.svg) -->

An original sample authentication service, built from scratch for portfolio use. No employer
code — this is my own implementation of patterns I know well.

CI (`.github/workflows/ci.yml`) spins up Postgres, applies migrations, and runs typecheck +
tests (with the integration tests active) + build on every push and PR.

## What it demonstrates

- Email/password auth with **bcrypt** hashing
- **Short-lived access tokens** (JWT) + **httpOnly refresh-token cookie**
- **Refresh-token rotation** with server-side revocation
- **TOTP two-factor auth** (authenticator apps) with single-use **recovery codes**
- **Role-based access control** (`requireAuth`, `requireRole`)
- Input validation with **zod**
- **PostgreSQL via Prisma** — typed schema, tracked SQL migrations, seed script
- A small **React** client showing the full login / refresh / logout loop

## Layout

```
server/   Express + TypeScript API
web/      React + TypeScript client (Vite)
```

## Run it

```bash
# terminal 1 — API
cd server
npm install
cp .env.example .env

docker compose up -d          # starts Postgres on :5432
npm run db:deploy             # apply committed migrations
npm run db:seed               # optional: admin@example.com / changeme123

npm run dev                   # http://localhost:4000

# terminal 2 — web client
cd web
npm install
npm run dev                   # http://localhost:5173
```

### Pre-commit hooks

Husky + lint-staged run ESLint (`--fix`) and Prettier on staged files before each commit.
Activate them once per clone by installing the root tooling:

```bash
npm install        # at the repo root — sets up the git hook
```

On commit, only staged files are checked, each with its own package's ESLint/Prettier config.

### Migrations

A tracked migration history lives in `prisma/migrations/`.

```bash
npm run db:deploy             # apply existing migrations (CI / fresh DB / prod)
npm run db:migrate            # create a new migration after editing the schema (dev)
```

`db:push` is also available for throwaway prototyping (applies the schema without recording a
migration) — prefer `db:deploy` / `db:migrate` so schema changes stay version-controlled.

## API

| Method | Path              | Purpose                                     |
| ------ | ----------------- | ------------------------------------------- |
| POST   | /auth/register    | create an account                           |
| POST   | /auth/login       | get access token + refresh cookie           |
| POST   | /auth/refresh     | rotate refresh, mint new access token       |
| POST   | /auth/logout      | revoke refresh, clear cookie                |
| GET    | /auth/me          | current user (requires access token)        |
| GET    | /admin/ping       | admin-only (RBAC demo)                      |
| GET    | /auth/mfa/status  | whether 2FA is enabled (auth)               |
| POST   | /auth/mfa/setup   | start 2FA, returns otpauth + QR (auth)      |
| POST   | /auth/mfa/enable  | confirm code, returns recovery codes (auth) |
| POST   | /auth/mfa/disable | turn off 2FA with a code (auth)             |
| POST   | /auth/mfa/verify  | exchange MFA challenge + code for a session |

### Two-factor auth (TOTP)

When 2FA is on, `POST /auth/login` returns `{ mfaRequired: true, mfaToken }` instead of a
session — no tokens are issued yet. The client then calls `POST /auth/mfa/verify` with that
short-lived `mfaToken` and either a 6-digit TOTP code or a one-time recovery code to get the
access token + refresh cookie. Secrets live in `users.totpSecret`; recovery codes are stored
**bcrypt-hashed** in `recovery_codes` and consumed on use. The React client includes the login
challenge screen and an enable/disable panel (QR + recovery-code display).

## Data layer

`prisma/schema.prisma` defines `User` and `RefreshToken` (with a `Role` enum and a cascade from
user to tokens). `src/store.ts` wraps Prisma and maps rows back to small domain types (`User`,
`RefreshRecord`), so the route handlers depend on the store's shape — not on Prisma directly.
Swapping or mocking the data layer means changing one file. Secrets and `DATABASE_URL` come from
env; never commit a real `.env`.

## Tests

```bash
cd server && npm test
```

The token tests always run. The store tests are integration tests that run only when
`DATABASE_URL` is set (point it at a disposable test database); otherwise they skip.

The web client has its own **Vitest + Testing Library** suite (API behaviour and the login
view):

```bash
cd web && npm test
```
