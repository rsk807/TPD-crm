import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import { AuthRequest } from '../../middleware/auth.middleware.js';
import { AuthService } from './auth.service.js';

export class AuthController extends BaseController {
  private authService = new AuthService();

  login = this.handleRequest(async (req: Request) => {
    const { email, password } = req.body;
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    return await this.authService.login(email, password, ipAddress);
  });

  logout = this.handleRequest(async (req: AuthRequest) => {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    return await this.authService.logout(req.user!.id, ipAddress);
  });

  getMe = this.handleRequest(async (req: AuthRequest) => {
    return await this.authService.getProfile(req.user!.id);
  });

  updateProfile = this.handleRequest(async (req: AuthRequest) => {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    return await this.authService.updateProfile(req.user!.id, req.body, ipAddress);
  });

  changePassword = this.handleRequest(async (req: AuthRequest) => {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    return await this.authService.changePassword(req.user!.id, req.body, ipAddress);
  });

  uploadAvatar = this.handleRequest(async (req: AuthRequest) => {
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string);
    return await this.authService.uploadAvatar(req.user!.id, req.body, ipAddress);
  });

  getInvitationDetails = this.handleRequest(async (req: Request) => {
    return await this.authService.getInvitationDetails(this.getParam(req, 'token'));
  });

  acceptInvitation = this.handleRequest(async (req: Request) => {
    const ipAddress = req.ip || req.headers['x-forwarded-for'] as string;
    return await this.authService.acceptInvitation(req.body, ipAddress);
  });
}
