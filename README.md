# TPD_CRM

A full-stack enterprise CRM built with React 19, Express, Prisma ORM, and PostgreSQL (Technophiles Den).

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + Vite 6 + TailwindCSS v4 + React Router v7 |
| Backend | Express.js + Prisma 6 ORM + TypeScript |
| Database | PostgreSQL (Decimal monetary precision + transactional migrations) |
| Runtime | **Bun** |
| Auth | JWT (`bcrypt` + `jsonwebtoken`) + DB-backed RBAC |
| Email | Resend (optional transactional SMTP/API delivery) |

---

## Quick Start

### 1. Start PostgreSQL

```bash
docker compose up -d
```

Or connect to an external PostgreSQL 16/18 instance via `DATABASE_URL` in `.env`.

### 2. Install dependencies

```bash
bun install
```

### 3. Run database migrations + seed

```bash
bunx prisma migrate deploy
bun run prisma:generate
bun run seed
```

### 4. Start the app

```bash
bun dev
```

Open **http://localhost:3001**

---

## Initial Super Admin Bootstrap

Set explicit bootstrap credentials via `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` (minimum 12 characters; never use default passwords in staging or production) in `.env` prior to initial startup or `bun run seed`, then remove `ADMIN_PASSWORD` from production `.env` after provisioning.

---

## Environment Variables

Copy `.env.example` to `.env` and fill in required values:

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `JWT_SECRET` | ✅ | Random secret (minimum 32 chars, 64 hex chars recommended) |
| `JWT_EXPIRES_IN` | ✅ | e.g. `1d` |
| `NODE_ENV` | ✅ | `development`, `test`, or `production` |
| `PORT` | ✅ | Default `3001` |
| `ALLOWED_ORIGINS` | ✅ (prod) | Comma-separated allowed origins (e.g. `https://crm.technophilesden.com`) |
| `APP_URL` | ✅ (prod) | Public application URL for invitation/reset links |
| `TRUST_PROXY` | ⬜ | Express `trust proxy` hop setting (e.g. `1` behind Nginx) |
| `DB_CONNECTION_LIMIT` | ⬜ | Prisma PostgreSQL connection pool size (default `10`) |
| `DB_POOL_TIMEOUT` | ⬜ | Pool timeout in seconds (default `15`) |
| `ADMIN_EMAIL` | ⬜ | Bootstrap Super Admin email for initial provisioning |
| `ADMIN_PASSWORD` | ⬜ | Strong bootstrap password (>= 12 chars); unset after provisioning |
| `RESEND_API_KEY` | ⬜ | Resend API key for transactional email |
| `EMAIL_FROM` | ⬜ | Sender address (e.g. `TPD_CRM <noreply@technophilesden.com>`) |

---

## Scripts

```bash
bun dev                   # Start dev server (Express + Vite HMR)
bun run build             # Build frontend production bundle
bun run typecheck         # Run TypeScript check (tsc --noEmit)
bun run lint              # Run ESLint across repository
bun test                  # Run automated unit & PostgreSQL integration suite
bun run check:permissions # Validate RBAC permission catalog against routes & guards
bun run prisma:deploy     # Apply versioned Prisma migrations (migrate deploy)
bun run prisma:generate   # Generate Prisma client
```

---

## Project Structure

```
TPD-crm/
├── backend/src/          # Express API
│   ├── modules/          # 25 feature modules (auth, leads, sales, ...)
│   ├── middleware/       # Auth, rate-limit, audit, error handlers
│   ├── services/         # Bootstrap, email, notifications, reminders
│   ├── permissions/      # Permission catalog & role presets
│   ├── prisma/           # Prisma client singleton
│   ├── seed/             # Database seeders
│   └── utils/            # Shared utilities
├── src/                  # React frontend
│   ├── pages/            # 60+ page components across 9 modules
│   ├── components/       # Shared UI components
│   └── lib/              # Auth context, API client, utilities
├── prisma/
│   └── schema.prisma     # 35+ models
├── server.ts             # Unified Express + Vite entry point
├── docker-compose.yml    # PostgreSQL service
└── .env                  # Local environment variables
```
