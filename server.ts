import dotenv from "dotenv";
dotenv.config();

import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

// Backend imports
import apiRoutes from "./backend/src/routes/index.js";
import { healthController } from "./backend/src/controllers/health.controller.js";
import { bootstrapAdminUser } from "./backend/src/services/bootstrap.service.js";
import { errorMiddleware } from "./backend/src/middleware/error.middleware.js";
import { 
  pathSanitizationMiddleware, 
  securityHeadersMiddleware, 
  apiRateLimiter, 
  authRateLimiter 
} from "./backend/src/middleware/security.middleware.js";
import prisma from "./backend/src/prisma/index.js";
import { processDueEmailReminders } from "./backend/src/services/email.service.js";
import { processDueFollowUpReminders } from "./backend/src/services/follow-up-reminder.service.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3001;

  // 1. Path sanitization & traversal defense (Highest Priority)
  app.use(pathSanitizationMiddleware);

  // 2. Production Security Headers & Custom Policies
  app.use(securityHeadersMiddleware);

  // 3. Helmet configuration
  app.use(helmet({
    contentSecurityPolicy: process.env.NODE_ENV === "production" ? {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        connectSrc: ["'self'", "ws:", "wss:"],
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

  // 4. CORS configuration with origin validation
  const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",").map(s => s.trim())
    : ["http://localhost:3000", "http://localhost:3001", "http://localhost:5173", "http://127.0.0.1:3000", "http://127.0.0.1:3001"];

  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== "production") {
        callback(null, true);
      } else {
        callback(new Error("CORS policy: Access denied from unauthorized origin"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
  }));

  app.use(morgan("dev"));
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));

  // Verify and log DB connection with retries
  const maxRetries = 5;
  let currentRetry = 0;
  let connected = false;

  while (currentRetry < maxRetries && !connected) {
    try {
      await prisma.$connect();
      console.log("✅ Database connected successfully");
      connected = true;
      // Auto-bootstrap administrator account on startup
      try {
        await bootstrapAdminUser();
      } catch (bootErr: any) {
        console.warn("⚠️ Warning during admin bootstrap:", bootErr.message || bootErr);
      }
    } catch (err: any) {
      currentRetry++;
      console.error(`❌ Database connection failed (attempt ${currentRetry}/${maxRetries}):`, err.message || err);
      if (currentRetry < maxRetries) {
        console.log(`Retrying in ${currentRetry * 2} seconds...`);
        await new Promise(resolve => setTimeout(resolve, currentRetry * 2000));
      }
    }
  }

  if (!connected) {
    throw new Error("⛔ Could not connect to database after multiple attempts.");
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

  // 5. Dedicated Unauthenticated & Rate-Limit-Exempt Health/Readiness Probes
  // These endpoints are mounted BEFORE rate-limiters and auth to guarantee 100% startup resilience
  app.get("/health", healthController.getLiveness);
  app.get("/health/live", healthController.getLiveness);
  app.get("/health/ready", healthController.getReadiness);
  app.get("/health/details", healthController.getDetails);
  app.get("/status", healthController.getLiveness);
  app.get("/api/health", healthController.getHealth);
  app.get("/api/health/live", healthController.getLiveness);
  app.get("/api/health/ready", healthController.getReadiness);
  app.get("/api/health/details", healthController.getDetails);
  app.get("/api/status", healthController.getLiveness);
  app.get("/api/health-check", healthController.getHealth);

  // 6. Rate limiters on sensitive and general API routes
  app.use("/api/auth", authRateLimiter);
  app.use("/api", apiRateLimiter);

  // API Routes
  console.log('API Router Status:', typeof apiRoutes === 'function' ? 'Valid' : 'Invalid (' + typeof apiRoutes + ')');
  
  app.use("/api", (req, res, next) => {
    console.log(`[${new Date().toISOString()}] API Request: ${req.method} ${req.url}`);
    next();
  }, apiRoutes);

  // Specific 404 for API routes to prevent HTML fallback
  app.use("/api/*", (req, res) => {
    console.log(`Unmatched API: ${req.method} ${req.originalUrl}`);
    res.status(404).json({
      success: false,
      message: `API route not found: ${req.originalUrl}`,
      error: "NotFound"
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Error Handling (Must be after all routes)
  app.use(errorMiddleware);

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
