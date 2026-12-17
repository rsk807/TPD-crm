import { Request, Response, NextFunction } from 'express';
import { sendResponse, HttpStatus } from '../utils/response.js';
import { logger } from '../utils/logger.js';

export const errorMiddleware = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  logger.error(`${err.name}: ${err.message}`, err.stack);

  const isProd = process.env.NODE_ENV === 'production';
  const rawStatus = typeof err?.status === 'number' ? err.status : HttpStatus.INTERNAL_SERVER_ERROR;
  let status = rawStatus >= 400 && rawStatus < 600 ? rawStatus : HttpStatus.INTERNAL_SERVER_ERROR;
  let message = status >= 500 && isProd ? 'An unexpected internal error occurred.' : (err.message || 'Something went wrong');

  // Handle Prisma errors
  if (err.name === 'PrismaClientValidationError') {
    status = HttpStatus.BAD_REQUEST;
    message = 'Data validation failed. Please check your input fields.';
  } else if (err.code === 'P2002') {
    status = HttpStatus.BAD_REQUEST;
    const targets = err.meta?.target || [];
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
  } else if (err.code === 'P2025') {
    status = HttpStatus.NOT_FOUND;
    message = 'Requested record was not found.';
  }

  return sendResponse(res, status, message, null, {
    code: status >= 500 && isProd ? undefined : err.code,
    details: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });
};
