# TPD_CRM PHASE 10 — SECURITY AUDIT

**Audit Date:** August 14, 2026  
**Audited Domains:** Authentication, Password Management, Authorization, Security Headers, CORS, Rate Limiting, Audit Logging, Data Protection

---

## 1. Security Architecture & Findings

### 1.1 JWT (JSON Web Tokens)
* **Library:** `jsonwebtoken` v9.0.3.
* **Algorithm:** HMAC SHA-256 (default).
* **Secret Management:**
  - Configured in [backend/src/config/index.ts](file:///c:/Users/ProBook/Desktop/TPD_CRM/backend/src/config/index.ts).
  - Automatically validates secret strength. If the secret is missing, under 64 characters, or matches default/weak words (`secret`, `password`, `admin`, etc.), it automatically generates a 64-byte random hex cryptographic key and persists it to `.env` with restricted permissions.
* **Token Expiration:** Defaults to `1d` (configurable via `JWT_EXPIRES_IN`).
* **Verdict:** **ROBUST**.

### 1.2 Password Management & Hashing
* **Library:** `bcrypt` v6.0.0.
* **Salt Rounds:** 10 rounds on all password hashes.
* **Password Validation:** Enforces minimum 8 characters.
* **Password Reset Mechanism:**
  - Secure two-party approval flow (User requests -> Admin approves with temporary password).
  - Users cannot approve their own reset requests ([password-reset.controller.ts:103](file:///c:/Users/ProBook/Desktop/TPD_CRM/backend/src/modules/auth/password-reset.controller.ts#L103)).
  - Temporary passwords are hashed before storage; plain text is never persisted.
* **Verdict:** **ROBUST**.

### 1.3 Rate Limiting
* **Audit Finding:** **MISSING / VULNERABLE**.
* **Evidence:**
  - No rate-limiting package (`express-rate-limit`) is installed in `package.json`.
  - `server.ts` does not contain rate-limiting middleware.
  - Endpoints such as `POST /api/auth/login` and `POST /api/auth/request-password-reset` are susceptible to brute-force attempts.
* **Risk Level:** **HIGH**.

### 1.4 Helmet & Security Headers
* **Library:** `helmet` v8.1.0 in `server.ts`.
* **Configuration:**
  ```typescript
  app.use(helmet({
    contentSecurityPolicy: false, // Disabled for Vite dev mode compatibility
    frameguard: false,            // Disabled to allow iframe embedding
  }));
  ```
* **Audit Finding:** CSP (Content Security Policy) and Frameguard (X-Frame-Options) are disabled.
* **Risk Level:** **MEDIUM** (Acceptable in development; must be enabled in production).

### 1.5 CORS (Cross-Origin Resource Sharing)
* **Library:** `cors` v2.8.6 in `server.ts`.
* **Configuration:** `app.use(cors())` without origin restrictions (wildcard `*`).
* **Audit Finding:** Allows API requests from any origin. In production, this should be restricted to trusted frontend domains (`CLIENT_URL` / `ORBIT_URL`).
* **Risk Level:** **MEDIUM**.

### 1.6 Audit Logging & Forensics
* **Implementation:** [backend/src/middleware/audit.middleware.ts](file:///c:/Users/ProBook/Desktop/TPD_CRM/backend/src/middleware/audit.middleware.ts) and [backend/src/utils/audit.ts](file:///c:/Users/ProBook/Desktop/TPD_CRM/backend/src/utils/audit.ts).
* **Logged Events:**
  - All state-changing operations (`POST`, `PUT`, `PATCH`, `DELETE`).
  - Security events (`LOGIN_FAILED`, `ACCESS_DENIED`, `PASSWORD_RESET_REQUESTED`, `PASSWORD_RESET_APPROVED`, `PASSWORD_RESET_REJECTED`, `EMAIL_DELIVERY_FAILED`).
* **Data Sanitization:** Automatically redacts sensitive fields (`password`, `newPassword`, `currentPassword`, `token`, `secret`, `apiKey`).
* **Storage:** PostgreSQL `audit_logs` table with IP address, timestamp, user ID, module, and sanitized payload details.
* **Verdict:** **ROBUST & ENTERPRISE-GRADE**.

### 1.7 HTTP 403 to 400 Masking
* **Implementation:** [backend/src/utils/response.ts:37](file:///c:/Users/ProBook/Desktop/TPD_CRM/backend/src/utils/response.ts#L37):
  ```typescript
  const httpStatus = status === HttpStatus.FORBIDDEN ? HttpStatus.BAD_REQUEST : status;
  ```
* **Rationale in Code:** Prevents cloud reverse proxies (e.g. Cloudflare / AWS CloudFront) from intercepting HTTP 403 and serving raw generic HTML error pages instead of the CRM JSON error envelope.
* **Forensic Note:** Authorization failures return HTTP 400 with `{ success: false, message: "Insufficient permissions..." }`. The audit middleware correctly detects this via `res.locals.accessDenied` and logs an `ACCESS_DENIED` audit event.

---

## 2. Security Audit Summary Matrix

| Security Area | Control Mechanism | Status | Risk Assessment |
|---|---|---|---|
| **JWT Token Signing** | 64-byte cryptographic secret auto-generation | **PASS** | LOW |
| **Password Hashing** | Bcrypt (10 rounds) | **PASS** | LOW |
| **Password Reset Security** | Admin-governed approval with self-approval block | **PASS** | LOW |
| **API Authentication** | Live DB verification on every request | **PASS** | LOW |
| **API Authorization (RBAC)** | Role exclusion rules + Granular permission checks | **PASS** | LOW |
| **Audit Logging** | Real-time DB audit trail with sensitive field masking | **PASS** | LOW |
| **SQL Injection Defense** | Prisma parameterized queries / AST sanitization | **PASS** | LOW |
| **Rate Limiting** | None active on login or password reset | **FAIL** | **HIGH** |
| **Content Security Policy** | Disabled in `server.ts` | **WARN** | **MEDIUM** |
| **CORS Policy** | Wildcard `*` in `server.ts` | **WARN** | **MEDIUM** |
