import { PrismaClient } from '@prisma/client';
import { config } from '../config/index.js';

const globalForPrisma = global as unknown as { 
  prismaBase: any;
  prismaExtended: any;
};

// Safely append connection pooling configuration to database connection string without altering authentication credentials
export function getSecureDbUrl(originalUrl: string | undefined): string | undefined {
  if (!originalUrl) return originalUrl;
  let finalUrl = originalUrl;
  if (!finalUrl.includes('connection_limit=')) {
    finalUrl += finalUrl.includes('?') ? '&connection_limit=5' : '?connection_limit=5';
  }
  if (!finalUrl.includes('pool_timeout=')) {
    finalUrl += finalUrl.includes('?') ? '&pool_timeout=15' : '?pool_timeout=15';
  }
  if (!finalUrl.includes('connect_timeout=')) {
    finalUrl += finalUrl.includes('?') ? '&connect_timeout=15' : '?connect_timeout=15';
  }
  return finalUrl;
}

interface PrismaBundle {
  base: PrismaClient;
  extended: any;
}

function buildPrismaBundle(dbUrl?: string): PrismaBundle {
  const url = getSecureDbUrl(dbUrl || config.db.url || process.env.DATABASE_URL);

  const base = new PrismaClient({
    datasources: url ? { db: { url } } : undefined,
    log: [
      { emit: 'event', level: 'query' },
      { emit: 'event', level: 'info' },
      { emit: 'event', level: 'warn' },
      { emit: 'event', level: 'error' },
    ],
  });

  base.$on('error' as never, (e: any) => {
    const errorMsg = e.message || String(e);
    const isIgnorable = 
      errorMsg.includes('E57P01') || 
      errorMsg.includes('terminating connection') || 
      errorMsg.includes('administrator command');
    if (isIgnorable) {
      console.warn(`[PRISMA EVENT] Ignored idle serverless/Neon PostgreSQL connection closure (E57P01).`);
    } else {
      console.error(`prisma:error`, errorMsg);
    }
  });

  base.$on('warn' as never, (e: any) => {
    console.warn(`prisma:warn`, e.message || e);
  });

  base.$on('info' as never, (e: any) => {
    if (!e.message?.includes('Engine')) {
      console.info(`prisma:info`, e.message || e);
    }
  });

  base.$on('query' as never, (e: any) => {
    if (process.env.DEBUG_PRISMA === 'true') {
      console.log(`prisma:query ${e.query} - ${e.duration}ms`);
    }
  });

  const extended = base.$extends({
    query: {
      $allOperations({ model, operation, args, query }) {
        const execute = async (attempt = 1): Promise<any> => {
          try {
            return await query(args);
          } catch (error: any) {
            const errorMsg = error.message || "";
            const errorStr = String(error);
            
            const isConnectionError = 
              errorMsg.includes('E57P01') || 
              errorMsg.includes('terminating connection') || 
              errorMsg.includes('closed unexpectedly') ||
              errorMsg.includes('connection') ||
              errorMsg.includes('Socket') ||
              errorMsg.includes('socket') ||
              errorMsg.includes('broken pipe') ||
              errorMsg.includes('administrator command') ||
              errorStr.includes('E57P01') ||
              errorStr.includes('terminating connection') ||
              errorStr.includes('administrator command') ||
              error.code === 'P2024' || 
              error.code === 'P1017' ||
              error.code === 'P1001' || 
              error.code === 'P1008' ||
              error.code === 'P1003';

            if (attempt <= 5 && isConnectionError) {
              if (
                errorMsg.includes('E57P01') || 
                errorStr.includes('E57P01') || 
                errorMsg.includes('administrator command') ||
                error.code === 'P1017'
              ) {
                await base.$disconnect().catch(() => {});
              }

              const backoff = Math.min(attempt * 1000 * Math.pow(1.5, attempt - 1), 10000);
              console.warn(`[PRISMA] ${operation} on ${model} failed with connection error (Attempt ${attempt}/5). Retrying in ${Math.round(backoff)}ms...`);
              
              await new Promise(resolve => setTimeout(resolve, backoff));
              return execute(attempt + 1);
            }
            throw error;
          }
        };
        return execute();
      },
    },
  });

  return { base, extended };
}

let currentBundle: PrismaBundle = globalForPrisma.prismaBase && globalForPrisma.prismaExtended
  ? { base: globalForPrisma.prismaBase, extended: globalForPrisma.prismaExtended }
  : buildPrismaBundle();

if (config.env !== 'production') {
  globalForPrisma.prismaBase = currentBundle.base;
  globalForPrisma.prismaExtended = currentBundle.extended;
}

/**
 * Dynamically reconfigures the global Prisma instance to connect to a new database URL.
 * Used when switching between Docker and local PostgreSQL.
 */
export async function reconfigurePrisma(newUrl: string): Promise<any> {
  try {
    await currentBundle.base.$disconnect().catch(() => {});
  } catch {}

  process.env.DATABASE_URL = newUrl;
  currentBundle = buildPrismaBundle(newUrl);

  if (config.env !== 'production') {
    globalForPrisma.prismaBase = currentBundle.base;
    globalForPrisma.prismaExtended = currentBundle.extended;
  }

  return currentBundle.extended;
}

/**
 * Proxy that always forwards operations to the active Prisma client instance.
 */
export const prisma: any = new Proxy({}, {
  get(_target, prop) {
    const target = currentBundle.extended;
    const value = target[prop];
    if (typeof value === 'function') {
      return value.bind(target);
    }
    return value;
  }
});

export default prisma;
