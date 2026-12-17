import { PrismaClient } from '@prisma/client';
import { config } from '../config/index.js';

const globalForPrisma = global as unknown as {
  prismaBase?: PrismaClient;
  prismaExtended?: ExtendedPrismaClient;
};

// Safely append connection pooling configuration to database connection string without altering authentication credentials
export function getSecureDbUrl(originalUrl: string | undefined): string | undefined {
  if (!originalUrl) return originalUrl;
  const connLimit = process.env.DB_CONNECTION_LIMIT || '10';
  const poolTimeout = process.env.DB_POOL_TIMEOUT || '15';
  const connectTimeout = process.env.DB_CONNECT_TIMEOUT || '15';
  let finalUrl = originalUrl;
  if (!finalUrl.includes('connection_limit=')) {
    finalUrl += finalUrl.includes('?') ? `&connection_limit=${connLimit}` : `?connection_limit=${connLimit}`;
  }
  if (!finalUrl.includes('pool_timeout=')) {
    finalUrl += finalUrl.includes('?') ? `&pool_timeout=${poolTimeout}` : `?pool_timeout=${poolTimeout}`;
  }
  if (!finalUrl.includes('connect_timeout=')) {
    finalUrl += finalUrl.includes('?') ? `&connect_timeout=${connectTimeout}` : `?connect_timeout=${connectTimeout}`;
  }
  return finalUrl;
}

const SAFE_READ_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);

function buildExtendedClient(base: PrismaClient) {
  return base.$extends({
    query: {
      $allOperations({ model, operation, args, query }) {
        const execute = async (attempt = 1): Promise<unknown> => {
          try {
            return await query(args);
          } catch (error: unknown) {
            const errObj = error as { message?: string; code?: string };
            const errorMsg = errObj?.message || '';
            const errorStr = String(error);

            const isTransientPoolError =
              errorMsg.includes('E57P01') ||
              errorMsg.includes('terminating connection') ||
              errorMsg.includes('administrator command') ||
              errorStr.includes('E57P01') ||
              errObj?.code === 'P2024' ||
              errObj?.code === 'P1017' ||
              errObj?.code === 'P1001' ||
              errObj?.code === 'P1008';

            if (SAFE_READ_OPERATIONS.has(operation) && attempt <= 3 && isTransientPoolError) {
              if (
                errorMsg.includes('E57P01') ||
                errorStr.includes('E57P01') ||
                errorMsg.includes('administrator command') ||
                errObj?.code === 'P1017'
              ) {
                await base.$disconnect().catch(() => {});
              }

              const backoff = Math.min(attempt * 500, 2000);
              console.warn(`[PRISMA] Read ${operation} on ${model} transient error (Attempt ${attempt}/3). Retrying in ${backoff}ms...`);
              await new Promise((resolve) => setTimeout(resolve, backoff));
              return execute(attempt + 1);
            }
            throw error;
          }
        };
        return execute();
      },
    },
  });
}

export type ExtendedPrismaClient = ReturnType<typeof buildExtendedClient>;
export type ExtendedTransactionClient = Parameters<Parameters<ExtendedPrismaClient['$transaction']>[0]>[0];

interface PrismaBundle {
  base: PrismaClient;
  extended: ExtendedPrismaClient;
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

  base.$on('error' as never, (e: { message?: string }) => {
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

  base.$on('warn' as never, (e: { message?: string }) => {
    console.warn(`prisma:warn`, e.message || e);
  });

  base.$on('info' as never, (e: { message?: string }) => {
    if (!e.message?.includes('Engine')) {
      console.info(`prisma:info`, e.message || e);
    }
  });

  base.$on('query' as never, (e: { query?: string; duration?: number }) => {
    if (process.env.DEBUG_PRISMA === 'true') {
      console.log(`prisma:query ${e.query} - ${e.duration}ms`);
    }
  });

  const extended = buildExtendedClient(base);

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
 * Used when switching between Docker and local PostgreSQL in development.
 */
export async function reconfigurePrisma(newUrl: string): Promise<ExtendedPrismaClient> {
  try {
    await currentBundle.base.$disconnect().catch(() => {});
  } catch {}

  process.env.DATABASE_URL = newUrl;
  currentBundle = buildPrismaBundle(newUrl);

  if (config.env !== 'production') {
    globalForPrisma.prismaBase = currentBundle.base;
    globalForPrisma.prismaExtended = currentBundle.extended;
  }

  return prisma;
}

const MAX_SERIALIZABLE_RETRIES = 5;

/**
 * Strongly typed Proxy forwarding operations to the active Prisma client instance,
 * with automatic PostgreSQL serialization conflict (P2034) retry for interactive transactions.
 */
export const prisma = new Proxy({} as ExtendedPrismaClient, {
  get(_target, prop) {
    const target = currentBundle.extended as Record<PropertyKey, unknown>;
    const value = target[prop];
    if (prop === '$transaction' && typeof value === 'function') {
      return async (...callArgs: unknown[]) => {
        const fnOrArray = callArgs[0];
        if (typeof fnOrArray !== 'function') {
          return (value as (...args: unknown[]) => Promise<unknown>).apply(target, callArgs);
        }
        for (let attempt = 1; attempt <= MAX_SERIALIZABLE_RETRIES; attempt++) {
          try {
            return await (value as (...args: unknown[]) => Promise<unknown>).apply(target, callArgs);
          } catch (error: unknown) {
            const code = (error as { code?: string })?.code;
            if (code === 'P2034' && attempt < MAX_SERIALIZABLE_RETRIES) {
              const delayMs = 15 * attempt + Math.floor(Math.random() * 25);
              await new Promise((resolve) => setTimeout(resolve, delayMs));
              continue;
            }
            throw error;
          }
        }
        throw new Error('Transaction failed after maximum serialization retries');
      };
    }
    if (typeof value === 'function') {
      return value.bind(target);
    }
    return value;
  },
});

export default prisma;
