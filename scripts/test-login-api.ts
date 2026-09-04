async function testLogin() {
  console.log('Sending POST /api/auth/login with admin@example.com / admin123...');
  const res = await fetch('http://localhost:3001/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@example.com',
      password: 'admin123',
    }),
  });

  const data = await res.json();
  console.log(`Status: ${res.status}`);
  console.log('Response Payload:');
  console.log(JSON.stringify(data, null, 2));

  if (res.ok && data.success) {
    console.log('\n✅ LOGIN API TEST PASSED! Token generated successfully.');
    console.log('User logged in as:', data.data?.user?.email, '| Roles:', data.data?.user?.roles);
  } else {
    console.error('\n❌ LOGIN API TEST FAILED!');
    process.exit(1);
  }
}

testLogin().catch(console.error);
