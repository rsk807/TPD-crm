async function testApi() {
  const baseUrl = 'http://127.0.0.1:3001';
  console.log('Testing live API endpoints at', baseUrl);

  // 1. Health check
  const healthRes = await fetch(`${baseUrl}/api/health`);
  console.log('Health Check:', healthRes.status, await healthRes.json());

  // 2. Login
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.com', password: 'admin123' })
  });
  const loginData: any = await loginRes.json();
  console.log('Login Status:', loginRes.status, loginData.message);
  const token = loginData.data?.token;

  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  // 3. Explorer Overview
  const ovRes = await fetch(`${baseUrl}/api/system/explorer/overview`, { headers: authHeaders });
  const ovData: any = await ovRes.json();
  console.log('\n=== 1. System Explorer Overview ===');
  console.log('Status:', ovRes.status);
  console.log('Counters:', ovData.data?.counters);
  console.log('Database Status:', ovData.data?.database);

  // 4. Explorer Table Data (Customers)
  const custRes = await fetch(`${baseUrl}/api/system/explorer/data?table=customers`, { headers: authHeaders });
  const custData: any = await custRes.json();
  console.log('\n=== 2. System Explorer Table Data (Customers) ===');
  console.log('Status:', custRes.status, `(${custData.data?.length} records)`);
  custData.data?.forEach((c: any) => {
    console.log(`  Customer: ${c.name} | Owner: ${c.assignedUser?.firstName} ${c.assignedUser?.lastName} (${c.assignedUser?.email})`);
  });

  // 5. Data Integrity Report
  const integRes = await fetch(`${baseUrl}/api/system/explorer/integrity`, { headers: authHeaders });
  const integData: any = await integRes.json();
  console.log('\n=== 3. Data Integrity Check ===');
  console.log('Status:', integRes.status, integData.data?.status, `(Issues: ${integData.data?.issuesCount})`);

  // 6. CRM Efficiency Report
  const effRes = await fetch(`${baseUrl}/api/reports/efficiency`, { headers: authHeaders });
  const effData: any = await effRes.json();
  console.log('\n=== 4. CRM Efficiency Report ===');
  console.log('Status:', effRes.status);
  console.log('Lead Metrics:', effData.data?.leadMetrics);
  console.log('Task Metrics:', effData.data?.taskMetrics);
  console.log('Customer Metrics:', effData.data?.customerMetrics);
  console.log('User Productivity:');
  effData.data?.userProductivity?.forEach((u: any) => {
    console.log(`  ${u.name} -> Custs: ${u.customersAssigned} | Leads: ${u.leadsManaged} | Tasks: ${u.tasksAssigned}`);
  });

  // 7. Notifications Check
  const notifRes = await fetch(`${baseUrl}/api/auth/notifications`, { headers: authHeaders });
  const notifData: any = await notifRes.json();
  console.log('\n=== 5. Active Notifications Check ===');
  console.log('Status:', notifRes.status, `(${notifData.data?.length ?? notifData.length ?? 0} active unread notifications)`);
}

testApi().catch(console.error);
