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

  // Candidate users from environment variables and configured DATABASE_URL
  const candidateUsers: string[] = [];
  if (process.env.POSTGRES_USER) candidateUsers.push(process.env.POSTGRES_USER.trim());
  if (process.env.PGUSER) candidateUsers.push(process.env.PGUSER.trim());
  if (process.env.DB_USER) candidateUsers.push(process.env.DB_USER.trim());
  if (process.env.DATABASE_URL) {
    try {
      const parsed = new URL(process.env.DATABASE_URL);
      if (parsed.username) candidateUsers.push(decodeURIComponent(parsed.username));
    } catch {}
  }
  candidateUsers.push("postgres");
  const uniqueUsers = Array.from(new Set(candidateUsers.filter(Boolean)));

  // Candidate passwords from environment variables (no hardcoded passwords)
  const candidatePasswords: string[] = [];
  if (process.env.POSTGRES_PASSWORD !== undefined) candidatePasswords.push(process.env.POSTGRES_PASSWORD);
  if (process.env.PGPASSWORD !== undefined) candidatePasswords.push(process.env.PGPASSWORD);
  if (process.env.LOCAL_PG_PASSWORD !== undefined) candidatePasswords.push(process.env.LOCAL_PG_PASSWORD);
  if (process.env.DB_PASSWORD !== undefined) candidatePasswords.push(process.env.DB_PASSWORD);
  if (process.env.DATABASE_URL) {
    try {
      const parsed = new URL(process.env.DATABASE_URL);
      if (parsed.password) candidatePasswords.push(decodeURIComponent(parsed.password));
    } catch {}
  }
  // Also test blank password (trust auth / passwordless local install)
  if (!candidatePasswords.includes("")) {
    candidatePasswords.push("");
  }
  const uniquePasswords = Array.from(new Set(candidatePasswords));

  // 1. First, check if any credential connects directly to crm_db
  for (const user of uniqueUsers) {
    for (const pass of uniquePasswords) {
      const auth = pass ? `${encodeURIComponent(user)}:${encodeURIComponent(pass)}` : encodeURIComponent(user);
      const testUrl = `postgresql://${auth}@localhost:${openPort}/crm_db?schema=public`;
      const test = await testPostgresConnection(testUrl, 2);
      if (test.ok) {
        console.log(`✅ Discovered existing 'crm_db' on local PostgreSQL (user: ${user}, port: ${openPort}).`);
        return testUrl;
      }
    }
  }

  // 2. If crm_db does not exist yet, connect to standard default database 'postgres' to auto-create crm_db
  for (const user of uniqueUsers) {
    for (const pass of uniquePasswords) {
      const auth = pass ? `${encodeURIComponent(user)}:${encodeURIComponent(pass)}` : encodeURIComponent(user);
      const defaultDbUrl = `postgresql://${auth}@localhost:${openPort}/postgres?schema=public`;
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

          const targetUrl = `postgresql://${auth}@localhost:${openPort}/crm_db?schema=public`;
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
  // Production NEVER executes schema push or shell migration commands automatically on boot.
  // Run `bunx prisma migrate deploy` explicitly during release deployment.
  if (process.env.NODE_ENV === 'production') {
    return false;
  }

  const client = new PrismaClient({ datasources: { db: { url: dbUrl } } });
  try {
    await client.$connect();
    const tableCheck: any[] = await client.$queryRawUnsafe(
      "SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'roles';"
    );
    await client.$disconnect();

    if (tableCheck && tableCheck.length > 0) {
      return false;
    }

    if (process.env.AUTO_BOOTSTRAP_DB !== 'true') {
      console.warn("⚠️  Target database appears empty. Run `bun run prisma:deploy` (and `bun run seed`) before starting.");
      return false;
    }

    console.log("📦 Target database is empty. Applying Prisma migrations (prisma migrate deploy)...");
    const runner = typeof (process as any).isBun !== "undefined" || Boolean(process.versions.bun) ? "bunx" : "npx";
    const migrateRes = spawnSync(runner, ["prisma", "migrate", "deploy"], {
      env: { ...process.env, DATABASE_URL: dbUrl },
      stdio: "inherit",
      shell: false,
    });

    if (migrateRes.status === 0) {
      console.log("✅ Prisma migrations deployed successfully.");
      return true;
    } else {
      console.warn("⚠️  Prisma migrate deploy exited with code:", migrateRes.status);
    }
  } catch (err: any) {
    await client.$disconnect().catch(() => {});
    console.warn("⚠️  Schema verification notice:", err.message || err);
  }
  return false;
}

export async function resolveDatabaseConnection(): Promise<ConnectionResult> {
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const prodUrl = process.env.DATABASE_URL?.trim();
    if (!prodUrl) {
      throw new Error("CRITICAL: DATABASE_URL must be configured in production.");
    }
    const test = await testPostgresConnection(prodUrl, 2);
    if (!test.ok) {
      throw new Error(`CRITICAL: Failed to connect to production PostgreSQL database (${test.error || 'unreachable'}).`);
    }
    console.log("✅ Connected to production PostgreSQL database.");
    return { url: prodUrl, source: "configured" };
  }

  const pgUser = process.env.POSTGRES_USER || process.env.PGUSER || "postgres";
  const pgPass = process.env.POSTGRES_PASSWORD ?? process.env.PGPASSWORD ?? process.env.LOCAL_PG_PASSWORD ?? "";
  const pgHost = process.env.POSTGRES_HOST || "127.0.0.1";
  const pgPort = process.env.POSTGRES_PORT || "5432";
  const pgDb = process.env.POSTGRES_DB || "crm_db";

  let configuredUrl = process.env.DATABASE_URL;
  if (!configuredUrl) {
    const auth = pgPass ? `${encodeURIComponent(pgUser)}:${encodeURIComponent(pgPass)}` : encodeURIComponent(pgUser);
    configuredUrl = `postgresql://${auth}@${pgHost}:${pgPort}/${pgDb}?schema=public`;
  } else if (pgPass) {
    try {
      const parsed = new URL(configuredUrl);
      if (!parsed.password) {
        parsed.password = pgPass;
        configuredUrl = parsed.toString();
      }
    } catch {}
  }

  console.log("🔌 Checking database connection...");

  // 1. Test configured DATABASE_URL
  const configuredTest = await testPostgresConnection(configuredUrl, 2);
  if (configuredTest.ok) {
    console.log("✅ Connected to configured PostgreSQL database.");
    await ensureDatabaseSchema(configuredUrl);
    return { url: configuredUrl, source: "configured" };
  }

  console.log(`⚠️  Configured database at ${configuredUrl.replace(/:[^:@]+@/, ":***@")} is not reachable.`);

  // 2. Try starting Docker container in local development if docker is installed
  const dockerStarted = await tryStartDockerPostgres();
  if (dockerStarted) {
    const testDocker = await testPostgresConnection(configuredUrl, 3);
    if (testDocker.ok) {
      console.log("✅ Connected to Docker PostgreSQL database.");
      await ensureDatabaseSchema(configuredUrl);
      return { url: configuredUrl, source: "docker" };
    }
  }

  // 3. Search for local PostgreSQL instance in development only
  console.log("🔍 Searching for local PostgreSQL installation on this machine...");
  const localUrl = await searchLocalPostgres();

  if (localUrl) {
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
║      POSTGRES_PASSWORD="your_password"                                       ║
║      DATABASE_URL="postgresql://postgres:your_password@localhost:5432/crm_db" ║
╚══════════════════════════════════════════════════════════════════════════════╝
`);

  throw new Error("Could not connect to database. Neither Docker nor local PostgreSQL is available.");
}
