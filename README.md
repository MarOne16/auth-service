# auth-service

An original sample authentication service, built from scratch for portfolio use. No employer
code — this is my own implementation of patterns I know well.

## What it demonstrates
- Email/password auth with **bcrypt** hashing
- **Short-lived access tokens** (JWT) + **httpOnly refresh-token cookie**
- **Refresh-token rotation** with server-side revocation
- **Role-based access control** (`requireAuth`, `requireRole`)
- Input validation with **zod**
- **PostgreSQL via Prisma** — typed schema, migrations, seed script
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
npm run db:push               # create tables from the Prisma schema
npm run db:seed               # optional: admin@example.com / changeme123

npm run dev                   # http://localhost:4000

# terminal 2 — web client
cd web
npm install
npm run dev                   # http://localhost:5173
```

Use migrations instead of `db:push` when you want a tracked history:
```bash
npm run db:migrate            # prisma migrate dev
```

## API
| Method | Path            | Purpose                                  |
|--------|-----------------|------------------------------------------|
| POST   | /auth/register  | create an account                        |
| POST   | /auth/login     | get access token + refresh cookie        |
| POST   | /auth/refresh   | rotate refresh, mint new access token    |
| POST   | /auth/logout    | revoke refresh, clear cookie             |
| GET    | /auth/me        | current user (requires access token)     |
| GET    | /admin/ping     | admin-only (RBAC demo)                    |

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
