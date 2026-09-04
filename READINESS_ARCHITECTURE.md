# ORBIT CRM — Production Readiness & Health Architecture

## 1. Executive Summary & Root-Cause Analysis

### Previous Issue
During the unified startup sequence (`start-all.ps1`), the system previously executed API readiness checks by attempting to authenticate against `/api/auth/login` using hardcoded/seeded admin credentials (`scripts/startup-verifier.ts`). 

Because `/api/auth/login` is protected by `authRateLimiter` (which enforces a strict limit of 5 requests per 15 minutes per IP address to defend against credential brute-force attacks), repeated startups or verifications quickly triggered:

```http
HTTP 429 Too Many Requests
{
  "success": false,
  "message": "Too many requests. Please try again after 15 minutes.",
  "error": "RATE_LIMIT_EXCEEDED"
}
```

This caused the entire startup orchestrator to abort with `ORBIT CRM STARTUP FAILED`, even when the backend API, database, and all business services were 100% healthy and operational.

---

## 2. Fundamental Architectural Principle: Probe Isolation

In modern cloud and enterprise architectures (Kubernetes, Docker Swarm, Systemd), **Liveness and Readiness probes must be completely decoupled from business workflows and authentication mechanisms.**

### Why Readiness Checks Must NEVER Depend on Login/Auth Endpoints:

1. **Security Policy Interference**:
   - Authentication endpoints are naturally high-risk targets that require strict brute-force rate limiters, captchas, account lockouts, and IP throttling.
   - Health probes are high-frequency, automated internal polls. Coupling them triggers false-positive rate-limit violations.

2. **Zero Dependency on Credentials or Identities**:
   - Readiness indicates whether the *infrastructure* (Node process, network socket, database pool) is capable of handling incoming traffic.
   - A service is ready even if no users are logged in, if test credentials change, or if user accounts are temporarily locked.

3. **No Side Effects & Low Overhead**:
   - Login endpoints perform bcrypt password hashing (CPU-intensive), generate JWTs, and create audit log entries in the database.
   - Repeated health checks on login exhaust server CPU, pollute audit trails, and degrade performance.

4. **Independent Blast Radii**:
   - If an identity provider, user credential, or RBAC rule is misconfigured, it must not prevent the infrastructure daemon from booting and serving diagnostic or administrative interfaces.

---

## 3. Hierarchical Health Check Architecture

ORBIT CRM implements a hierarchical health architecture:

```
                  ┌───────────────────────────────┐
                  │    Incoming Request           │
                  └──────────────┬────────────────┘
                                 │
         ┌───────────────────────┴───────────────────────┐
         ▼                                               ▼
┌──────────────────┐                           ┌──────────────────┐
│  Health Probes   │                           │ Business Routes  │
│  (Immune/Exempt) │                           │ (Rate-Limited,   │
│  - /health       │                           │  Authenticated,  │
│  - /health/ready │                           │  Audited)        │
│  - /health/live  │                           └──────────────────┘
│  - /api/health   │
└──────────────────┘
```

### Hierarchy Overview:

| Endpoint | Type | Target Use | Checks Performed | Expected Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET /health`<br>`GET /health/live`<br>`GET /status` | **Liveness Probe** | Process monitors, Load balancer basic ping | Node.js process alive, Express event loop listening | `200 OK`<br>`{ "status": "alive" }` |
| `GET /health/ready`<br>`GET /api/health/ready`<br>`GET /api/health` | **Readiness Probe** | `startup-verifier.ts`, `start-all.ps1`, K8s readiness | Database connectivity (`SELECT 1`), query latency measurement | `200 OK` (or `503 Unavailable`)<br>`{ "status": "ready", "services": { ... } }` |
| `GET /health/details`<br>`GET /api/health/details` | **Diagnostics** | Operations center, Dev debugging | Memory usage (RSS/Heap), Uptime, Platform, Dependency Latencies | `200 OK`<br>`{ "memory": { ... }, "dependencies": { ... } }` |

---

## 4. Database Latency Measurement

Rather than a generic pass/fail ping, the readiness probe measures database response time on every check:

```typescript
const startTime = Date.now();
await prisma.$queryRaw`SELECT 1`;
const latencyMs = Date.now() - startTime;
```

**Payload Example (`GET /health/ready`):**
```json
{
  "success": true,
  "status": "ready",
  "timestamp": "2026-08-25T11:50:00.000Z",
  "services": {
    "api": {
      "status": "healthy"
    },
    "database": {
      "status": "healthy",
      "latencyMs": 3
    },
    "redis": {
      "status": "not_configured"
    },
    "storage": {
      "status": "healthy"
    }
  }
}
```

If the database is unreachable or times out (>3000ms), the endpoint immediately returns HTTP 503:
```json
{
  "success": false,
  "status": "unhealthy",
  "timestamp": "2026-08-25T11:50:00.000Z",
  "services": {
    "api": { "status": "healthy" },
    "database": {
      "status": "unreachable",
      "latencyMs": 3001,
      "error": "Database connection failed"
    }
  }
}
```

---

## 5. Middleware Exclusions & Rate Limiting Immunity

All health endpoints are guaranteed **100% immunity** from rate limits, authentication, sessions, CSRF, and RBAC via a two-layer defense:

1. **Express Route Mounting Order (`server.ts`)**:
   - Health probes are mounted *before* `apiRateLimiter` and `authRateLimiter`.
2. **Explicit Rate-Limiter Skip Predicate (`security.middleware.ts` & `rate-limit.middleware.ts`)**:
   ```typescript
   export const isHealthEndpoint = (req: Request): boolean => {
     const path = (req.path || '').toLowerCase();
     const originalUrl = (req.originalUrl || req.url || '').toLowerCase();
     return (
       path === '/health' || path.startsWith('/health/') ||
       path === '/status' || path === '/api/health' ||
       path.startsWith('/api/health/') || path === '/api/status' ||
       originalUrl.startsWith('/health') || originalUrl.startsWith('/api/health')
     );
   };
   ```

---

## 6. Startup Decision Matrix & Resilience

### Startup Success Rules:

| Component / Probe | Outcome | Startup Decision | Action / Log |
| :--- | :--- | :--- | :--- |
| **API Health / Readiness** | `HTTP 200` | **PASS** | Backend marked operational |
| **Database Connectivity** | `status: "healthy"` | **PASS** | DB marked operational |
| **Auth Probe** | `HTTP 429 (Rate Limited)` | **WARNING (PASS)** | Log `WARNING: Login endpoint rate limited; Continuing startup` |
| **Auth Probe** | `HTTP 401 (Unauthorized)` | **WARNING (PASS)** | Log `WARNING: Test credentials not authorized; Continuing startup` |
| **Auth Probe** | `Network Notice` | **WARNING (PASS)** | Log warning, proceed with startup |
| **API Server** | Connection Refused / Offline | **FAIL** | Retry with exponential backoff (5 attempts); abort if unreachable |
| **Database** | Offline / `HTTP 503` | **FAIL** | Retry with exponential backoff (5 attempts); abort if unreachable |

### Exponential Backoff Policy (`startup-verifier.ts`):
- **Attempt 1**: Immediate check
- **Attempt 2**: Wait 2 seconds
- **Attempt 3**: Wait 4 seconds
- **Attempt 4**: Wait 8 seconds
- **Attempt 5**: Wait 16 seconds

---

## 7. Verification & Automated Testing

Run the automated readiness test suite:
```bash
npm run test:readiness
```

### Covered Test Scenarios:
1. **Liveness, Readiness, & Diagnostic Endpoints**: Validates payload structure and latency calculation.
2. **High-Concurrency Rate Limit Exemption**: Fires 30 consecutive requests to `/health/ready` to prove 0 rate limit violations.
3. **Login Rate-Limiting Resilience**: Proves startup passes with exit code 0 when login returns HTTP 429.
4. **Invalid Credentials Resilience**: Proves startup passes with exit code 0 when login returns HTTP 401.
5. **Offline Backend Detection**: Proves startup fails with exit code 1 only on genuine service outages.
6. **Database Down (HTTP 503)**: Proves readiness properly reports 503 when the database is unavailable.
