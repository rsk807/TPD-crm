# TPD_CRM — Database Migration & Production Operations Runbook

**Organization:** Technophiles Den (TPD)  
**Product:** `TPD_CRM`  
**Target Production Domain (Phase 2):** `https://crm.technophilesden.com`  
**Database Engine / ORM:** PostgreSQL 18 / Prisma `6.19.3`

---

## 1. Prisma Migration Architecture

Migrations are strictly tracked in `prisma/migrations/`:

- `prisma/migrations/migration_lock.toml` — Locked to `provider = "postgresql"`.
- `prisma/migrations/20261217000000_baseline_init/migration.sql` — Initial schema baseline (PostgreSQL DDL).
- `prisma/migrations/20261217010000_financial_decimal_fks_indexes/migration.sql` — Converts `56` IEEE `Float` financial/rate columns to exact `DECIMAL(14,2)` / `DECIMAL(14,4)` types and adds missing foreign keys and lookup/composite indexes.

Production runtime startup (`server.ts` -> `backend/src/services/db-connection.service.ts`) NEVER mutates the database schema via `prisma db push`. Schema changes must always be applied through `prisma migrate deploy` before application rollout.

---

## 2. Database Backup Procedure (Mandatory Before Any Migration)

Create a compressed, timestamped logical backup off-repo before touching any existing PostgreSQL instance:

```bash
# Example on Ubuntu/Linux host (store outside repository directory, e.g. /var/backups/tpd-crm/)
mkdir -p /var/backups/tpd-crm
chmod 700 /var/backups/tpd-crm
pg_dump --format=custom --no-owner --no-privileges \
  --file="/var/backups/tpd-crm/crm_db_pre_migrate_$(date +%Y%m%d_%H%M%S).dump" \
  "$DATABASE_URL"
```

Confirm non-zero backup size and inspect archive readability:

```bash
pg_restore --list /var/backups/tpd-crm/crm_db_pre_migrate_*.dump | head -n 30
```

---

## 3. Procedure A — Fresh Database Installation

Use only for a brand-new empty PostgreSQL database (such as CI, staging, or fresh Phase 2 RDS/PostgreSQL):

1. Set `DATABASE_URL`, strong `JWT_SECRET` (>= 64 hex/base64 chars), `ALLOWED_ORIGINS`, `APP_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` (>= 12 chars) in environment.
2. Apply all versioned migrations:
   ```bash
   bunx prisma migrate deploy
   bunx prisma generate
   ```
3. Run idempotent RBAC and system seeders:
   ```bash
   bun run seed
   ```
4. Verify `_prisma_migrations` shows both migrations with `finished_at IS NOT NULL` and `rolled_back_at IS NULL`.

---

## 4. Procedure B — Adopting an Existing Pre-Migration Database (e.g., Local `crm_db`)

Existing pre-Phase-1 PostgreSQL databases created via `prisma db push` (such as local `crm_db`, which currently has `55` tables, `56` `double precision`/`real` columns, `0` `_prisma_migrations` table, `57` leads, and `2` users) **must NOT run `migrate deploy` blindly** until the baseline is adopted safely:

1. **Back up the database** using Section 2 (`pg_dump --format=custom ...`).
2. **Verify schema pre-state:** Confirm `_prisma_migrations` does not yet exist and core tables (`users`, `leads`, `invoices`, `vendor_bills`, `expenses`, `ledger_entries`) match expected pre-baseline structure.
3. **Optional dry-run clone verification (recommended):** Restore the dump to a temporary database (`crm_db_clone`) and execute steps 4–6 there first.
4. **Mark the baseline migration as applied** (only if the existing schema genuinely represents the pre-Decimal pushed state):
   ```bash
   bunx prisma migrate resolve --applied 20261217000000_baseline_init
   ```
5. **Deploy the Decimal, FK, and Index migration:**
   ```bash
   bunx prisma migrate deploy
   bunx prisma generate
   ```
6. **Verify post-migration integrity** using Section 6 below.

---

## 5. Rollback & Recovery Strategy

If `prisma migrate deploy` fails or post-migration validation uncovers unexpected data conversion anomalies:

