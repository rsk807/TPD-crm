import prisma from '../backend/src/prisma/index.js';
import bcrypt from 'bcrypt';

async function investigateAuth() {
  console.log('=== AUTHENTICATION INVESTIGATION ===\n');

  // 1. All users
  const users = await prisma.user.findMany({
    select: {
      id: true, email: true, firstName: true, lastName: true,
      password: true, status: true, loginAccess: true,
      designation: true,
      roles: { select: { id: true, name: true, description: true } },
      department: { select: { name: true } },
      location: { select: { name: true } },
    }
  });
  
  console.log(`Total users: ${users.length}\n`);
  for (const u of users) {
    const pwValid = await bcrypt.compare('admin123', u.password || '');
    console.log(`User: ${u.email}`);
    console.log(`  Name: ${u.firstName} ${u.lastName}`);
    console.log(`  Status: ${u.status}, loginAccess: ${u.loginAccess}`);
    console.log(`  Roles: ${u.roles.map(r => r.name).join(', ') || 'NONE'}`);
    console.log(`  Department: ${u.department?.name || 'NONE'}`);
    console.log(`  Location: ${u.location?.name || 'NONE'}`);
    console.log(`  Password hash present: ${!!u.password}`);
    console.log(`  Password 'admin123' valid: ${pwValid}`);
    console.log('');
  }

  // 2. Check if admin@example.com exists
  const adminExample = await prisma.user.findUnique({ where: { email: 'admin@example.com' } });
  console.log(`admin@example.com exists: ${!!adminExample}`);
  
  const adminTpd = await prisma.user.findUnique({ where: { email: 'admin@tpd.com' } });
  console.log(`admin@tpd.com exists: ${!!adminTpd}`);

  // 3. Roles
  console.log('\n=== ROLES ===');
  const roles = await prisma.role.findMany({
    include: { _count: { select: { permissions: true, users: true } } }
  });
  for (const r of roles) {
    console.log(`  ${r.name} (${r.id.substring(0,8)}...) - ${r._count.permissions} perms, ${r._count.users} users | desc: ${r.description || 'NONE'}`);
  }

  // 4. Locations
  console.log('\n=== LOCATIONS ===');
  const locations = await prisma.location.findMany();
  for (const l of locations) {
    console.log(`  ${l.name} - ${l.address || 'no address'}`);
  }

  // 5. Departments
  console.log('\n=== DEPARTMENTS ===');
  const departments = await prisma.department.findMany();
  for (const d of departments) {
    console.log(`  ${d.name}`);
  }

  // 6. Settings
  console.log('\n=== SETTINGS (system_modules) ===');
  const modulesSetting = await prisma.setting.findUnique({ where: { key: 'system_modules' } });
  console.log(`  system_modules setting exists: ${!!modulesSetting}`);
  if (modulesSetting) {
    try {
      const parsed = JSON.parse(modulesSetting.value);
      console.log(`  Parsed modules count: ${Array.isArray(parsed) ? parsed.length : 'NOT ARRAY'}`);
    } catch (e) {
      console.log(`  Parse error: ${e}`);
    }
  }

  // 7. Permissions for settings.view
  console.log('\n=== PERMISSION: settings.view ===');
  const settingsViewPerm = await prisma.permission.findFirst({ where: { code: 'settings.view' } });
  console.log(`  settings.view exists: ${!!settingsViewPerm}`);
  if (settingsViewPerm) {
    const rolePerms = await prisma.rolePermission.findMany({ 
      where: { permissionId: settingsViewPerm.id },
      include: { role: { select: { name: true } } }
    });
    console.log(`  Roles with settings.view: ${rolePerms.map(rp => rp.role.name).join(', ')}`);
  }

  // 8. JWT secret check
  console.log('\n=== ENV ===');
  console.log(`  JWT_SECRET defined: ${!!process.env.JWT_SECRET}`);
  console.log(`  DATABASE_URL defined: ${!!process.env.DATABASE_URL}`);

  await prisma.$disconnect();
}

investigateAuth().catch(e => { console.error(e); process.exit(1); });
