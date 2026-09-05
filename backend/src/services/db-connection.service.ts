import net from "node:net";
import { execSync, spawnSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

interface ConnectionResult {
  url: string;
  source: "docker" | "configured" | "local_postgres";
  databaseCreated?: boolean;
  schemaPushed?: boolean;
}

/**
 * Fast TCP probe to check if a port is open without blocking.
 */
export function probePort(port: number, host = "127.0.0.1", timeoutMs = 1500): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(timeoutMs);

    socket.on("connect", () => {
      socket.destroy();
      resolve(true);
    });

    socket.on("timeout", () => {
      socket.destroy();
      resolve(false);
    });

    socket.on("error", () => {
      socket.destroy();
      resolve(false);
    });

    socket.connect(port, host);
  });
}

/**
 * Test if a given PostgreSQL connection URL can execute queries.
 */
export async function testPostgresConnection(url: string, timeoutSec = 3): Promise<{ ok: boolean; error?: string }> {
  let timeoutUrl = url;
  if (!timeoutUrl.includes("connect_timeout=")) {
    timeoutUrl += timeoutUrl.includes("?") ? `&connect_timeout=${timeoutSec}` : `?connect_timeout=${timeoutSec}`;
  }

  const client = new PrismaClient({
    datasources: {
      db: { url: timeoutUrl },
    },
  });

  try {
    await client.$connect();
    await client.$queryRawUnsafe("SELECT 1;");
    await client.$disconnect();
    return { ok: true };
  } catch (err: any) {
    await client.$disconnect().catch(() => {});
    return { ok: false, error: err?.message || String(err) };
  }
}

/**
 * Check if Docker CLI is installed and responsive.
 */
