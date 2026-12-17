import { Request, Response, NextFunction } from 'express';
import { sendResponse, HttpStatus } from '../utils/response.js';
import { logger } from '../utils/logger.js';

interface AppErrorLike {
  name?: string;
  message?: string;
  stack?: string;
  status?: number;
  code?: string;
  meta?: {
    target?: string[];
  };
}

export const errorMiddleware = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  const e: AppErrorLike = err instanceof Error
    ? err
    : (err && typeof err === 'object' ? (err as AppErrorLike) : { message: String(err) });

  logger.error(`${e.name || 'Error'}: ${e.message || 'Unknown error'}`, process.env.NODE_ENV === 'production' ? '' : (e.stack || ''));

  const isProd = process.env.NODE_ENV === 'production';
  const rawStatus = typeof e.status === 'number' ? e.status : HttpStatus.INTERNAL_SERVER_ERROR;
  let status = rawStatus >= 400 && rawStatus < 600 ? rawStatus : HttpStatus.INTERNAL_SERVER_ERROR;
  let message = status >= 500 && isProd ? 'An unexpected internal error occurred.' : (e.message || 'Something went wrong');

  // Handle Prisma errors
  if (e.name === 'PrismaClientValidationError') {
    status = HttpStatus.BAD_REQUEST;
    message = 'Data validation failed. Please check your input fields.';
  } else if (e.code === 'P2002') {
    status = HttpStatus.BAD_REQUEST;
    const targets = Array.isArray(e.meta?.target) ? e.meta.target : [];
    message = `Unique constraint failed on field(s): ${targets.join(', ')}`;
    
    // Friendly override for common fields
    if (targets.includes('number')) {
      message = 'The document number already exists. Please refresh or use a different number.';
    } else if (targets.includes('email')) {
      message = 'A user with this email already exists.';
    } else if (targets.includes('employeeCode')) {
      message = 'A user with this employee code already exists.';
    } else if (targets.includes('name')) {
      message = 'A record with this name already exists.';
    }
  } else if (e.code === 'P2003') {
    status = HttpStatus.BAD_REQUEST;
    message = 'Referenced record does not exist or violates a relational constraint.';
  } else if (e.code === 'P2025') {
    status = HttpStatus.NOT_FOUND;
    message = 'Requested record was not found.';
  } else if (e.code === 'P2034') {
    status = HttpStatus.CONFLICT;
    message = 'Transaction conflict detected due to concurrent modification. Please retry.';
  }

  return sendResponse(res, status, message, null, {
    code: status >= 500 && isProd ? undefined : e.code,
    details: process.env.NODE_ENV === 'development' ? e.stack : undefined,
  });
};
