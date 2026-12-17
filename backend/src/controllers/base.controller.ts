import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware.js';
import { sendResponse, HttpStatus } from '../utils/response.js';

export class BaseController {
  protected getParam(req: AuthRequest, key = 'id'): string {
    const raw = req.params?.[key];
    return Array.isArray(raw) ? raw[0] || '' : raw || '';
  }

  // Generic handler to remove boilerplate
  protected handleRequest(
    handler: (req: AuthRequest, res: Response) => Promise<unknown>
  ) {
    return async (req: AuthRequest, res: Response, next: NextFunction) => {
      try {
        const result = await handler(req, res);
        if (result && typeof result === 'object' && 'message' in result && (result as { message?: unknown }).message) {
          const payload = result as { status?: HttpStatus; message: string; data?: unknown };
          return sendResponse(res, payload.status || HttpStatus.OK, payload.message, payload.data);
        }
        return sendResponse(res, HttpStatus.OK, 'Success', result);
      } catch (error) {
        next(error);
      }
    };
  }
}