1. **Halt application rollout immediately** (stop or do not switch traffic to the new release).
2. **Restore from the pre-migration `.dump` artifact** onto a clean database or recreated schema:
   ```bash
   dropdb --if-exists crm_db_restore && createdb -O "$POSTGRES_USER" crm_db_restore
   pg_restore --no-owner --no-privileges --dbname=crm_db_restore /var/backups/tpd-crm/crm_db_pre_migrate_*.dump
   ```
3. **Verify restored row counts** before switching connection strings back or retrying migration fixes.
4. **Mark failed migration attempt if retrying on same instance:** Use `prisma migrate resolve --rolled-back 20261217010000_financial_decimal_fks_indexes` only after returning database state cleanly to pre-migration DDL.

---

## 6. Post-Migration & Integrity Verification Queries

Run read-only verification checks after migration:

```sql
-- 1. Confirm applied Prisma migrations
SELECT migration_name, finished_at, rolled_back_at
FROM _prisma_migrations
ORDER BY started_at;

-- 2. Confirm 0 remaining float columns on monetary/rate columns
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND data_type IN ('double precision', 'real')
ORDER BY table_name, column_name;

-- 3. Confirm operational record counts match pre-migration baseline
SELECT
  (SELECT count(*) FROM users) AS users_count,
  (SELECT count(*) FROM leads) AS leads_count,
  (SELECT count(*) FROM customers) AS customers_count,
  (SELECT count(*) FROM invoices) AS invoices_count,
  (SELECT count(*) FROM payments) AS payments_count,
  (SELECT count(*) FROM ledger_entries) AS ledger_count;
```

---

## 7. Legacy `recovery@orbit.local` Account Remediation Runbook

Forensic read-only inspection of local `crm_db` confirmed:

- `recovery@orbit.local` exists in `users` (`id: bf43a44c-e071-4add-8f82-53e278e39953`) with **`Super Admin` privileges** (`isActive = true`, `loginAccess = true`, `status = 'Active'`).
- It has **`0` foreign-key references** in `leads`, `customers`, `contacts`, `todos`, `audit_logs`, or `notifications`.
- Only one other active super admin (`admin@example.com`) currently exists in local `crm_db`.

**Do NOT delete without completing steps 1–3 on the target database:**

1. **Ensure an authorized production Super Admin exists first:**
   ```sql
   SELECT u.id, u.email, u."isActive", u."loginAccess", array_agg(r.name) AS roles
   FROM users u
   JOIN "_RoleToUser" ru ON ru."B" = u.id
   JOIN roles r ON r.id = ru."A"
   WHERE u."deletedAt" IS NULL AND u."isActive" = true AND u."loginAccess" = true
   GROUP BY u.id, u.email, u."isActive", u."loginAccess";
   ```
   Verify at least one legitimate `@technophilesden.com` administrator account is active and tested before revoking legacy accounts.
2. **Soft-deactivate immediately (safest non-destructive step):**
   ```sql
   UPDATE users
   SET "isActive" = false,
       "loginAccess" = false,
       status = 'Inactive',
       "deletedAt" = NOW()
   WHERE email = 'recovery@orbit.local';
   ```
   Note: `authMiddleware` enforces `isActive`, `loginAccess`, and `deletedAt` live on every request, revoking existing JWT tokens immediately.
3. **Optional permanent deletion (after backup and FK verification):**
   Only run after confirming zero audit/owner references in the target DB:
   ```sql
   DELETE FROM "_RoleToUser" WHERE "B" = (SELECT id FROM users WHERE email = 'recovery@orbit.local');
   DELETE FROM users WHERE email = 'recovery@orbit.local';
   ```

---

## 8. Production Environment & Operational Readiness Checklist (Future Phase 2 Reference)

### Environment Variables (`backend/src/services/config-validator.service.ts`)

