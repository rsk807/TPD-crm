import dotenv from "dotenv";
dotenv.config();

import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

// Backend imports
import apiRoutes from "./backend/src/routes/index.js";
import { config } from "./backend/src/config/index.js";
import { healthController } from "./backend/src/controllers/health.controller.js";
import { authMiddleware, requireSuperAdmin } from "./backend/src/middleware/auth.middleware.js";
import { bootstrapAdminUser } from "./backend/src/services/bootstrap.service.js";
import { errorMiddleware } from "./backend/src/middleware/error.middleware.js";
import {
  pathSanitizationMiddleware,
  securityHeadersMiddleware,
  apiRateLimiter,
} from "./backend/src/middleware/security.middleware.js";
import prisma, { reconfigurePrisma } from "./backend/src/prisma/index.js";
import { resolveDatabaseConnection } from "./backend/src/services/db-connection.service.js";
import { processDueEmailReminders } from "./backend/src/services/email.service.js";
import { processDueFollowUpReminders } from "./backend/src/services/follow-up-reminder.service.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = config.port;
  const isProd = config.env === "production";

  // Respect single reverse-proxy hop (Nginx / ALB) for accurate client IP rate-limiting & audit logs
  app.set("trust proxy", process.env.TRUST_PROXY === "false" ? false : 1);

  // 1. Path sanitization & traversal defense (Highest Priority)
  app.use(pathSanitizationMiddleware);

  // 2. Production Security Headers & Custom Policies
  app.use(securityHeadersMiddleware);

  // 3. Helmet configuration
  app.use(helmet({
    contentSecurityPolicy: isProd ? {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'self'"],
      },
    } : false,
    frameguard: { action: "sameorigin" },
    hidePoweredBy: true,
    noSniff: true,
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  }));

  // 4. CORS configuration with strict production origin allowlist
  const envOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean)
    : [];
  const appUrlOrigin = process.env.APP_URL?.trim();
  const allowedOrigins = envOrigins.length > 0
    ? envOrigins
    : isProd
      ? (appUrlOrigin ? [appUrlOrigin] : [])
      : ["http://localhost:3000", "http://localhost:3001", "http://localhost:5173", "http://127.0.0.1:3000", "http://127.0.0.1:3001"];

  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("CORS policy: Access denied from unauthorized origin"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
  }));

  app.use(morgan(isProd ? "combined" : "dev"));
  app.use(express.json({ limit: "8mb" }));
  app.use(express.urlencoded({ extended: true, limit: "8mb" }));

  // Database connection resolution (strict in prod; auto-discovery allowed in local dev only)
  let dbConn: { url?: string; source: string };
  try {
    dbConn = await resolveDatabaseConnection();
    if (dbConn.url && dbConn.url !== process.env.DATABASE_URL) {
      await reconfigurePrisma(dbConn.url);
    }
  } catch (err: unknown) {
    console.error("❌ Fatal Database Connection Error:", err instanceof Error ? err.message : err);
    throw err;
  }

  await prisma.$connect();
  console.log(`✅ Database connected successfully (${dbConn.source === "local_postgres" ? "Local PostgreSQL" : "Primary"})`);

  // Administrator bootstrap verification (fatal on error in production)
  try {
    await bootstrapAdminUser();
  } catch (bootErr: unknown) {
    if (isProd) {
      throw bootErr;
    }
    console.warn("⚠️ Warning during admin bootstrap:", bootErr instanceof Error ? bootErr.message : bootErr);
  }

  // 1. Email Reminders Background Loop (every 60 seconds)
  const emailReminderTimer = setInterval(() => {
    void processDueEmailReminders().catch(error => console.error('Email reminder delivery cycle failed:', error.message));
  }, 60_000);
  emailReminderTimer.unref();

  // 2. Automated Follow-Up Reminders Background Engine (every 60 seconds)
  const followUpReminderTimer = setInterval(() => {
    void processDueFollowUpReminders().catch(error => console.error('Follow-up reminder engine cycle failed:', error.message));
  }, 60_000);
  followUpReminderTimer.unref();

  // Initial follow-up reminder check on server boot (delayed 3s)
  setTimeout(() => {
    void processDueFollowUpReminders().catch(error => console.error('Initial follow-up reminder cycle failed:', error.message));
  }, 3000);

  // 5. Dedicated Health/Readiness Probes (detailed diagnostics require Super Admin auth)
  app.get("/health", healthController.getLiveness);
  app.get("/health/live", healthController.getLiveness);
  app.get("/health/ready", healthController.getReadiness);
  app.get("/status", healthController.getLiveness);
  app.get("/api/health", healthController.getHealth);
  app.get("/api/health/live", healthController.getLiveness);
  app.get("/api/health/ready", healthController.getReadiness);
  app.get("/api/health/details", authMiddleware, requireSuperAdmin, healthController.getDetails);
  app.get("/api/status", healthController.getLiveness);
  app.get("/api/health-check", healthController.getHealth);

  // 6. Rate limiter on API routes (auth endpoints apply targeted authRateLimiter in auth.routes.ts)
  app.use("/api", apiRateLimiter);

  // API Routes
  app.use("/api", apiRoutes);

  // Specific 404 for API routes to prevent HTML fallback
  app.use("/api", (req, res) => {
    res.status(404).json({
      success: false,
      message: `API route not found: ${req.originalUrl}`,
      error: "NotFound"
    });
  });

  // Vite middleware for development (dynamically imported so production runtime avoids loading dev tooling)
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Error Handling (Must be after all routes)
  app.use(errorMiddleware);

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`\n${signal} received. Closing server cleanly...`);
    clearInterval(emailReminderTimer);
    clearInterval(followUpReminderTimer);
    server.close(() => {
      void prisma.$disconnect().catch(() => {}).finally(() => process.exit(0));
    });
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
}

startServer();
