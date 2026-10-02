const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';

async function runE2E() {
  console.log('====================================================');
  console.log('Starting RepairFlow Critical User Journey E2E Tests');
  console.log('====================================================\n');

  // Helper to authenticate through /api/auth/login and capture cookie
  async function login(email, password = 'Password123!') {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const setCookie = res.headers.get('set-cookie');
    const data = await res.json();

    if (!res.ok || !data.success) {
      throw new Error(`Login failed for ${email}: ${JSON.stringify(data)}`);
    }

    let cookie = '';
    if (setCookie) {
      const match = setCookie.match(/repairflow_session=[^;]+/);
      if (match) cookie = match[0];
    }

    return { user: data.data.user, cookie };
  }

  // Step 1: Login Staff, Ravi (Assigned Tech), Anita (Unassigned Tech)
  console.log('--- Step 1: Authenticate Roles via /api/auth/login ---');
  const staffAuth = await login('staff@repairflow.local');
  const raviAuth = await login('ravi@repairflow.local');
  const anitaAuth = await login('anita@repairflow.local');

  console.log(`✓ Staff authenticated: ${staffAuth.user.name} (${staffAuth.user.role})`);
  console.log(`✓ Technician 1 authenticated: ${raviAuth.user.name} (${raviAuth.user.role})`);
  console.log(`✓ Technician 2 authenticated: ${anitaAuth.user.name} (${anitaAuth.user.role})`);

  // Helper fetcher with session cookie
  async function request(path, options = {}, cookie) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };
    if (cookie) {
      headers['Cookie'] = cookie;
    }

    const res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers,
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, data };
  }

  // Step 2: Staff creates customer
  console.log('\n--- Journey A: Staff Creates Customer ---');
  const custRes = await request(
    '/api/customers',
    {
      method: 'POST',
      body: JSON.stringify({
        name: 'E2E Critical Journey Customer',
        phone: '+91 98888 77777',
        address: 'Villa 45, Golden Palms, Whitefield, Bangalore',
        notes: 'Gated society, visitor pass required at entrance',
      }),
    },
    staffAuth.cookie
  );

  if (custRes.status !== 201 || !custRes.data.success) {
    throw new Error(`Failed to create customer: ${JSON.stringify(custRes.data)}`);
  }
  const createdCustomer = custRes.data.data;
  console.log(`✓ Customer created: ${createdCustomer.name} (ID: ${createdCustomer.id})`);

  // Step 3: Staff creates repair job
  console.log('\n--- Journey B: Staff Creates Repair Job ---');
  const jobRes = await request(
    '/api/jobs',
    {
      method: 'POST',
      body: JSON.stringify({
        customerId: createdCustomer.id,
        applianceType: 'Washing Machine',
        problemDescription: 'Drum completely jammed, burning smell during spin cycle.',
        preferredVisitDate: new Date('2026-10-05T10:00:00Z').toISOString(),
        notes: 'Customer unplugged the machine immediately.',
      }),
    },
    staffAuth.cookie
  );

  if (jobRes.status !== 201 || !jobRes.data.success) {
    throw new Error(`Failed to create repair job: ${JSON.stringify(jobRes.data)}`);
  }
  const createdJob = jobRes.data.data;
  console.log(`✓ Repair Job created: ${createdJob.jobNumber} (Status: ${createdJob.status})`);

  // Step 4: Staff assigns technician Ravi
  console.log('\n--- Journey C: Staff Assigns Technician ---');
  const assignRes = await request(
    `/api/jobs/${createdJob.id}/assign`,
    {
      method: 'POST',
      body: JSON.stringify({
        technicianId: raviAuth.user.id,
      }),
    },
    staffAuth.cookie
  );

  if (!assignRes.ok || !assignRes.data.success) {
    throw new Error(`Failed to assign technician: ${JSON.stringify(assignRes.data)}`);
  }
  const assignedJob = assignRes.data.data;
  console.log(`✓ Technician assigned: ${assignedJob.technician.name} (New Status: ${assignedJob.status})`);

  // Step 5: Technician Ravi views assigned jobs
  console.log('\n--- Journey D: Technician Logs in & Inspects Job ---');
  const techJobsRes = await request('/api/jobs', {}, raviAuth.cookie);
  if (!techJobsRes.ok || !techJobsRes.data.success) {
    throw new Error(`Failed to fetch technician jobs: ${JSON.stringify(techJobsRes.data)}`);
  }
  const myJob = techJobsRes.data.data.jobs.find((j) => j.id === createdJob.id);
  if (!myJob) {
    throw new Error("Assigned job not found in Ravi's job list.");
  }
  console.log(`✓ Technician Ravi verified assigned job ${myJob.jobNumber} in his queue.`);

  // Step 6: Security Verification: Anita (unassigned technician) cannot access Ravi's job
  console.log('\n--- Security Check: IDOR Protection ---');
  const anitaAccessRes = await request(`/api/jobs/${createdJob.id}`, {}, anitaAuth.cookie);
  if (anitaAccessRes.status !== 403) {
    throw new Error(`SECURITY VULNERABILITY: Unassigned technician Anita accessed Ravi's job (Status: ${anitaAccessRes.status})`);
  }
  console.log('✓ IDOR blocked: Unassigned technician received 403 Forbidden as expected.');

  // Step 7: Technician Ravi records Visit 1 (Diagnosis)
  console.log('\n--- Journey D (cont.): Technician Records Visit 1 ---');
  const visit1Res = await request(
    `/api/jobs/${createdJob.id}/visits`,
    {
      method: 'POST',
      body: JSON.stringify({
        diagnosis: 'Drum bearing seized; drive belt snapped due to overload',
        workPerformed: 'Disassembled rear panel, removed shredded belt, inspected drum shaft',
        componentsReplaced: null,
        outcome: 'Diagnosis complete; new drum bearing and drive belt required',
        updateJobStatus: 'IN_PROGRESS',
      }),
    },
    raviAuth.cookie
  );

  if (visit1Res.status !== 201 || !visit1Res.data.success) {
    throw new Error(`Failed to record visit 1: ${JSON.stringify(visit1Res.data)}`);
  }
  console.log(`✓ Visit 1 recorded. Status updated to: IN_PROGRESS`);

  // Step 7b: Technician transitions job to WAITING_FOR_PARTS
  const partsWaitRes = await request(
    `/api/jobs/${createdJob.id}/status`,
    {
      method: 'POST',
      body: JSON.stringify({
        status: 'WAITING_FOR_PARTS',
        notes: 'Bearing 6205-2RS ordered from distributor. Waiting for delivery.',
      }),
    },
    raviAuth.cookie
  );
  if (!partsWaitRes.ok || !partsWaitRes.data.success) {
    throw new Error(`Failed to update to WAITING_FOR_PARTS: ${JSON.stringify(partsWaitRes.data)}`);
  }
  console.log(`✓ Job status transitioned to: WAITING_FOR_PARTS`);

  // Step 7c: Parts arrive, job resumed to IN_PROGRESS
  const resumeRes = await request(
    `/api/jobs/${createdJob.id}/status`,
    {
      method: 'POST',
      body: JSON.stringify({
        status: 'IN_PROGRESS',
        notes: 'Parts arrived at workshop. Scheduled follow-up installation visit.',
      }),
    },
    raviAuth.cookie
  );
  if (!resumeRes.ok || !resumeRes.data.success) {
    throw new Error(`Failed to resume to IN_PROGRESS: ${JSON.stringify(resumeRes.data)}`);
  }
  console.log(`✓ Parts arrived, job transitioned back to: IN_PROGRESS`);

  // Step 8: Technician Ravi records Visit 2 (Completion)
  console.log('\n--- Journey D (cont.): Technician Records Visit 2 & Completes Job ---');
  const visit2Res = await request(
    `/api/jobs/${createdJob.id}/visits`,
    {
      method: 'POST',
      body: JSON.stringify({
        diagnosis: 'New parts on-site and verified for installation',
        workPerformed: 'Pressed in new heavy-duty drum bearing, installed OEM drive belt, tested spin at 1200 RPM',
        componentsReplaced: 'OEM Heavy Duty Bearing 6205-2RS, Micro-V Drive Belt 5EPJ 1225',
        outcome: 'Repair completed successfully; zero vibration',
        updateJobStatus: 'COMPLETED',
      }),
    },
    raviAuth.cookie
  );

  if (visit2Res.status !== 201 || !visit2Res.data.success) {
    throw new Error(`Failed to record visit 2: ${JSON.stringify(visit2Res.data)}`);
  }
  console.log(`✓ Visit 2 recorded. Job finalized to: COMPLETED`);

  // Step 9: Staff reviews Customer History & ensures visit history persists after completion
  console.log('\n--- Journey E: Staff Reviews Customer History ---');
  const customerHistoryRes = await request(`/api/customers/${createdCustomer.id}`, {}, staffAuth.cookie);
  if (!customerHistoryRes.ok || !customerHistoryRes.data.success) {
    throw new Error(`Failed to fetch customer history: ${JSON.stringify(customerHistoryRes.data)}`);
  }
  const custHistory = customerHistoryRes.data.data;
  const targetJob = custHistory.repairJobs.find((j) => j.id === createdJob.id);

  if (!targetJob) {
    throw new Error('Target job missing from customer history.');
  }
  if (targetJob.status !== 'COMPLETED') {
    throw new Error(`Expected COMPLETED job status, got ${targetJob.status}`);
  }
  if (targetJob.visits.length !== 2) {
    throw new Error(`Expected 2 historical visits, got ${targetJob.visits.length}`);
  }

  console.log(`✓ Customer history verified:`);
  console.log(`  - Customer: ${custHistory.name}`);
  console.log(`  - Job: ${targetJob.jobNumber} (${targetJob.status})`);
  console.log(`  - Visits Preserved: ${targetJob.visits.length} visits found chronologically.`);
  console.log(`  - Visit 1 outcome: "${targetJob.visits[1].outcome}"`);
  console.log(`  - Visit 2 outcome: "${targetJob.visits[0].outcome}"`);
  console.log(`  - Components Replaced: "${targetJob.visits[0].componentsReplaced}"`);

  // Step 10: V1.1 Customer Partial Phone Search & Duplicate Check
  console.log('\n--- Journey F: V1.1 Customer Phone Search & Duplicate Prevention ---');
  const searchPhoneRes = await request('/api/customers?search=98888', {}, staffAuth.cookie);
  if (!searchPhoneRes.ok || searchPhoneRes.data.data.customers.length === 0) {
    throw new Error('Partial phone search for "98888" failed to find customer.');
  }
  console.log(`✓ Partial phone search for "98888" returned: ${searchPhoneRes.data.data.customers[0].name}`);

  const dupCheckRes = await request('/api/customers/check-phone?phone=98888 77777', {}, staffAuth.cookie);
  if (!dupCheckRes.ok || dupCheckRes.data.data.matches.length === 0) {
    throw new Error('Phone duplicate check failed to identify existing customer.');
  }
  console.log(`✓ Duplicate phone check identified: ${dupCheckRes.data.data.matches[0].name}`);

  // Step 11: V1.1 Draft Visit Workflow
  console.log('\n--- Journey G: V1.1 Draft Visit Workflow ---');
  // Create an active job assigned to Ravi for the draft visit workflow
  const activeJobRes = await request(
    '/api/jobs',
    {
      method: 'POST',
      body: JSON.stringify({
        customerId: createdCustomer.id,
        technicianId: raviAuth.user.id,
        applianceType: 'Microwave Oven',
        problemDescription: 'Magnetron intermittent buzzing test job.',
        status: 'IN_PROGRESS',
      }),
    },
    staffAuth.cookie
  );
  if (!activeJobRes.ok || !activeJobRes.data.success) {
    throw new Error(`Failed to create active job for draft visit test: ${JSON.stringify(activeJobRes.data)}`);
  }
  const activeJob = activeJobRes.data.data;

  const draftVisitRes = await request(
    `/api/jobs/${activeJob.id}/visits`,
    {
      method: 'POST',
      body: JSON.stringify({
        diagnosis: 'Draft diagnostic note: Checking motor voltage fluctuations',
        isDraft: true,
      }),
    },
    raviAuth.cookie
  );
  if (draftVisitRes.status !== 201 || !draftVisitRes.data.data.isDraft) {
    throw new Error(`Failed to create draft visit: ${JSON.stringify(draftVisitRes.data)}`);
  }
  const draftVisitId = draftVisitRes.data.data.id;
  console.log(`✓ Draft visit created successfully (ID: ${draftVisitId}, isDraft: true)`);

  // Complete the draft visit
  const completeDraftRes = await request(
    `/api/jobs/${activeJob.id}/visits/${draftVisitId}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        diagnosis: 'Motor voltage stable at 230V; harmonic filter checked',
        workPerformed: 'Calibrated voltage regulator and re-tightened terminal lugs',
        outcome: 'Routine post-repair check verified complete',
        isDraft: false,
      }),
    },
    raviAuth.cookie
  );
  if (!completeDraftRes.ok || completeDraftRes.data.data.isDraft !== false) {
    throw new Error(`Failed to complete draft visit: ${JSON.stringify(completeDraftRes.data)}`);
  }
  console.log(`✓ Draft visit successfully finalized into permanent history.`);

  // Step 12: V1.1 Follow-up Scheduling & Completion
  console.log('\n--- Journey H: V1.1 Follow-up Management ---');
  const followUpRes = await request(
    `/api/jobs/${activeJob.id}/follow-up`,
    {
      method: 'POST',
      body: JSON.stringify({
        followUpDate: new Date('2026-10-10T10:00:00Z').toISOString(),
        followUpCompleted: false,
        followUpNotes: 'Check with customer if microwave heats evenly',
      }),
    },
    staffAuth.cookie
  );
  if (!followUpRes.ok || !followUpRes.data.success) {
    throw new Error('Failed to set follow-up on job.');
  }
  console.log(`✓ Follow-up scheduled for 2026-10-10`);

  // Step 13: Operations Dashboard authoritative metrics
  console.log('\n--- Journey I: V1.1 Operations Dashboard Metrics ---');
  const dashRes = await request('/api/dashboard', {}, staffAuth.cookie);
  if (!dashRes.ok || !dashRes.data.success) {
    throw new Error('Failed to load operations dashboard data.');
  }
  const dash = dashRes.data.data;
  console.log(`✓ Operations Dashboard verified:`);
  console.log(`  - Today's Scheduled Visits: ${dash.todayScheduledJobs.length}`);
  console.log(`  - Requires Attention (Waiting for parts >3d): ${dash.requiresAttention.waitingForPartsOverdue.length}`);
  console.log(`  - Requires Attention (Overdue Follow-ups): ${dash.requiresAttention.overdueFollowUps.length}`);
  console.log(`  - Requires Attention (Unassigned Jobs): ${dash.requiresAttention.unassignedJobs.length}`);
  console.log(`  - Technician Workload count: ${dash.technicianWorkload.length} technicians`);

  console.log('\n====================================================');
  console.log('ALL CRITICAL USER JOURNEYS & SECURITY CHECKS PASSED!');
  console.log('====================================================\n');
}

runE2E().catch((err) => {
  console.error('\n❌ E2E Journey Failed:', err);
  process.exit(1);
});
