import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { sendResponse, HttpStatus } from '../utils/response.js';
import { isSuperRole } from '../permissions/index.js';
import prisma from '../prisma/index.js';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    roles: string[];
    permissions?: string[];
    isSuperAdmin?: boolean;
  };
}

export const authMiddleware = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendResponse(res, HttpStatus.UNAUTHORIZED, 'No token provided');
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, config.jwt.secret) as jwt.JwtPayload & {
      id?: string;
      email?: string;
      roles?: string[];
    };
    if (!decoded?.id) {
      return sendResponse(res, HttpStatus.UNAUTHORIZED, 'Invalid token payload');
    }
    req.user = {
      id: decoded.id,
      email: decoded.email || '',
      roles: Array.isArray(decoded.roles) ? decoded.roles : [],
    };
    const activeUser = await loadAuthorization(req);
    if (!activeUser) return sendResponse(res, HttpStatus.UNAUTHORIZED, 'Account is inactive or no longer exists');
    next();
  } catch {
    return sendResponse(res, HttpStatus.UNAUTHORIZED, 'Invalid or expired token');
  }
};

/**
 * Loads the caller's live roles/permissions from the DB and caches them on the request.
 * Read live rather than from the JWT so that revoking a role or deactivating an account
 * takes effect immediately instead of when the token expires.
 */
async function loadAuthorization(req: AuthRequest) {
  if (req.user?.permissions) return req.user;

  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    include: { roles: { include: { permissions: { include: { permission: true } } } } },
  });

  if (!user || user.isActive === false || user.loginAccess === false || user.deletedAt) {
    return null;
  }

  req.user = {
    id: user.id,
    email: user.email,
    roles: user.roles.map(r => r.name),
    permissions: Array.from(new Set(user.roles.flatMap(r => r.permissions.map(rp => rp.permission.name)))) as string[],
    isSuperAdmin: isSuperRole(user.roles),
  };
  return req.user;
}

const guard = (required: string[], mode: 'every' | 'some') =>
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return sendResponse(res, HttpStatus.UNAUTHORIZED, 'Unauthorized');
    }

    try {
      const auth = await loadAuthorization(req);
      if (!auth) {
        return sendResponse(res, HttpStatus.UNAUTHORIZED, 'Account is inactive or no longer exists');
      }
      if (auth.isSuperAdmin) return next();

      const granted = auth.permissions ?? [];
      const ok = mode === 'every'
        ? required.every(p => granted.includes(p))
        : required.some(p => granted.includes(p));

      if (!ok) {
        res.locals.accessDenied = required.join(',');
        return sendResponse(res, HttpStatus.FORBIDDEN, `Insufficient permissions (requires ${required.join(mode === 'every' ? ' and ' : ' or ')})`);
      }

      next();
    } catch (error) {
      next(error);
    }
  };

/** Caller must hold ALL of these permissions. */
export const checkPermissions = (requiredPermissions: string[]) => guard(requiredPermissions, 'every');

/** Caller must hold AT LEAST ONE of these permissions. */
export const checkAnyPermission = (allowedPermissions: string[]) => guard(allowedPermissions, 'some');

/** Super Admin / Admin only — used for cross-user monitoring endpoints. */
export const requireSuperAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return sendResponse(res, HttpStatus.UNAUTHORIZED, 'Unauthorized');
  }
  try {
    const auth = await loadAuthorization(req);
    if (!auth) {
      return sendResponse(res, HttpStatus.UNAUTHORIZED, 'Account is inactive or no longer exists');
    }
    if (!auth.isSuperAdmin) {
      res.locals.accessDenied = 'super admin';
      return sendResponse(res, HttpStatus.FORBIDDEN, 'Super Admin access required');
    }
    next();
  } catch (error) {
    next(error);
  }
};
