# auth-service

An original sample authentication service, built from scratch for portfolio use. No employer
code — this is my own implementation of patterns I know well.

## What it demonstrates
- Email/password auth with **bcrypt** hashing
- **Short-lived access tokens** (JWT) + **httpOnly refresh-token cookie**
- **Refresh-token rotation** with server-side revocation
- **Role-based access control** (`requireAuth`, `requireRole`)
- Input validation with **zod**
- A small **React** client showing the full login / refresh / logout loop

## Layout
```
server/   Express + TypeScript API
web/      React + TypeScript client (Vite)
```

## Run it
```bash
# terminal 1
cd server
npm install
cp .env.example .env
npm run dev        # http://localhost:4000

# terminal 2
cd web
npm install
npm run dev        # http://localhost:5173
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

## Notes
The store is in-memory to keep the demo self-contained; the `store.ts` interfaces are shaped so
a real database (Postgres/Prisma) drops in without touching the route logic. Secrets come from
env; never commit a real `.env`.

## Tests
```bash
cd server && npm test
```
