import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import crypto from 'crypto';
import { emailService } from '../../services/email.service.js';

export class UserInvitationsController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    return await prisma.userInvitation.findMany({
      orderBy: { createdAt: 'desc' }
    });
  });

  create = this.handleRequest(async (req: Request) => {
    const { email, name, departmentId, roleId } = req.body;
    
    // Check if invitation already exists
    const existing = await prisma.userInvitation.findUnique({
      where: { email }
    });

    if (existing && existing.status === 'Pending') {
      throw new Error('Invitation already sent to this email');
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiry

    const invitation = await prisma.userInvitation.upsert({
      where: { email },
      create: {
        email,
        name,
        departmentId,
        roleId,
        token,
        expiresAt,
        status: 'Pending'
      },
      update: {
        name,
        departmentId,
        roleId,
        token,
        expiresAt,
        status: 'Pending'
      }
    });
    const actorId = (req as any).user?.id;
    const appUrl = process.env.APP_URL || 'http://localhost:3001';
    await emailService.sendUserInvitation(email, name, `${appUrl}/accept-invitation?token=${token}`, { actorId, recordId: invitation.id });
    return invitation;
  });

  delete = this.handleRequest(async (req: Request) => {
    return await prisma.userInvitation.delete({
      where: { id: req.params.id }
    });
  });
}
