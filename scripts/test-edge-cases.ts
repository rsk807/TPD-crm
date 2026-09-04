import prisma from '../backend/src/prisma/index.js';
import { AuthService } from '../backend/src/modules/auth/auth.service.js';

async function testAuthServiceEdgeCases() {
  console.log('--- Testing AuthService Edge Cases ---');
  const authService = new AuthService();

  // Test 1: Unknown user (should throw 401, not throw TypeError)
  try {
    console.log('1. Testing unknown user "nonexistent@example.com"...');
    await authService.login('nonexistent@example.com', 'password123');
    console.log('   FAILED: Expected 401 but succeeded');
  } catch (err: any) {
    console.log('   Caught error:', err);
  }

  // Test 2: Uppercase email "ADMIN@EXAMPLE.COM"
  try {
    console.log('\n2. Testing uppercase email "ADMIN@EXAMPLE.COM"...');
    const res = await authService.login('ADMIN@EXAMPLE.COM', 'admin123');
    console.log('   Result with uppercase email:', res.message);
  } catch (err: any) {
    console.log('   Caught error:', err);
  }

  // Test 3: Normal login "admin@example.com"
  try {
    console.log('\n3. Testing standard email "admin@example.com"...');
    const res = await authService.login('admin@example.com', 'admin123');
    console.log('   Result with standard email:', res.message, 'Token:', res.data.token.substring(0, 20) + '...');
  } catch (err: any) {
    console.log('   Caught error:', err);
  }
}

testAuthServiceEdgeCases()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