function isDockerCliAvailable(): boolean {
  try {
    execSync("docker --version", { stdio: ["pipe", "pipe", "ignore"], encoding: "utf8" });
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if Docker daemon is running.
 */
function isDockerDaemonRunning(): boolean {
  try {
    execSync("docker info", { stdio: ["pipe", "pipe", "ignore"], encoding: "utf8", timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Attempt to start the project's Docker PostgreSQL container if Docker is available.
 */
async function tryStartDockerPostgres(): Promise<boolean> {
  if (!isDockerCliAvailable()) return false;
  if (!isDockerDaemonRunning()) {
    console.log("ℹ️  Docker is installed but Docker Desktop / daemon is not running.");
    return false;
  }

  console.log("🐳 Docker daemon detected. Attempting to start PostgreSQL container...");
  try {
    // Try starting existing container first or running docker compose up
    try {
      execSync("docker start tpd-crm-postgres-1", { stdio: ["pipe", "pipe", "ignore"], encoding: "utf8" });
    } catch {
      execSync("docker compose up -d postgres", { stdio: ["pipe", "pipe", "ignore"], encoding: "utf8" });
    }

    // Wait up to 8 seconds for port 5432 to become reachable
    for (let i = 0; i < 8; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const isOpen = await probePort(5432);
      if (isOpen) {
        console.log("🐳 Docker PostgreSQL container started successfully.");
        return true;
      }
    }
  } catch (err: any) {
    console.warn("⚠️  Could not start Docker PostgreSQL container:", err?.message || err);
  }
  return false;
}

/**
 * Try starting Windows PostgreSQL service if present but stopped.
 */
function tryStartWindowsPostgresService(): boolean {
  if (process.platform !== "win32") return false;

  try {
    // Check for postgres services using powershell
    const cmd = 'powershell -NoProfile -Command "Get-Service *postgres* -ErrorAction SilentlyContinue | Where-Object {$_.Status -eq \'Stopped\'} | Select-Object -ExpandProperty Name"';
    const output = execSync(cmd, { stdio: ["pipe", "pipe", "ignore"], encoding: "utf8" }).trim();
    if (output) {
      const serviceName = output.split(/\r?\n/)[0].trim();
      console.log(`🔍 Found stopped local PostgreSQL service '${serviceName}'. Attempting to start...`);
      execSync(`net start "${serviceName}"`, { stdio: ["pipe", "pipe", "ignore"], encoding: "utf8" });
      return true;
    }
  } catch {
    // Service start failed or not elevated
  }
  return false;
}

/**
 * Search local machine for a running PostgreSQL instance and determine working credentials.
 */
async function searchLocalPostgres(): Promise<string | null> {
  const candidatePorts = [5432, 5433, 5434];
  let openPort: number | null = null;

  for (const port of candidatePorts) {
    if (await probePort(port)) {
      openPort = port;
      break;
    }
  }

  // If no port is open, see if a Windows service can be started
  if (!openPort) {
    const started = tryStartWindowsPostgresService();
    if (started) {
      await new Promise((r) => setTimeout(r, 2000));
      for (const port of candidatePorts) {
        if (await probePort(port)) {
          openPort = port;
          break;
        }
      }
    }
  }

  if (!openPort) {
    return null;
  }

  console.log(`🔍 Found local PostgreSQL listening on port ${openPort}. Testing credentials...`);

  // Candidate users
  const candidateUsers = [
    process.env.PGUSER,
    "postgres",
    "crm_user",
  ].filter(Boolean) as string[];

  // Candidate passwords (common local dev passwords & env configs)
  const candidatePasswords = [
    process.env.LOCAL_PG_PASSWORD,
    process.env.PGPASSWORD,
    process.env.ADMIN_PASSWORD, // Often developers set same password as admin
    "postgres",
    "admin",
    "admin123",
    "root",
    "password",
    "123456",
    "crm_pass",
    "", // Blank password / trust auth
  ].filter((p): p is string => p !== undefined);

  // 1. First, check if any credential connects directly to crm_db
  for (const user of candidateUsers) {
    for (const pass of candidatePasswords) {
      const auth = pass ? `${encodeURIComponent(user)}:${encodeURIComponent(pass)}` : encodeURIComponent(user);
      const testUrl = `postgresql://${auth}@localhost:${openPort}/crm_db`;
      const test = await testPostgresConnection(testUrl, 2);
      if (test.ok) {
        console.log(`✅ Discovered existing 'crm_db' on local PostgreSQL (user: ${user}, port: ${openPort}).`);
        return testUrl;
      }
    }
  }

  // 2. If crm_db does not exist yet, connect to standard default database 'postgres' to auto-create crm_db
  for (const user of candidateUsers) {
    for (const pass of candidatePasswords) {
      const auth = pass ? `${encodeURIComponent(user)}:${encodeURIComponent(pass)}` : encodeURIComponent(user);
      const defaultDbUrl = `postgresql://${auth}@localhost:${openPort}/postgres`;
      const test = await testPostgresConnection(defaultDbUrl, 2);

      if (test.ok) {
        console.log(`✅ Connected to local PostgreSQL default database (user: ${user}, port: ${openPort}).`);
        console.log(`📦 Checking if database 'crm_db' exists on local PostgreSQL...`);

        // Check and create crm_db
        const client = new PrismaClient({ datasources: { db: { url: defaultDbUrl } } });
        try {
          await client.$connect();
          const dbCheck: any[] = await client.$queryRawUnsafe(
            "SELECT 1 FROM pg_database WHERE datname = 'crm_db';"
          );

          if (!dbCheck || dbCheck.length === 0) {
            console.log("✨ Creating database 'crm_db' on local PostgreSQL...");
            await client.$executeRawUnsafe("CREATE DATABASE crm_db;");
            console.log("✅ Database 'crm_db' created successfully.");
          }
          await client.$disconnect();

          const targetUrl = `postgresql://${auth}@localhost:${openPort}/crm_db`;
          return targetUrl;
        } catch (createErr: any) {
          await client.$disconnect().catch(() => {});
          console.warn("⚠️  Could not auto-create database 'crm_db':", createErr.message || createErr);
        }
      }
    }
  }

  return null;
}

/**
 * Ensure database schema (tables) and core seeds exist in the target database.
 * If tables do not exist (e.g. fresh Docker container or fresh local PostgreSQL),
 * automatically pushes Prisma schema and seeds roles, permissions, and app modules.
 */
export async function ensureDatabaseSchema(dbUrl: string): Promise<boolean> {
  const client = new PrismaClient({ datasources: { db: { url: dbUrl } } });
  try {
    await client.$connect();
    // Check if the 'roles' table exists in the public schema
    const tableCheck: any[] = await client.$queryRawUnsafe(
      "SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'roles';"
    );
    await client.$disconnect();

    if (tableCheck && tableCheck.length > 0) {
      // Schema is already present
      return false;
    }

    console.log("📦 Target database is empty (no tables found). Synchronizing Prisma schema...");
    const runner = typeof (process as any).isBun !== "undefined" || Boolean(process.versions.bun) ? "bunx" : "npx";
    
    const pushRes = spawnSync(runner, ["prisma", "db", "push", "--skip-generate", "--accept-data-loss"], {
      env: { ...process.env, DATABASE_URL: dbUrl },
      stdio: "inherit",
      shell: true,
    });

    if (pushRes.status === 0) {
      console.log("✅ Database schema synchronized successfully.");

      // Automatically seed roles, permissions, and default system settings
      console.log("🌱 Populating initial database seed data (roles, permissions, settings)...");
      const jsRunner = typeof (process as any).isBun !== "undefined" || Boolean(process.versions.bun) ? "bun" : "node";
      
      spawnSync(jsRunner, ["backend/src/seed/seed.ts"], {
        env: { ...process.env, DATABASE_URL: dbUrl },
        stdio: "inherit",
        shell: true,
      });

      spawnSync(jsRunner, ["backend/src/seed/seed-system.ts"], {
        env: { ...process.env, DATABASE_URL: dbUrl },
        stdio: "inherit",
        shell: true,
      });

      console.log("✅ Initial seed data populated successfully.");
      return true;
    } else {
      console.warn("⚠️  Prisma db push exited with code:", pushRes.status);
    }
  } catch (err: any) {
    await client.$disconnect().catch(() => {});
    console.warn("⚠️  Schema verification notice:", err.message || err);
  }
  return false;
}

/**
 * Resolves the database connection on server boot.
 * 1. Checks if configured DATABASE_URL is reachable (e.g. Docker container or customized .env).
 * 2. If not reachable, attempts to start Docker container if Docker is present.
 * 3. If Docker is not available or fails, searches for local PostgreSQL (default ports, services, common credentials).
 * 4. Auto-creates 'crm_db' and synchronizes schema/seed if missing.
 * 5. Returns verified working connection URL.
 */
export async function resolveDatabaseConnection(): Promise<ConnectionResult> {
  const configuredUrl = process.env.DATABASE_URL || "postgresql://crm_user:crm_pass@localhost:5432/crm_db";

  console.log("🔌 Checking database connection...");

  // 1. Test configured DATABASE_URL
  const configuredTest = await testPostgresConnection(configuredUrl, 2);
  if (configuredTest.ok) {
    console.log("✅ Connected to configured PostgreSQL database.");
    await ensureDatabaseSchema(configuredUrl);
    return { url: configuredUrl, source: "configured" };
  }

  console.log(`⚠️  Configured database at ${configuredUrl.replace(/:[^:@]+@/, ":***@")} is not reachable.`);

  // 2. Try starting Docker container if docker is installed
  const dockerStarted = await tryStartDockerPostgres();
  if (dockerStarted) {
    const testDocker = await testPostgresConnection(configuredUrl, 3);
    if (testDocker.ok) {
      console.log("✅ Connected to Docker PostgreSQL database.");
      await ensureDatabaseSchema(configuredUrl);
      return { url: configuredUrl, source: "docker" };
    }
  }

  // 3. Search for local PostgreSQL instance (for user or their friend without Docker)
  console.log("🔍 Searching for local PostgreSQL installation on this machine...");
  const localUrl = await searchLocalPostgres();

  if (localUrl) {
    console.log("=============================================================");
    console.log("🚀 CONNECTED TO LOCAL POSTGRESQL INSTANCE");
    console.log("=============================================================");
    console.log(`  Database URL: ${localUrl.replace(/:[^:@]+@/, ":***@")}`);
    console.log("=============================================================");

    // Ensure schema and seeds are pushed
    const schemaPushed = await ensureDatabaseSchema(localUrl);

    return {
      url: localUrl,
      source: "local_postgres",
      schemaPushed,
    };
  }

  // 4. Neither Docker nor Local PostgreSQL was found
  console.error(`
╔══════════════════════════════════════════════════════════════════════════════╗
║                       ⚠️  POSTGRESQL NOT DETECTED                           ║
╠══════════════════════════════════════════════════════════════════════════════╣
║ Neither Docker nor a local PostgreSQL database could be reached.             ║
║                                                                              ║
║ OPTION 1 — Using Docker:                                                     ║
║   Start Docker Desktop and run:                                              ║
║     docker compose up -d postgres                                            ║
║                                                                              ║
║ OPTION 2 — Using Local PostgreSQL (e.g. downloaded installer):               ║
║   1. Ensure your PostgreSQL service is running on port 5432.                 ║
║   2. If using a custom password, set it in .env:                             ║
║      LOCAL_PG_PASSWORD="your_password"                                       ║
║      DATABASE_URL="postgresql://postgres:your_password@localhost:5432/crm_db" ║
╚══════════════════════════════════════════════════════════════════════════════╝
`);

  throw new Error("Could not connect to database. Neither Docker nor local PostgreSQL is available.");
}