| Variable | Required in Prod | Purpose / Constraint |
| --- | --- | --- |
| `NODE_ENV` | **Yes** (`production`) | Enables fail-closed config validation, Helmet CSP, error masking, production logging |
| `PORT` | Optional (`3001`) | Express HTTP listener port (`1..65535`) |
| `DATABASE_URL` | **Yes** | PostgreSQL URI with `sslmode=require` (RDS), pool query params (`connection_limit`, `pool_timeout`) |
| `DB_CONNECTION_LIMIT` / `DB_POOL_TIMEOUT` / `DB_CONNECT_TIMEOUT` | Recommended | Connection pool sizing (`10` / `15s` / `10s` defaults) |
| `JWT_SECRET` | **Yes** | CSPRNG secret (`>= 32` chars; `64+` hex chars recommended); weak/placeholder literals rejected at boot |
| `JWT_EXPIRES_IN` | Recommended (`1d`) | JWT lifetime |
| `ALLOWED_ORIGINS` | **Yes** | Exact comma-separated origin allowlist (e.g. `https://crm.technophilesden.com`); wildcards `*` rejected |
| `APP_URL` | **Yes** | Public origin used in invitation links (`https://crm.technophilesden.com`) |
| `TRUST_PROXY` | Recommended (`true`) | Sets Express `trust proxy = 1` for single Nginx/ALB hop IP extraction (rate limits & audit IP) |
| `EMAIL_PROVIDER` / `RESEND_API_KEY` / `EMAIL_FROM` | Recommended | Rotated production Resend credential for invitations & password-reset notices |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Optional after seed | Strong (`>= 12` chars) initial admin credentials; remove/clear `ADMIN_FORCE_PASSWORD_RESET` after provisioning |
| `ALLOW_RUNTIME_DB_PUSH` | Forbidden in prod | Must be omitted or `false`; `true` aborts boot |
| `EXPOSE_DETAILED_HEALTH` | Forbidden in prod | Must be omitted or `false`; `true` aborts boot |

### Reverse Proxy, Health Probes, Lifecycle & Backups

- **Nginx / TLS Reverse Proxy:**
  - Terminate HTTPS (TLS 1.2/1.3) at Nginx / AWS ALB, redirect HTTP -> HTTPS (`301`), forward `X-Forwarded-For` and `X-Forwarded-Proto`, set `client_max_body_size 10m` (matching `express.json({ limit: '8mb' })`).
  - Keep `trust proxy` at `1` (`TRUST_PROXY=true`) so client IP rate limiting (`authRateLimiter` 20/15m in prod, `apiRateLimiter` 600/15m) cannot be spoofed from untrusted headers.
- **Health & Readiness Endpoints:**
  - `GET /health` & `GET /health/live` & `GET /api/health/live` — Lightweight event-loop liveness probe (200).
  - `GET /health/ready` & `GET /api/health/ready` — Verifies PostgreSQL `SELECT 1` within 3s (returns 503 if DB unreachable).
  - `GET /api/health/details` & `GET /api/system/info` — Authenticated Super Admin / `settings.view` diagnostics only.
- **Graceful Shutdown & Process Supervision:**
  - Run `bun run start` under `systemd` or `pm2` with `Restart=on-failure` / auto-restart.
  - On `SIGTERM` / `SIGINT`, `server.ts` clears background reminder intervals, closes the HTTP listener, and calls `prisma.$disconnect()` before exit (`0`).
- **Monitoring & Error Tracking:**
  - Aggregate stdout/stderr logs (`[INFO]`, `[WARN]`, `[ERROR]`, Express `combined` access logs) into CloudWatch Logs or structured log shipper; secrets and 500 stack traces are automatically redacted in production responses and `redactLogData` / `sanitizeAuditMetadata`.
- **2–3 Copy Backup Architecture (Phase 2 Target):**
  1. **Primary DB:** AWS RDS PostgreSQL (Multi-AZ / automated daily snapshots + continuous WAL PITR, RPO <= 5 min).
  2. **Off-Site / Independent Copy:** Encrypted nightly `pg_dump` or cross-region snapshot copy to versioned S3 with KMS encryption + bucket policy blocking public access and delete overrides.
  3. **Restoration Drill:** Monthly restore test into staging DB verifying `_prisma_migrations` + record counts + financial reconciliation.
