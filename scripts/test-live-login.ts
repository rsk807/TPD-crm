async function testLiveLogin() {
  console.log('--- Testing Live HTTP /api/auth/login Endpoint ---');

  // Test Admin login
  try {
    const res = await fetch('http://localhost:3001/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@example.com',
        password: 'admin123',
      }),
    });
    const data = await res.json();
    console.log(`admin@example.com HTTP Status: ${res.status}`);
    console.log(`admin@example.com Response:`, data);
  } catch (err: any) {
    console.log(`admin@example.com Connection note: ${err.message} (Server might not be running in background)`);
  }

  // Test Recovery Admin login
  try {
    const res = await fetch('http://localhost:3001/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'recovery@orbit.local',
        password: 'Orbit@123',
      }),
    });
    const data = await res.json();
    console.log(`recovery@orbit.local HTTP Status: ${res.status}`);
    console.log(`recovery@orbit.local Response:`, data);
  } catch (err: any) {
    console.log(`recovery@orbit.local Connection note: ${err.message}`);
  }
}

testLiveLogin();
