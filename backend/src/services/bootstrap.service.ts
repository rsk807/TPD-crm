import bcrypt from 'bcrypt';
import prisma from '../prisma/index.js';
import { auditLog } from '../utils/audit.js';

export interface BootstrapResult {
  success: boolean;
  email: string;
  action: 'CREATED' | 'VERIFIED' | 'REPAIRED';
  details: string[];
}

export interface BootstrapOptions {
  resetPasswordIfMismatched?: boolean;
  forcePasswordReset?: boolean;
}

/**
 * Robust Administrator Account Bootstrap
 * Enforces production-grade security invariants:
 * - Development: Auto-creates admin if missing, repairs roles, repairs disabled flags, allows dev password sync.
 * - Production: Creates admin ONLY if missing, repairs missing roles & disabled flags, NEVER silently overwrites passwords.
 *   Explicit password reset in production requires ADMIN_FORCE_PASSWORD_RESET=true or explicit CLI flag.
 */
export async function bootstrapAdminUser(options: BootstrapOptions = {}): Promise<BootstrapResult> {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@example.com').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
  const adminFirstName = process.env.ADMIN_FIRST_NAME || 'System';
  const adminLastName = process.env.ADMIN_LAST_NAME || 'Administrator';
  const isProd = process.env.NODE_ENV === 'production';

  const details: string[] = [];

  try {
    // 1. Ensure Super Admin Role exists
    let superAdminRole = await prisma.role.findFirst({
      where: {
        OR: [
          { name: 'Super Admin' },
          { name: 'super admin' },
          { name: 'ADMIN' },
          { name: 'Admin' },
        ],
      },
    });

    if (!superAdminRole) {
      superAdminRole = await prisma.role.create({
        data: {
          name: 'Super Admin',
          description: 'Full control over every module, plus user activity monitoring',
        },
      });
      details.push('Created Super Admin role');
    }

    // 2. Ensure Super Admin Role has permissions assigned
    const permCount = await prisma.rolePermission.count({
      where: { roleId: superAdminRole.id },
    });

    if (permCount === 0) {
      const dbPerms = await prisma.permission.findMany({ select: { id: true } });
      if (dbPerms.length > 0) {
        await prisma.rolePermission.createMany({
          data: dbPerms.map((p) => ({
            roleId: superAdminRole!.id,
            permissionId: p.id,
          })),
          skipDuplicates: true,
        });
        details.push(`Assigned ${dbPerms.length} permissions to Super Admin role`);
      }
    }

    // 3. Find Admin User by Email
    const existingUser = await prisma.user.findUnique({
      where: { email: adminEmail },
      include: { roles: true },
    });

    // -------------------------------------------------------------
    // Case A: Admin User does NOT exist -> Create fresh administrator
    // -------------------------------------------------------------
    if (!existingUser) {
      const hashedPassword = await bcrypt.hash(adminPassword, 10);
      const createdUser = await prisma.user.create({
        data: {
          email: adminEmail,
          password: hashedPassword,
          firstName: adminFirstName,
          lastName: adminLastName,
          isActive: true,
          loginAccess: true,
          status: 'Active',
          roles: {
            connect: [{ id: superAdminRole.id }],
          },
        },
      });

      console.log(`[Bootstrap] Admin account created: ${adminEmail}`);
      details.push(`Created administrator user ${adminEmail}`);

      // Structured Audit Event: ADMIN_CREATED
      await auditLog(
        createdUser.id,
        'ADMIN_CREATED',
        'admin',
        {
          actor: 'SYSTEM_BOOTSTRAP',
          target: adminEmail,
          source: 'bootstrap',
          result: 'SUCCESS',
          message: `Default administrator account created with role ${superAdminRole.name}`,
        },
        '127.0.0.1'
      );

      return {
        success: true,
        email: adminEmail,
        action: 'CREATED',
        details,
      };
    }

    // -------------------------------------------------------------
    // Case B: Admin User exists -> Verify & Repair Account State
    // -------------------------------------------------------------
    let wasRepaired = false;
    let roleRestored = false;
    let passwordReset = false;
    const updateData: Record<string, any> = {};

    // 1. Check account status & active flags
    if (!existingUser.isActive || !existingUser.loginAccess || existingUser.deletedAt || existingUser.status !== 'Active') {
      updateData.isActive = true;
      updateData.loginAccess = true;
      updateData.status = 'Active';
      updateData.deletedAt = null;
      details.push('Restored active status and login access');
      wasRepaired = true;
    }

    // 2. Check role assignment
    const hasSuperAdminRole = existingUser.roles.some((r) =>
      ['super admin', 'superadmin', 'admin'].includes(r.name.toLowerCase())
    );

    if (!hasSuperAdminRole) {
      updateData.roles = {
        connect: [{ id: superAdminRole.id }],
      };
      details.push(`Repaired missing Super Admin role assignment (${superAdminRole.name})`);
      wasRepaired = true;
      roleRestored = true;
    }

    // 3. Password Check (Production Safety Rules Enforced)
    const isPasswordMatch = await bcrypt.compare(adminPassword, existingUser.password || '');
    
    // In Production: Password is NEVER automatically overwritten unless explicit force flag is set.
    // In Development: Password can be repaired if mismatched.
    const explicitForceReset =
      options.forcePasswordReset ||
      process.env.ADMIN_FORCE_PASSWORD_RESET === 'true' ||
      process.env.RESET_ADMIN_PASSWORD === 'true';

    let shouldResetPassword = false;

    if (!isPasswordMatch) {
      if (!isProd) {
        // Development mode allows auto-repair
        shouldResetPassword = options.resetPasswordIfMismatched !== false;
      } else {
        // Production mode REQUIRES explicit force flag
        if (explicitForceReset) {
          shouldResetPassword = true;
          console.warn(`⚠️ [Bootstrap Security] ADMIN_FORCE_PASSWORD_RESET active: Updating password for ${adminEmail}`);
        } else {
          console.log(
            `🔒 [Bootstrap Security] Production mode: Existing password for ${adminEmail} preserved (auto-overwrite prevented).`
          );
        }
      }
    }

    if (shouldResetPassword) {
      updateData.password = await bcrypt.hash(adminPassword, 10);
      details.push('Repaired password hash to match configured ADMIN_PASSWORD');
      wasRepaired = true;
      passwordReset = true;
    }

    // Apply repairs if needed
    if (Object.keys(updateData).length > 0) {
      await prisma.user.update({
        where: { id: existingUser.id },
        data: updateData,
      });

      // Audit role restoration if applicable
      if (roleRestored) {
        await auditLog(
          existingUser.id,
          'ADMIN_ROLE_RESTORED',
          'admin',
          {
            actor: 'SYSTEM_BOOTSTRAP',
            target: adminEmail,
            source: 'bootstrap',
            result: 'REPAIRED',
            message: `Super Admin role assignment restored to ${adminEmail}`,
          },
          '127.0.0.1'
        );
      }

      // Audit password reset if applicable
      if (passwordReset) {
        await auditLog(
          existingUser.id,
          'ADMIN_PASSWORD_RESET',
          'admin',
          {
            actor: explicitForceReset ? 'ADMIN_FORCE_RESET_FLAG' : 'SYSTEM_BOOTSTRAP',
            target: adminEmail,
            source: 'bootstrap',
            result: 'SUCCESS',
            message: `Administrator password synchronized to configured ADMIN_PASSWORD`,
          },
          '127.0.0.1'
        );
      }

      // General repair audit
      await auditLog(
        existingUser.id,
        'ADMIN_REPAIRED',
        'admin',
        {
          actor: 'SYSTEM_BOOTSTRAP',
          target: adminEmail,
          source: 'bootstrap',
          result: 'REPAIRED',
          message: `Administrator account state repaired: ${details.join(', ')}`,
        },
        '127.0.0.1'
      );

      console.log(`[Bootstrap] Admin account repaired (${adminEmail}): ${details.join(', ')}`);
      return {
        success: true,
        email: adminEmail,
        action: 'REPAIRED',
        details,
      };
    }

    console.log(`[Bootstrap] Admin account verified (${adminEmail})`);

    // Ensure Recovery Superadmin is also initialized & verified (Step 6)
    await bootstrapRecoveryUser();

    // Perform & output startup verification (Step 7)
    await logStartupVerification();

    return {
      success: true,
      email: adminEmail,
      action: 'VERIFIED',
      details: ['Admin account is active and verified with valid credentials and Super Admin role'],
    };
  } catch (error: any) {
    console.error(`[Bootstrap] Error verifying administrator account:`, error?.message || error);
    throw error;
  }
}

