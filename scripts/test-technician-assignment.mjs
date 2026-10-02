/**
 * Verification script for Technician Assignment / Unassignment
 * Tests 1 through 12 + mutation failure handling.
 */

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';

async function login(email, password = 'Password123!') {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    throw new Error(`Login failed for ${email}: status ${res.status}`);
  }
  const setCookie = res.headers.get('set-cookie');
  const data = await res.json();
  let cookie = '';
  if (setCookie) {
    const match = setCookie.match(/repairflow_session=[^;]+/);
    if (match) cookie = match[0];
  }
  return { user: data.data.user, cookie };
}

async function request(path, options = {}, cookie) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (cookie) headers['Cookie'] = cookie;
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

async function getPageHtml(path, cookie) {
  const headers = {};
  if (cookie) headers['Cookie'] = cookie;
  const res = await fetch(`${BASE_URL}${path}`, { headers });
  const text = await res.text();
  return { status: res.status, text };
}

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    throw new Error(message);
  }
  console.log(`  ✓ ${message}`);
}

async function runTechnicianAssignmentTests() {
  console.log('===============================================================');
  console.log('REPAIRFLOW BUG FIX VERIFICATION: TECHNICIAN ASSIGN / UNASSIGN');
  console.log('===============================================================\n');

  console.log('Logging in as STAFF...');
  const staff = await login('staff@repairflow.local');
  console.log('✓ Staff logged in.\n');

  // Fetch technician options
  const techRes = await request('/api/technicians', {}, staff.cookie);
  assert(techRes.ok && techRes.data.data.length >= 2, 'At least 2 technicians available');
  const techA = techRes.data.data[0];
  const techB = techRes.data.data[1];
  console.log(`Using Technician A: ${techA.name} (${techA.id})`);
  console.log(`Using Technician B: ${techB.name} (${techB.id})\n`);

  // Create a dedicated test job to isolate our testing
  console.log('Creating a test job with customer and initial visit...');
  const custRes = await request(
    '/api/customers',
    {
      method: 'POST',
      body: JSON.stringify({
        name: 'Assignment Test Customer',
        phone: `+91 91111 ${Math.floor(10000 + Math.random() * 90000)}`,
        address: '100 Test Blvd, Suite 4B, Bangalore',
      }),
    },
    staff.cookie
  );
  assert(custRes.ok, 'Created test customer');
  const customer = custRes.data.data;

  const jobRes = await request(
    '/api/jobs',
    {
      method: 'POST',
      body: JSON.stringify({
        customerId: customer.id,
        technicianId: techA.id,
        applianceType: 'Microwave',
        problemDescription: 'Turntable motor grinding and sparking upon start.',
        scheduledDate: new Date().toISOString(),
      }),
    },
    staff.cookie
  );
  assert(jobRes.ok, 'Created test job assigned to Technician A');
  const testJobId = jobRes.data.data.id;
  console.log(`Test Job created: ${jobRes.data.data.jobNumber} (ID: ${testJobId})\n`);

  // Add a test visit to verify visit history persistence across assignment mutations
  const visitRes = await request(
    `/api/jobs/${testJobId}/visits`,
    {
      method: 'POST',
      body: JSON.stringify({
        technicianId: techA.id,
        diagnosis: 'Motor coupler worn out and magnetron high voltage check passed.',
        workPerformed: 'Replaced turntable roller ring assembly and calibrated timer.',
        componentsReplaced: 'Roller ring assembly (Part #RR-402)',
        outcome: 'Completed & Tested Working',
        isDraft: false,
      }),
    },
    staff.cookie
  );
  assert(visitRes.ok, 'Recorded initial historical visit for test job');
  console.log('✓ Initial visit recorded.\n');

  // TEST 1: Assigned job → reassign to another technician (Tech A -> Tech B)
  console.log('TEST 1: Assigned job → reassign to another technician (Tech A -> Tech B)');
  {
    const reassignRes = await request(
      `/api/jobs/${testJobId}/assign`,
      {
        method: 'POST',
        body: JSON.stringify({ technicianId: techB.id }),
      },
      staff.cookie
    );
    assert(reassignRes.ok, 'Reassign mutation returned 200 OK');
    assert(reassignRes.data.data.technicianId === techB.id, `Job technicianId is now Tech B (${techB.id})`);
    assert(reassignRes.data.data.technician?.id === techB.id, `Job technician object is Tech B (${techB.name})`);
    assert(Array.isArray(reassignRes.data.data.visits), 'Returned data includes visits array');
    assert(reassignRes.data.data.visits.length === 1, 'Visit history preserved in response');

    // Verify job detail page renders without exception
    const pageHtml = await getPageHtml(`/jobs/${testJobId}`, staff.cookie);
    assert(pageHtml.status === 200, 'Job detail page returns 200 OK after reassignment');
    assert(pageHtml.text.includes(techB.name), `Detail page renders new assigned technician name: ${techB.name}`);
    assert(!pageHtml.text.includes('Application error'), 'No client-side exception or crash');
  }
  console.log('PASS: TEST 1\n');

  // TEST 2: Assigned job → unassign technician (Tech B -> Unassigned)
  console.log('TEST 2: Assigned job → unassign technician (Tech B -> Unassigned)');
  {
    const unassignRes = await request(
      `/api/jobs/${testJobId}/assign`,
      {
        method: 'POST',
        body: JSON.stringify({ technicianId: null }),
      },
      staff.cookie
    );
    assert(unassignRes.ok, 'Unassign mutation returned 200 OK');
    assert(unassignRes.data.data.technicianId === null, 'Job technicianId is now null');
    assert(unassignRes.data.data.technician === null, 'Job technician object is now null');
    assert(Array.isArray(unassignRes.data.data.visits), 'Returned data includes visits array');

    // Verify job detail page renders in unassigned state
    const pageHtml = await getPageHtml(`/jobs/${testJobId}`, staff.cookie);
    assert(pageHtml.status === 200, 'Job detail page returns 200 OK in unassigned state');
    assert(pageHtml.text.includes('No technician currently assigned'), 'Displays unassigned state banner');
    assert(!pageHtml.text.includes('Application error'), 'No client-side exception or crash in unassigned state');
  }
  console.log('PASS: TEST 2\n');

  // TEST 3: Unassigned job → assign technician (Unassigned -> Tech A)
  console.log('TEST 3: Unassigned job → assign technician (Unassigned -> Tech A)');
  {
    const assignRes = await request(
      `/api/jobs/${testJobId}/assign`,
      {
        method: 'POST',
        body: JSON.stringify({ technicianId: techA.id }),
      },
      staff.cookie
    );
    assert(assignRes.ok, 'Assign mutation returned 200 OK');
    assert(assignRes.data.data.technicianId === techA.id, `Job technicianId is Tech A (${techA.id})`);
    assert(assignRes.data.data.technician?.name === techA.name, `Job technician is ${techA.name}`);

    const pageHtml = await getPageHtml(`/jobs/${testJobId}`, staff.cookie);
    assert(pageHtml.status === 200, 'Job detail page renders 200 OK');
    assert(pageHtml.text.includes(techA.name), `Detail page shows Tech A name: ${techA.name}`);
    assert(!pageHtml.text.includes('Application error'), 'No client-side exception');
  }
  console.log('PASS: TEST 3\n');

  // TEST 4: Unassigned job → open job detail page directly
  console.log('TEST 4: Unassigned job → open job detail page directly');
  {
    // First set job to unassigned
    await request(`/api/jobs/${testJobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianId: null }) }, staff.cookie);

    // Direct GET to /jobs/[id]
    const pageHtml = await getPageHtml(`/jobs/${testJobId}`, staff.cookie);
    assert(pageHtml.status === 200, 'Direct load of unassigned job returns 200 OK');
    assert(pageHtml.text.includes('No technician currently assigned'), 'Displays unassigned indicator');
    assert(!pageHtml.text.includes('Application error'), 'Zero crash on unassigned job');
  }
  console.log('PASS: TEST 4\n');

  // TEST 5: Assigned job → refresh page
  console.log('TEST 5: Assigned job → refresh page');
  {
    // Set to assigned
    await request(`/api/jobs/${testJobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianId: techA.id }) }, staff.cookie);

    // Load page multiple times (simulating refresh)
    const page1 = await getPageHtml(`/jobs/${testJobId}`, staff.cookie);
    const page2 = await getPageHtml(`/jobs/${testJobId}`, staff.cookie);
    assert(page1.status === 200 && page2.status === 200, 'Both refresh requests return 200 OK');
    assert(page2.text.includes(techA.name), 'Assigned technician present after refresh');
    assert(!page2.text.includes('Application error'), 'No client-side exception after refresh');
  }
  console.log('PASS: TEST 5\n');

  // TEST 6: Unassigned job → refresh page
  console.log('TEST 6: Unassigned job → refresh page');
  {
    await request(`/api/jobs/${testJobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianId: null }) }, staff.cookie);

    const page1 = await getPageHtml(`/jobs/${testJobId}`, staff.cookie);
    const page2 = await getPageHtml(`/jobs/${testJobId}`, staff.cookie);
    assert(page1.status === 200 && page2.status === 200, 'Both refresh requests return 200 OK for unassigned job');
    assert(page2.text.includes('No technician currently assigned'), 'Unassigned banner present after refresh');
    assert(!page2.text.includes('Application error'), 'No client-side exception after refresh of unassigned job');
  }
  console.log('PASS: TEST 6\n');

  // TEST 7: Assign → unassign → assign again cycle
  console.log('TEST 7: Rapid cycle: Assign (Tech A) → Unassign → Assign (Tech B)');
  {
    // 1. Assign to Tech A
    const a1 = await request(`/api/jobs/${testJobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianId: techA.id }) }, staff.cookie);
    assert(a1.ok && a1.data.data.technicianId === techA.id, '1. Assigned to Tech A');

    // 2. Unassign
    const a2 = await request(`/api/jobs/${testJobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianId: null }) }, staff.cookie);
    assert(a2.ok && a2.data.data.technicianId === null, '2. Unassigned');

    // 3. Assign to Tech B
    const a3 = await request(`/api/jobs/${testJobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianId: techB.id }) }, staff.cookie);
    assert(a3.ok && a3.data.data.technicianId === techB.id, '3. Reassigned to Tech B');

    const pageHtml = await getPageHtml(`/jobs/${testJobId}`, staff.cookie);
    assert(pageHtml.status === 200, 'Page loads 200 OK after full cycle');
    assert(pageHtml.text.includes(techB.name), `Shows Tech B (${techB.name}) after cycle`);
    assert(!pageHtml.text.includes('Application error'), 'No client-side exception');
  }
  console.log('PASS: TEST 7\n');

  // TEST 8: Assign → navigate away → return to job
  console.log('TEST 8: Assign → navigate away (/jobs) → return to job (/jobs/[id])');
  {
    await request(`/api/jobs/${testJobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianId: techA.id }) }, staff.cookie);

    // Navigate to /jobs
    const jobsList = await getPageHtml('/jobs', staff.cookie);
    assert(jobsList.status === 200, '/jobs list loaded');

    // Return to /jobs/[id]
    const returned = await getPageHtml(`/jobs/${testJobId}`, staff.cookie);
    assert(returned.status === 200, 'Returned to job detail page with 200 OK');
    assert(returned.text.includes(techA.name), 'Technician A displayed correctly');
    assert(!returned.text.includes('Application error'), 'No exception upon return');
  }
  console.log('PASS: TEST 8\n');

  // TEST 9: Unassign → navigate away (/dashboard) → return to job
  console.log('TEST 9: Unassign → navigate away (/dashboard) → return to job');
  {
    await request(`/api/jobs/${testJobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianId: null }) }, staff.cookie);

    // Navigate to dashboard
    const dashboard = await getPageHtml('/dashboard', staff.cookie);
    assert(dashboard.status === 200, 'Dashboard loaded');

    // Return to /jobs/[id]
    const returned = await getPageHtml(`/jobs/${testJobId}`, staff.cookie);
    assert(returned.status === 200, 'Returned to job detail page with 200 OK');
    assert(returned.text.includes('No technician currently assigned'), 'Unassigned banner displayed correctly');
    assert(!returned.text.includes('Application error'), 'No exception upon return');
  }
  console.log('PASS: TEST 9\n');

  // TEST 10: Verify technician workload after assignment and after unassignment
  console.log('TEST 10: Verify technician workload count changes after assignment & unassignment');
  {
    // Get initial workload of Tech A
    const tBefore = await request('/api/technicians', {}, staff.cookie);
    const techABefore = tBefore.data.data.find((t) => t.id === techA.id);
    const initialJobs = techABefore.activeJobs;

    // Assign job to Tech A
    await request(`/api/jobs/${testJobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianId: techA.id }) }, staff.cookie);

    const tAfterAssign = await request('/api/technicians', {}, staff.cookie);
    const techAAfterAssign = tAfterAssign.data.data.find((t) => t.id === techA.id);
    assert(
      techAAfterAssign.activeJobs === initialJobs + 1,
      `Workload increased by 1: from ${initialJobs} to ${techAAfterAssign.activeJobs}`
    );

    // Unassign job from Tech A
    await request(`/api/jobs/${testJobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianId: null }) }, staff.cookie);

    const tAfterUnassign = await request('/api/technicians', {}, staff.cookie);
    const techAAfterUnassign = tAfterUnassign.data.data.find((t) => t.id === techA.id);
    assert(
      techAAfterUnassign.activeJobs === initialJobs,
      `Workload decreased by 1 back to original: ${techAAfterUnassign.activeJobs}`
    );
  }
  console.log('PASS: TEST 10\n');

  // TEST 11: Verify job appears in Unassigned filter after unassignment
  console.log('TEST 11: Verify job appears correctly in Unassigned filter (?technicianId=unassigned)');
  {
    // Ensure test job is unassigned
    await request(`/api/jobs/${testJobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianId: null }) }, staff.cookie);

    const unassignedFilterRes = await request(`/api/jobs?technicianId=unassigned`, {}, staff.cookie);
    assert(unassignedFilterRes.ok, 'Unassigned filter API returns 200 OK');
    const foundInFilter = unassignedFilterRes.data.data.jobs.find((j) => j.id === testJobId);
    assert(foundInFilter !== undefined, `Job ${jobRes.data.data.jobNumber} is present in Unassigned filter`);

    // Verify in HTML
    const unassignedPageHtml = await getPageHtml('/jobs?technicianId=unassigned', staff.cookie);
    assert(unassignedPageHtml.status === 200, 'Unassigned filter page returns 200 OK');
    assert(unassignedPageHtml.text.includes(jobRes.data.data.jobNumber), 'Job number visible in unassigned table');
  }
  console.log('PASS: TEST 11\n');

  // TEST 12: Verify existing customer/visit-history information remains intact after assignment changes
  console.log('TEST 12: Verify customer details and visit history remain intact after assignment changes');
  {
    // Reassign back to Tech B
    await request(`/api/jobs/${testJobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianId: techB.id }) }, staff.cookie);

    const verifyJob = await request(`/api/jobs/${testJobId}`, {}, staff.cookie);
    assert(verifyJob.ok, 'Job details fetched successfully');
    const j = verifyJob.data.data;

    // Verify Customer integrity
    assert(j.customer.name === 'Assignment Test Customer', 'Customer name intact');
    assert(j.customer.address.includes('100 Test Blvd'), 'Customer address intact');

    // Verify Visit History integrity
    assert(j.visits.length === 1, 'Visit count intact (1 visit)');
    assert(j.visits[0].diagnosis.includes('Motor coupler worn out'), 'Visit diagnosis intact');
    assert(j.visits[0].workPerformed.includes('Replaced turntable roller ring'), 'Visit workPerformed intact');
    assert(j.visits[0].componentsReplaced.includes('Roller ring assembly'), 'Visit componentsReplaced intact');

    // Verify in HTML
    const pageHtml = await getPageHtml(`/jobs/${testJobId}`, staff.cookie);
    assert(pageHtml.text.includes('Assignment Test Customer'), 'Customer name present in HTML');
    assert(pageHtml.text.includes('Motor coupler worn out'), 'Visit diagnosis present in HTML');
    assert(pageHtml.text.includes('Roller ring assembly'), 'Components replaced present in HTML');
  }
  console.log('PASS: TEST 12\n');

  // TEST 13: Mutation failure handling (nonexistent technician ID)
  console.log('TEST 13 (Bonus): Failed assignment with invalid technician ID preserves state');
  {
    const failRes = await request(
      `/api/jobs/${testJobId}/assign`,
      {
        method: 'POST',
        body: JSON.stringify({ technicianId: 'nonexistent-tech-id-12345' }),
      },
      staff.cookie
    );
    assert(failRes.status === 400 || failRes.status === 404, `Failed assignment rejected with ${failRes.status}`);

    // Verify job remains in previous valid state (Tech B)
    const checkJob = await request(`/api/jobs/${testJobId}`, {}, staff.cookie);
    assert(checkJob.data.data.technicianId === techB.id, 'Job preserved existing valid technicianId (Tech B)');

    const pageHtml = await getPageHtml(`/jobs/${testJobId}`, staff.cookie);
    assert(!pageHtml.text.includes('Application error'), 'No crash after failed assignment');
  }
  console.log('PASS: TEST 13\n');

  console.log('===============================================================');
  console.log('ALL REGRESSION TESTS (TESTS 1 - 12) PASSED SUCCESSFULLY!');
  console.log('===============================================================');
}

runTechnicianAssignmentTests().catch((err) => {
  console.error('\nTEST SUITE FAILED:', err);
  process.exit(1);
});
