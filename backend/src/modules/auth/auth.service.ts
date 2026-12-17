import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import prisma from '../../prisma/index.js';
import { config } from '../../config/index.js';
import { auditLog } from '../../utils/audit.js';
import { isSuperRole } from '../../permissions/index.js';

export class AuthService {
  async login(email: string, password: string, ipAddress?: string) {
    const normalizedEmail = (email || '').toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { roles: true },
    });

    if (!user) {
      await auditLog(
        null,
        'LOGIN_FAILED',
        'auth',
        {
          actor: 'ANONYMOUS',
          target: normalizedEmail,
          source: 'auth',
          result: 'FAILED',
          reason: 'UsernameNotFoundException',
          message: `Failed login attempt: Account not found for ${normalizedEmail}`,
        },
        ipAddress
      );
      throw { status: 401, message: 'Invalid credentials' };
    }

    const isAdminUser = (user.roles || []).some((r: { name: string }) => ['super admin', 'admin'].includes(r.name.toLowerCase()));

    if (user.isActive === false || user.deletedAt) {
      await auditLog(
        user.id,
        isAdminUser ? 'ADMIN_LOGIN_FAILED' : 'LOGIN_FAILED',
        'auth',
        {
          actor: user.id,
          target: normalizedEmail,
          source: 'auth',
          result: 'FAILED',
          reason: 'DisabledException',
          message: `Failed login attempt: Account disabled or deleted for ${normalizedEmail}`,
        },
        ipAddress
      );
      throw { status: 401, message: 'Account is deactivated or deleted' };
    }

    if (user.loginAccess === false || user.status === 'Inactive' || user.status === 'Locked') {
      await auditLog(
        user.id,
        isAdminUser ? 'ADMIN_LOGIN_FAILED' : 'LOGIN_FAILED',
        'auth',
        {
          actor: user.id,
          target: normalizedEmail,
          source: 'auth',
          result: 'FAILED',
          reason: 'AccountLockedException',
          message: `Failed login attempt: Login access revoked for ${normalizedEmail}`,
        },
        ipAddress
      );
      throw { status: 401, message: 'Login access has been revoked for this account' };
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      await auditLog(
        user.id,
        isAdminUser ? 'ADMIN_LOGIN_FAILED' : 'LOGIN_FAILED',
        'auth',
        {
          actor: user.id,
          target: normalizedEmail,
          source: 'auth',
          result: 'FAILED',
          reason: 'BadCredentialsException',
          message: 'Invalid password provided during login attempt',
        },
        ipAddress
      );
      throw { status: 401, message: 'Invalid credentials' };
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, roles: user.roles.map((r: { name: string }) => r.name) },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn as jwt.SignOptions['expiresIn'] }
    );

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    await auditLog(
      user.id,
      isAdminUser ? 'ADMIN_LOGIN_SUCCESS' : 'LOGIN_SUCCESS',
      'auth',
      {
        actor: user.id,
        target: email,
        source: 'auth',
        result: 'SUCCESS',
        message: `User ${email} authenticated successfully`,
      },
      ipAddress
    );

    return {
      message: 'Login successful',
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          roles: user.roles.map(r => r.name),
        },
      },
    };
  }

  async logout(userId: string, ipAddress?: string) {
    await auditLog(userId, 'LOGOUT', 'auth', 'User logged out', ipAddress);
    return { message: 'Logged out successfully' };
  }

  async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { 
        roles: {
          include: {
            permissions: {
              include: {
                permission: true
              }
            }
          }
        } 
      },
    });

    if (!user || user.isActive === false || user.deletedAt) return null;

    const permissions = [...new Set(
      user.roles.flatMap(role => role.permissions.map(p => p.permission.name))
    )];

    const superAdmin = isSuperRole(user.roles);
    const primaryRole = user.roles[0]?.name || 'common_user';

    const { password: _password, ...safeUser } = user;

    return {
      ...safeUser,
      roles: user.roles.map(r => r.name),
      role: primaryRole,
      isSuperAdmin: superAdmin,
      permissions,
    };
  }

  /**
   * Self-service profile update for authenticated users.
   * Modifies only personal attributes and strictly ignores role/permission modifications.
   */
  async updateProfile(userId: string, body: Record<string, unknown>, ipAddress?: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || user.isActive === false || user.deletedAt) {
      throw { status: 404, message: 'User not found or account is inactive' };
    }

    const dataToUpdate: Record<string, string | null> = {};

    if (body.firstName !== undefined) {
      dataToUpdate.firstName = typeof body.firstName === 'string' ? body.firstName.trim().slice(0, 50) : null;
    }
    if (body.lastName !== undefined) {
      dataToUpdate.lastName = typeof body.lastName === 'string' ? body.lastName.trim().slice(0, 50) : null;
    }
    if (body.mobile !== undefined) {
      dataToUpdate.mobile = typeof body.mobile === 'string' ? body.mobile.trim().slice(0, 30) : null;
    }
    if (body.designation !== undefined) {
      dataToUpdate.designation = typeof body.designation === 'string' ? body.designation.trim().slice(0, 100) : null;
    }
    if (body.timezone !== undefined) {
      dataToUpdate.timezone = typeof body.timezone === 'string' ? body.timezone.trim().slice(0, 50) : 'UTC';
    }
    if (body.avatar !== undefined) {
      if (body.avatar === null || body.avatar === '') {
        dataToUpdate.avatar = null;
      } else if (typeof body.avatar === 'string') {
        // Validate avatar data
        this.validateAvatarData(body.avatar);
        dataToUpdate.avatar = body.avatar;
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: dataToUpdate,
    });

    const displayName = `${updated.firstName || ''} ${updated.lastName || ''}`.trim() || updated.email;
    await auditLog(userId, 'PROFILE_UPDATED', 'user', `Updated user profile details for ${displayName}`, ipAddress);

    return await this.getProfile(userId);
  }

  /**
   * Self-service password change with current password verification.
   */
  async changePassword(userId: string, body: { currentPassword?: unknown; newPassword?: unknown }, ipAddress?: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { roles: true },
    });

    if (!user || user.isActive === false || user.deletedAt || user.loginAccess === false) {
      throw { status: 404, message: 'User not found or account is inactive' };
    }

    const { currentPassword, newPassword } = body || {};

    if (!currentPassword || typeof currentPassword !== 'string') {
      throw { status: 400, message: 'Current password is required.' };
    }

    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
      throw { status: 400, message: 'New password must be at least 8 characters long.' };
    }

    if (currentPassword === newPassword) {
      throw { status: 400, message: 'New password must be different from your current password.' };
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      await auditLog(userId, 'PASSWORD_CHANGE_FAILED', 'auth', 'Password change failed: Incorrect current password', ipAddress);
      throw { status: 400, message: 'Current password is incorrect.' };
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    await auditLog(userId, 'PASSWORD_CHANGED', 'auth', 'User successfully changed account password', ipAddress);

    return { message: 'Password updated successfully' };
  }

  /**
   * Validates and updates user avatar photo.
   */
  async uploadAvatar(userId: string, body: { avatar?: unknown; avatarData?: unknown }, ipAddress?: string) {
    const avatarData = body.avatar || body.avatarData;
    if (!avatarData || typeof avatarData !== 'string') {
      throw { status: 400, message: 'Avatar image data is required.' };
    }

    this.validateAvatarData(avatarData);

    await prisma.user.update({
      where: { id: userId },
      data: { avatar: avatarData },
    });

    await auditLog(userId, 'AVATAR_UPDATED', 'user', 'User updated profile picture', ipAddress);

    return {
      avatar: avatarData,
      message: 'Profile photo updated successfully',
    };
  }

  /**
   * Helper to validate avatar image MIME types and payload sizes.
   */
  private validateAvatarData(avatarData: string) {
    // 5MB limit in bytes (base64 is ~4/3 larger than raw binary)
    const MAX_SIZE_BYTES = 5 * 1024 * 1024 * 1.37;

    if (avatarData.length > MAX_SIZE_BYTES) {
      throw { status: 400, message: 'Avatar image exceeds the maximum allowed size of 5 MB.' };
    }

    const trimmed = avatarData.trim();

    // Check Data URL header — require base64-encoded safe raster MIME types only
    if (trimmed.toLowerCase().startsWith('data:')) {
      const mimeMatch = trimmed.match(/^data:image\/(jpeg|jpg|png|webp);base64,[a-zA-Z0-9+/=\s]+$/i);
      if (!mimeMatch) {
        if (trimmed.toLowerCase().includes('svg')) {
          throw { status: 400, message: 'SVG vector images are not allowed for profile avatars for security reasons.' };
        }
        if (trimmed.toLowerCase().includes('gif')) {
          throw { status: 400, message: 'Animated GIF images are not allowed. Please use JPG, PNG, or WebP.' };
        }
        throw { status: 400, message: 'Unsupported or malformed data URL. Allowed formats: base64 JPG, JPEG, PNG, WEBP.' };
      }
      return;
    }

    // Remote URL validation: only https:// (or http:// in dev) without SVG/GIF
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmed);
    } catch {
      throw { status: 400, message: 'Invalid avatar URL format.' };
    }

    const allowedProtocols = process.env.NODE_ENV === 'production' ? ['https:'] : ['https:', 'http:'];
    if (!allowedProtocols.includes(parsedUrl.protocol)) {
      throw { status: 400, message: 'Unsupported avatar URL protocol. Use HTTPS or upload an image.' };
    }

    const pathname = parsedUrl.pathname.toLowerCase();
    if (pathname.endsWith('.svg') || pathname.endsWith('.gif')) {
      throw { status: 400, message: 'SVG and GIF image formats are not permitted. Allowed formats: JPG, JPEG, PNG, WEBP.' };
    }
  }

  async getInvitationDetails(rawToken: string) {
    const token = (rawToken || '').trim();
    if (!token) throw { status: 400, message: 'Invitation token is required' };
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const invitation = await prisma.userInvitation.findUnique({
      where: { token: tokenHash },
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
        expiresAt: true,
        departmentId: true,
        roleId: true,
      },
    });

    if (!invitation || invitation.status !== 'Pending') {
      throw { status: 404, message: 'Invitation not found or already used' };
    }
    if (invitation.expiresAt <= new Date()) {
      throw { status: 410, message: 'This invitation has expired. Please request a new invitation.' };
    }

    return {
      email: invitation.email,
      name: invitation.name,
      expiresAt: invitation.expiresAt,
    };
  }

  async acceptInvitation(body: { token?: unknown; password?: unknown; firstName?: unknown; lastName?: unknown }, ipAddress?: string) {
    const rawToken = typeof body?.token === 'string' ? body.token.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const firstNameInput = typeof body?.firstName === 'string' ? body.firstName.trim().slice(0, 50) : '';
    const lastNameInput = typeof body?.lastName === 'string' ? body.lastName.trim().slice(0, 50) : '';

    if (!rawToken) throw { status: 400, message: 'Invitation token is required' };
    if (!password || password.length < 8) {
      throw { status: 400, message: 'Password must be at least 8 characters long' };
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const hashedPassword = await bcrypt.hash(password, 10);

    const createdUser = await prisma.$transaction(async (tx) => {
      const invitation = await tx.userInvitation.findUnique({
        where: { token: tokenHash },
      });

      if (!invitation || invitation.status !== 'Pending') {
        throw { status: 404, message: 'Invitation is invalid or has already been accepted' };
      }
      if (invitation.expiresAt <= new Date()) {
        throw { status: 410, message: 'Invitation has expired' };
      }

      const existing = await tx.user.findUnique({
        where: { email: invitation.email.toLowerCase() },
        select: { id: true, deletedAt: true },
      });
      if (existing && !existing.deletedAt) {
        throw { status: 400, message: 'An active account already exists for this email' };
      }

      const nameParts = invitation.name.trim().split(/\s+/);
      const firstName = firstNameInput || nameParts[0] || 'User';
      const lastName = lastNameInput || nameParts.slice(1).join(' ') || '';

      let roleConnect: { id: string }[] = [];
      if (invitation.roleId) {
        const role = await tx.role.findUnique({ where: { id: invitation.roleId }, select: { id: true } });
        if (role) roleConnect = [{ id: role.id }];
      }

      const user = await tx.user.create({
        data: {
          email: invitation.email.toLowerCase(),
          firstName,
          lastName,
          password: hashedPassword,
          departmentId: invitation.departmentId || null,
          isActive: true,
          loginAccess: true,
          status: 'Active',
          roles: roleConnect.length ? { connect: roleConnect } : undefined,
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          roles: { select: { id: true, name: true } },
        },
      });

      await tx.userInvitation.update({
        where: { id: invitation.id },
        data: { status: 'Accepted' },
      });

      return user;
    });

    await auditLog(
      createdUser.id,
      'INVITATION_ACCEPTED',
      'auth',
      `User ${createdUser.email} accepted invitation and activated account`,
      ipAddress
    );

    return {
      user: createdUser,
      message: 'Account activated successfully. You may now log in.',
    };
  }
}