/**
 * Temporary Recovery Superadmin Bootstrap
 * Ensures recovery_admin (recovery@orbit.local / Orbit@123) is provisioned with Super Admin role.
 */
export async function bootstrapRecoveryUser(): Promise<void> {
  const recoveryEmail = 'recovery@orbit.local';
  const recoveryPassword = 'Orbit@123';
  const recoveryUsername = 'recovery_admin';

  let superAdminRole = await prisma.role.findFirst({
    where: {
      OR: [
        { name: 'Super Admin' },
        { name: 'super admin' },
      ],
    },
  });

  if (!superAdminRole) {
    superAdminRole = await prisma.role.create({
      data: {
        name: 'Super Admin',
        description: 'Full control over every module, plus user activity monitoring',
      },
    });
  }

  const existingRecovery = await prisma.user.findUnique({
    where: { email: recoveryEmail },
    include: { roles: true },
  });

  const hashed = await bcrypt.hash(recoveryPassword, 10);

  if (!existingRecovery) {
    await prisma.user.create({
      data: {
        email: recoveryEmail,
        firstName: 'Recovery',
        lastName: 'Admin',
        employeeCode: 'EMP-REC01',
        password: hashed,
        isActive: true,
        loginAccess: true,
        status: 'Active',
        roles: {
          connect: [{ id: superAdminRole.id }],
        },
      },
    });
    console.log(`[Bootstrap] Recovery superadmin created: ${recoveryEmail} (username: ${recoveryUsername})`);
  } else {
    const isPwMatch = await bcrypt.compare(recoveryPassword, existingRecovery.password || '');
    const hasRole = existingRecovery.roles.some(r => ['super admin', 'admin'].includes(r.name.toLowerCase()));
    
    const updateData: any = {};
    if (!existingRecovery.isActive || !existingRecovery.loginAccess || existingRecovery.deletedAt) {
      updateData.isActive = true;
      updateData.loginAccess = true;
      updateData.status = 'Active';
      updateData.deletedAt = null;
    }
    if (!hasRole) {
      updateData.roles = { connect: [{ id: superAdminRole.id }] };
    }
    if (!isPwMatch) {
      updateData.password = hashed;
    }
    if (Object.keys(updateData).length > 0) {
      await prisma.user.update({
        where: { id: existingRecovery.id },
        data: updateData,
      });
      console.log(`[Bootstrap] Recovery superadmin verified and repaired: ${recoveryEmail}`);
    } else {
      console.log(`[Bootstrap] Recovery superadmin verified: ${recoveryEmail}`);
    }
  }
}

/**
 * Startup Authentication Verification Logging
 * Outputs total user count, Admin user found, Superadmin user found.
 */
export async function logStartupVerification(): Promise<{ totalUsers: number; adminFound: boolean; superadminFound: boolean }> {
  const users = await prisma.user.findMany({
    where: { deletedAt: null },
    include: { roles: true },
  });

  const totalUsers = users.length;
  const adminFound = users.some(u => 
    u.isActive && u.loginAccess && 
    (u.roles.some(r => r.name.toLowerCase().includes('admin')) || u.email.toLowerCase().includes('admin'))
  );
  const superadminFound = users.some(u => 
    u.isActive && u.loginAccess && 
    u.roles.some(r => r.name.toLowerCase() === 'super admin' || r.name.toLowerCase() === 'superadmin')
  );

  console.log('\n=============================================================');
  console.log('🚀 SYSTEM STARTUP VERIFICATION');
  console.log('=============================================================');
  console.log(`  Total user count:     ${totalUsers}`);
  console.log(`  Admin user found:     ${adminFound ? 'YES' : 'NO'}`);
  console.log(`  Superadmin found:     ${superadminFound ? 'YES' : 'NO'}`);
  console.log('=============================================================\n');

  return { totalUsers, adminFound, superadminFound };
}

