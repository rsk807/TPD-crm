import { Response } from 'express';
import { Prisma } from '@prisma/client';

export enum HttpStatus {
  OK = 200,
  CREATED = 201,
  BAD_REQUEST = 400,
  UNAUTHORIZED = 401,
  FORBIDDEN = 403,
  NOT_FOUND = 404,
  CONFLICT = 409,
  INTERNAL_SERVER_ERROR = 500,
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: unknown;
}

export function getErrorMessage(error: unknown, fallback = 'Internal server error'): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === 'object' && 'message' in error && typeof (error as { message?: unknown }).message === 'string') {
    return (error as { message: string }).message;
  }
  return fallback;
}

/**
 * Recursively converts Prisma.Decimal instances to standard JavaScript numbers
 * at the HTTP JSON boundary while preserving Dates and plain objects cleanly.
 */
export function serializeJsonSafe<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Prisma.Decimal.isDecimal(value)) {
    return Number(value.toString()) as unknown as T;
  }
  if (value instanceof Date || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(item => serializeJsonSafe(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = serializeJsonSafe(v);
  }
  return out as T;
}

export const sendResponse = <T = unknown>(
  res: Response,
  status: HttpStatus,
  message: string,
  data?: T,
  error?: unknown
) => {
  const success = status >= 200 && status < 300;
  const response: ApiResponse = {
    success,
    message,
    data: serializeJsonSafe(data),
    error,
  };

  return res.status(status).json(response);
};
