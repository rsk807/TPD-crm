import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import prisma from '../../prisma/index.js';
import { config } from '../../config/index.js';
import { auditLog } from '../../utils/audit.js';
import { isSuperRole } from '../../permissions/index.js';

export class AuthService {
  async login(email: string, password: string, ipAddress?: string) {
    const normalizedEmail = (email || '').toLowerCase().trim();
    console.log(`[AuthService.DEBUG] Login attempt received for: "${normalizedEmail}" from IP: ${ipAddress || 'unknown'}`);

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { roles: true },
    });

    if (!user) {
      console.warn(`[AuthService.DEBUG] Authentication failure: User not found for email "${normalizedEmail}" (UsernameNotFoundException)`);
      await auditLog(
        null,
        normalizedEmail.includes('admin') ? 'ADMIN_LOGIN_FAILED' : 'LOGIN_FAILED',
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

    const isAdminUser = (user.roles || []).some(r => ['super admin', 'admin'].includes(r.name.toLowerCase()));

    if (user.isActive === false || user.deletedAt) {
      console.warn(`[AuthService.DEBUG] Authentication failure: Account inactive or deleted for "${normalizedEmail}" (DisabledException)`);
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
      console.warn(`[AuthService.DEBUG] Authentication failure: Login access revoked for "${normalizedEmail}" (AccountLockedException)`);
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
      console.warn(`[AuthService.DEBUG] Authentication failure: Invalid password provided for "${normalizedEmail}" (BadCredentialsException)`);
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

    console.log(`[AuthService.DEBUG] Authentication SUCCESS for: "${normalizedEmail}" (Roles: ${(user.roles || []).map(r => r.name).join(', ')})`);

    const token = jwt.sign(
      { id: user.id, email: user.email, roles: user.roles.map(r => r.name) },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn as any }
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

    const { password, ...safeUser } = user;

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
  async updateProfile(userId: string, body: any, ipAddress?: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || user.isActive === false || user.deletedAt) {
      throw { status: 404, message: 'User not found or account is inactive' };
    }

    const dataToUpdate: any = {};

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
   * STRICT SECURITY: Only Super Admin and Admin roles may change passwords.
   */
  async changePassword(userId: string, body: any, ipAddress?: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { roles: true }
    });

    if (!user || user.isActive === false || user.deletedAt) {
      throw { status: 404, message: 'User not found or account is inactive' };
    }

    // Role check: Only Super Admin and Admin can change passwords
    const userRoles = (user.roles || []).map(r => r.name.toLowerCase());
    const isSuperOrAdmin = userRoles.includes('super admin') || userRoles.includes('admin');

    if (!isSuperOrAdmin) {
      await auditLog(userId, 'PASSWORD_CHANGE_DENIED', 'auth', 'Unauthorized password change attempt blocked for non-admin user', ipAddress);
      throw { status: 403, message: 'Password management is restricted to System Administrators.' };
    }

    const { currentPassword, newPassword } = body;

    if (!currentPassword || typeof currentPassword !== 'string') {
      throw { status: 400, message: 'Current password is required.' };
    }

    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
      throw { status: 400, message: 'New password must be at least 6 characters long.' };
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
  async uploadAvatar(userId: string, body: any, ipAddress?: string) {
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

    // Check Data URL header if present
    if (avatarData.startsWith('data:')) {
      const mimeMatch = avatarData.match(/^data:([a-zA-Z0-9\/+.-]+);base64,/);
      if (mimeMatch) {
        const mime = mimeMatch[1].toLowerCase();
        const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
        
        if (!allowedMimes.includes(mime)) {
          if (mime.includes('svg')) {
            throw { status: 400, message: 'SVG vector images are not allowed for profile avatars for security reasons.' };
          }
          if (mime.includes('gif')) {
            throw { status: 400, message: 'Animated GIF images are not allowed. Please use JPG, PNG, or WebP.' };
          }
          throw { status: 400, message: `Unsupported image format (${mime}). Allowed formats: JPG, JPEG, PNG, WEBP.` };
        }
      }
    } else if (avatarData.startsWith('http://') || avatarData.startsWith('https://')) {
      // Remote URL validation
      const lower = avatarData.toLowerCase();
      if (lower.endsWith('.svg') || lower.endsWith('.gif')) {
        throw { status: 400, message: 'SVG and GIF image formats are not permitted. Allowed formats: JPG, JPEG, PNG, WEBP.' };
      }
    }
  }
}
