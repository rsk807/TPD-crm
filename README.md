# TPD-CRM

A full-stack CRM built with React 19, Express, Prisma, and PostgreSQL.

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + Vite + TailwindCSS v4 + React Router v7 |
| Backend | Express.js + Prisma ORM |
| Database | PostgreSQL |
| Runtime | **Bun** |
| Auth | JWT (bcrypt + jsonwebtoken) |
| Email | Resend (optional) |

---

## Quick Start

### 1. Start PostgreSQL (Docker)

```bash
docker compose up -d
```

This starts `postgres:alpine` on `localhost:5432`.

### 2. Install dependencies

```bash
bun install
```

### 3. Run database migrations + seed

```bash
bunx prisma migrate deploy
bun seed
```

### 4. Start the app

```bash
bun dev
```

Open **http://localhost:3001**

---

## Default Admin

| Field | Value |
|-------|-------|
| Email | `admin@example.com` |
| Password | `admin123` |

> Change `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` before first run to use different credentials.

---

## Environment Variables

Copy `.env.example` and fill in:

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `JWT_SECRET` | ✅ | Min 32-char random secret |
| `JWT_EXPIRES_IN` | ✅ | e.g. `1d`, `7d` |
| `NODE_ENV` | ✅ | `development` or `production` |
| `PORT` | ✅ | Default `3001` |
| `ADMIN_EMAIL` | ✅ | Bootstrap admin email |
| `ADMIN_PASSWORD` | ✅ | Bootstrap admin password |
| `RESEND_API_KEY` | ❌ | Email delivery (optional) |
| `EMAIL_FROM` | ❌ | Sender address (optional) |
| `GEMINI_API_KEY` | ❌ | AI insights (optional) |

---

## Scripts

```bash
bun dev              # Start dev server (Express + Vite HMR)
bun build            # Build frontend for production
bun seed             # Seed roles, permissions, and admin user
bun seed:purchase    # Seed sample purchase data
bun seed:todos       # Seed sample todos
bun seed:users       # Seed sample users

bunx prisma studio   # Open Prisma Studio (DB browser)
bunx prisma migrate dev  # Create a new migration

docker compose up -d     # Start Postgres
docker compose down      # Stop Postgres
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
