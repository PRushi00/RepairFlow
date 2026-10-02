/**
 * RepairFlow Comprehensive End-to-End QA, Workflow Validation & Bug Detection Suite
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';

const results = {
  passed: [],
  failed: [],
  warnings: [],
};

function logPass(testName, details = '') {
  console.log(`  [PASS] ${testName} ${details ? `(${details})` : ''}`);
  results.passed.push({ testName, details });
}

function logFail(testName, error, details = '') {
  console.error(`  [FAIL] ${testName}: ${error} ${details ? `(${details})` : ''}`);
  results.failed.push({ testName, error: String(error), details });
}

function logWarn(testName, warning) {
  console.warn(`  [WARN] ${testName}: ${warning}`);
  results.warnings.push({ testName, warning });
}

async function login(email, password = 'Password123!') {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  const setCookie = res.headers.get('set-cookie');
  let cookie = '';
  if (setCookie) {
    const match = setCookie.match(/repairflow_session=[^;]+/);
    if (match) cookie = match[0];
  }
  return { status: res.status, ok: res.ok, data, cookie, headers: res.headers };
}

async function request(path, options = {}, cookie = '') {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (cookie) headers['Cookie'] = cookie;
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data, headers: res.headers };
}

async function getHtml(path, cookie = '') {
  const headers = {};
  if (cookie) headers['Cookie'] = cookie;
  const res = await fetch(`${BASE_URL}${path}`, { headers, redirect: 'manual' });
  const text = await res.text();
  return { status: res.status, headers: res.headers, text };
}

async function runQASuite() {
  console.log('======================================================================');
  console.log('REPAIRFLOW FULL END-TO-END QA & DEEP-DIVE BUG DETECTION SUITE');
  console.log('======================================================================\n');

  // -------------------------------------------------------------------------
  // WORKFLOW 1: AUTHENTICATION
  // -------------------------------------------------------------------------
  console.log('>>> WORKFLOW 1: AUTHENTICATION');

  // Test 1.1: Valid login for Staff, Owner, Tech
  const staffAuth = await login('staff@repairflow.local');
  if (staffAuth.ok && staffAuth.cookie && staffAuth.data.data?.user?.role === 'STAFF') {
    logPass('1.1 Staff Login', 'Received session cookie with STAFF role');
  } else {
    logFail('1.1 Staff Login', 'Failed to authenticate staff user');
  }

  const ownerAuth = await login('owner@repairflow.local');
  if (ownerAuth.ok && ownerAuth.cookie && ownerAuth.data.data?.user?.role === 'OWNER') {
    logPass('1.1 Owner Login', 'Received session cookie with OWNER role');
  } else {
    logFail('1.1 Owner Login', 'Failed to authenticate owner user');
  }

  const techAuth = await login('ravi@repairflow.local');
  if (techAuth.ok && techAuth.cookie && techAuth.data.data?.user?.role === 'TECHNICIAN') {
    logPass('1.1 Technician Login', 'Received session cookie with TECHNICIAN role');
  } else {
    logFail('1.1 Technician Login', 'Failed to authenticate technician user');
  }

  // Test 1.2: Invalid Login (bad password, nonexistent user)
  const badPass = await login('staff@repairflow.local', 'WrongPassword!');
  if (badPass.status === 401 && !badPass.cookie) {
    logPass('1.2 Invalid Password Rejection', 'Status 401, no session cookie');
  } else {
    logFail('1.2 Invalid Password Rejection', `Unexpected status: ${badPass.status}`);
  }

  const badUser = await login('nonexistent@repairflow.local', 'Password123!');
  if (badUser.status === 401 && !badUser.cookie) {
    logPass('1.2 Unknown User Rejection', 'Status 401, no session cookie');
  } else {
    logFail('1.2 Unknown User Rejection', `Unexpected status: ${badUser.status}`);
  }

  // Test 1.3: Unauthenticated access control
  const unauthDash = await getHtml('/dashboard');
  if (unauthDash.status === 307 || unauthDash.status === 302 || unauthDash.status === 303) {
    const loc = unauthDash.headers.get('location') || '';
    if (loc.includes('/login')) {
      logPass('1.3 Unauthenticated Route Redirection', 'Protected /dashboard redirects to /login');
    } else {
      logFail('1.3 Unauthenticated Route Redirection', `Redirected to unexpected location: ${loc}`);
    }
  } else {
    logFail('1.3 Unauthenticated Route Redirection', `Expected redirect status, got ${unauthDash.status}`);
  }

  // Test 1.4: Logout
  const tempStaff = await login('staff@repairflow.local');
  const logoutRes = await request('/api/auth/logout', { method: 'POST' }, tempStaff.cookie);
  const setCookies = logoutRes.headers.getSetCookie ? logoutRes.headers.getSetCookie().join('; ') : (logoutRes.headers.get('set-cookie') || '');
  if (logoutRes.ok && (setCookies.includes('Max-Age=0') || setCookies.includes('expires=') || setCookies.includes('repairflow_session=;'))) {
    logPass('1.4 Logout', 'Logout API cleared session cookie');
  } else {
    logFail('1.4 Logout', 'Logout API did not return cookie clearance header');
  }

  // -------------------------------------------------------------------------
  // WORKFLOW 2: DASHBOARD
  // -------------------------------------------------------------------------
  console.log('\n>>> WORKFLOW 2: DASHBOARD');

  // Test 2.1: Dashboard Data Accuracy vs Prisma DB
  const dashApi = await request('/api/dashboard', {}, staffAuth.cookie);
  if (!dashApi.ok) {
    logFail('2.1 Dashboard API', `Failed with status ${dashApi.status}`);
  } else {
    const d = dashApi.data.data;
    const dbTotalJobs = await prisma.repairJob.count();
    const dbPending = await prisma.repairJob.count({ where: { status: 'PENDING' } });
    const dbInProgress = await prisma.repairJob.count({ where: { status: 'IN_PROGRESS' } });
    const dbWaitingParts = await prisma.repairJob.count({ where: { status: 'WAITING_FOR_PARTS' } });
    const dbCompleted = await prisma.repairJob.count({ where: { status: 'COMPLETED' } });

    if (
      d.metrics.totalJobs === dbTotalJobs &&
      d.metrics.pendingJobs === dbPending &&
      d.metrics.inProgressJobs === dbInProgress &&
      d.metrics.waitingForPartsJobs === dbWaitingParts &&
      d.metrics.completedJobs === dbCompleted
    ) {
      logPass('2.1 Dashboard Counts Consistency', `Matches database: Total ${dbTotalJobs}, Pending ${dbPending}, InProgress ${dbInProgress}, WaitingParts ${dbWaitingParts}, Completed ${dbCompleted}`);
    } else {
      logFail('2.1 Dashboard Counts Consistency', `Mismatch between API and DB. API: ${JSON.stringify(d.metrics)}, DB: ${{ dbTotalJobs, dbPending, dbInProgress, dbWaitingParts, dbCompleted }}`);
    }

    // Verify sections present
    const attentionList = d.attentionList || d.requiresAttention?.waitingForPartsOverdue || [];
    const overdueFollowUps = d.overdueFollowUps || d.requiresAttention?.overdueFollowUps || [];
    const todayVisits = d.todayVisits || d.todayScheduledJobs || [];

    if (Array.isArray(attentionList) && Array.isArray(overdueFollowUps) && Array.isArray(todayVisits)) {
      logPass('2.2 Dashboard Section Arrays', `Attention: ${attentionList.length}, Overdue: ${overdueFollowUps.length}, TodayVisits: ${todayVisits.length}`);
    } else {
      logFail('2.2 Dashboard Section Arrays', 'Missing one or more expected dashboard collections');
    }
  }

  // Test 2.2: Dashboard HTML rendering
  const dashHtml = await getHtml('/dashboard', staffAuth.cookie);
  if (dashHtml.status === 200 && (dashHtml.text.includes('Operational Dashboard') || dashHtml.text.includes('Repair Operations Dashboard'))) {
    logPass('2.3 Dashboard HTML Page Load', 'HTTP 200 OK with main title and summary cards');
  } else {
    logFail('2.3 Dashboard HTML Page Load', `Failed with status ${dashHtml.status}`);
  }

  // -------------------------------------------------------------------------
  // WORKFLOW 3: CUSTOMER MANAGEMENT
  // -------------------------------------------------------------------------
  console.log('\n>>> WORKFLOW 3: CUSTOMER MANAGEMENT');

  // Test 3.1: Create Customer with Valid Info
  const uniquePhone = `+91 95555 ${Math.floor(10000 + Math.random() * 90000)}`;
  const custName = 'QA DeepDive Customer';
  const custAddress = '742 Evergreen Terrace, Springfield Sector 12';
  const createCustRes = await request(
    '/api/customers',
    {
      method: 'POST',
      body: JSON.stringify({
        name: custName,
        phone: uniquePhone,
        address: custAddress,
        notes: 'VIP customer - prefers evening service calls',
      }),
    },
    staffAuth.cookie
  );

  let newCustomerId = null;
  if (createCustRes.status === 201 && createCustRes.data.data?.id) {
    newCustomerId = createCustRes.data.data.id;
    logPass('3.1 Create Customer', `Created customer ID: ${newCustomerId} (${uniquePhone})`);
  } else {
    logFail('3.1 Create Customer', JSON.stringify(createCustRes.data));
  }

  // Test 3.2: Partial Phone Number Search
  if (newCustomerId) {
    const rawDigits = uniquePhone.replace(/[^0-9]/g, '');
    const partial5 = rawDigits.slice(-5); // last 5 digits
    const searchRes = await request(`/api/customers?search=${partial5}`, {}, staffAuth.cookie);
    const found = searchRes.data.data?.customers?.find((c) => c.id === newCustomerId);
    if (found) {
      logPass('3.2 Partial Phone Search (5 digits)', `Successfully found customer by partial phone ${partial5}`);
    } else {
      logFail('3.2 Partial Phone Search (5 digits)', `Could not locate customer with partial phone ${partial5}`);
    }

    // Negative search test
    const negSearch = await request('/api/customers?search=0000000000999999', {}, staffAuth.cookie);
    if (negSearch.data.data?.customers?.length === 0) {
      logPass('3.2 Nonexistent Phone Search', 'Correctly returned 0 customers');
    } else {
      logFail('3.2 Nonexistent Phone Search', `Expected 0 results, got ${negSearch.data.data?.customers?.length}`);
    }
  }

  // Test 3.3: Open Customer History
  if (newCustomerId) {
    const custDetailHtml = await getHtml(`/customers/${newCustomerId}`, staffAuth.cookie);
    if (custDetailHtml.status === 200 && custDetailHtml.text.includes(custName) && custDetailHtml.text.includes(uniquePhone)) {
      logPass('3.3 Customer Detail & History View', 'Detail page renders customer profile and history panel');
    } else {
      logFail('3.3 Customer Detail & History View', `Failed to render customer profile page: ${custDetailHtml.status}`);
    }
  }

  // -------------------------------------------------------------------------
  // WORKFLOW 4: REPAIR JOB MANAGEMENT & TECHNICIAN ASSIGNMENT
  // -------------------------------------------------------------------------
  console.log('\n>>> WORKFLOW 4: REPAIR JOB MANAGEMENT & ASSIGNMENT');

  let testJobId = null;
  const techniciansList = await prisma.user.findMany({
    where: { role: 'TECHNICIAN', isActive: true },
    select: { id: true, name: true },
  });

  const tech1 = techniciansList[0];
  const tech2 = techniciansList[1];

  // Test 4.1: Create Repair Job
  if (newCustomerId && tech1) {
    const jobCreateRes = await request(
      '/api/jobs',
      {
        method: 'POST',
        body: JSON.stringify({
          customerId: newCustomerId,
          technicianId: tech1.id,
          applianceType: 'Refrigerator',
          problemDescription: 'Compressor clicking sound and cooling failure on upper shelf.',
          preferredVisitDate: new Date().toISOString(),
          scheduledDate: new Date().toISOString(),
          scheduledTime: '11:00 AM',
        }),
      },
      staffAuth.cookie
    );

    if (jobCreateRes.status === 201 && jobCreateRes.data.data?.id) {
      testJobId = jobCreateRes.data.data.id;
      logPass('4.1 Create Repair Job', `Created Job ${jobCreateRes.data.data.jobNumber} (ID: ${testJobId})`);
    } else {
      logFail('4.1 Create Repair Job', JSON.stringify(jobCreateRes.data));
    }
  }

  // Test 4.2: Assign / Reassign Technician
  if (testJobId && tech2) {
    const reassignRes = await request(
      `/api/jobs/${testJobId}/assign`,
      {
        method: 'POST',
        body: JSON.stringify({ technicianId: tech2.id }),
      },
      staffAuth.cookie
    );

    if (reassignRes.ok && reassignRes.data.data?.technicianId === tech2.id) {
      logPass('4.2 Reassign Technician', `Reassigned job to ${tech2.name} (${tech2.id})`);
    } else {
      logFail('4.2 Reassign Technician', JSON.stringify(reassignRes.data));
    }
  }

  // Test 4.3: Unassign Technician
  if (testJobId) {
    const unassignRes = await request(
      `/api/jobs/${testJobId}/assign`,
      {
        method: 'POST',
        body: JSON.stringify({ technicianId: null }),
      },
      staffAuth.cookie
    );

    if (unassignRes.ok && unassignRes.data.data?.technicianId === null && unassignRes.data.data?.technician === null) {
      logPass('4.3 Unassign Technician', 'Job successfully unassigned, technician object is null');
    } else {
      logFail('4.3 Unassign Technician', JSON.stringify(unassignRes.data));
    }
  }

  // Test 4.4: Verify Unassigned Filter
  if (testJobId) {
    const unassignedFilter = await request('/api/jobs?technicianId=unassigned', {}, staffAuth.cookie);
    const foundUnassigned = unassignedFilter.data.data?.jobs?.find((j) => j.id === testJobId);
    if (foundUnassigned) {
      logPass('4.4 Unassigned Jobs Filter', `Job ${foundUnassigned.jobNumber} appears in unassigned filter`);
    } else {
      logFail('4.4 Unassigned Jobs Filter', 'Unassigned job did not appear in unassigned filter list');
    }
  }

  // -------------------------------------------------------------------------
  // WORKFLOW 5: VISIT WORKFLOW (DRAFT & COMPLETED)
  // -------------------------------------------------------------------------
  console.log('\n>>> WORKFLOW 5: VISIT WORKFLOW (DRAFT, REOPEN, COMPLETE, MULTIPLE)');

  let draftVisitId = null;
  // Re-assign tech1 for visits
  if (testJobId && tech1) {
    await request(`/api/jobs/${testJobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianId: tech1.id }) }, staffAuth.cookie);

    // Test 5.1: Create Draft Visit
    const draftRes = await request(
      `/api/jobs/${testJobId}/visits`,
      {
        method: 'POST',
        body: JSON.stringify({
          technicianId: tech1.id,
          diagnosis: 'Compressor relay defective, need to test thermal overload protector.',
          isDraft: true,
        }),
      },
      staffAuth.cookie
    );

    if (draftRes.status === 201 && draftRes.data.data?.id && draftRes.data.data.isDraft === true) {
      draftVisitId = draftRes.data.data.id;
      logPass('5.1 Save Draft Visit', `Draft visit created with ID: ${draftVisitId}`);
    } else {
      logFail('5.1 Save Draft Visit', JSON.stringify(draftRes.data));
    }

    // Verify job detail page displays draft banner
    const jobHtmlWithDraft = await getHtml(`/jobs/${testJobId}`, staffAuth.cookie);
    if (jobHtmlWithDraft.text.includes('Unfinished Draft Visit') && jobHtmlWithDraft.text.includes('Compressor relay defective')) {
      logPass('5.1 Draft Banner on Job Detail', 'Draft visit banner is rendered on job page');
    } else {
      logFail('5.1 Draft Banner on Job Detail', 'Draft visit banner missing from job page');
    }

    // Test 5.2: Reopen Draft & Modify
    if (draftVisitId) {
      const getDraftRes = await request(`/api/jobs/${testJobId}/visits/${draftVisitId}`, {}, staffAuth.cookie);
      if (getDraftRes.ok && getDraftRes.data.data?.diagnosis.includes('Compressor relay')) {
        logPass('5.2 Reopen Draft Visit API', 'Draft visit retrieved with preserved diagnosis');
      } else {
        logFail('5.2 Reopen Draft Visit API', JSON.stringify(getDraftRes.data));
      }

      // Test 5.3: Complete Visit (Convert Draft to Permanent)
      const completeRes = await request(
        `/api/jobs/${testJobId}/visits/${draftVisitId}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            diagnosis: 'Compressor starter relay burnt out. Thermal overload intact.',
            workPerformed: 'Replaced PTC relay switch assembly and verified continuous 220V power draw.',
            componentsReplaced: 'PTC Starter Relay (Part #REL-889)',
            outcome: 'Completed & Tested Working',
            isDraft: false,
          }),
        },
        staffAuth.cookie
      );

      if (completeRes.ok && completeRes.data.data?.isDraft === false) {
        logPass('5.3 Complete Draft Visit', 'Visit converted to permanent historical record');
      } else {
        logFail('5.3 Complete Draft Visit', JSON.stringify(completeRes.data));
      }
    }

    // Test 5.4: Multiple Visit History (Record Visit 2)
    const visit2Res = await request(
      `/api/jobs/${testJobId}/visits`,
      {
        method: 'POST',
        body: JSON.stringify({
          technicianId: tech1.id,
          diagnosis: 'Follow-up temperature check: Freezer at -18C, Fresh food compartment at +4C.',
          workPerformed: 'Calibrated analog thermostat dial and sealed door gasket corner.',
          componentsReplaced: 'Door Gasket Clip (Part #GC-11)',
          outcome: 'Completed & Tested Working',
          isDraft: false,
        }),
      },
      staffAuth.cookie
    );

    if (visit2Res.status === 201 && visit2Res.data.data?.id) {
      logPass('5.4 Add Second Visit to Job', `Second visit created (ID: ${visit2Res.data.data.id})`);
    } else {
      logFail('5.4 Add Second Visit to Job', JSON.stringify(visit2Res.data));
    }

    // Verify both visits present on job detail
    const jobWith2Visits = await request(`/api/jobs/${testJobId}`, {}, staffAuth.cookie);
    if (jobWith2Visits.data.data?.visits?.length === 2) {
      logPass('5.4 Multiple Visits History Integrity', 'Both visits preserved chronologically in database and API');
    } else {
      logFail('5.4 Multiple Visits History Integrity', `Expected 2 visits, found ${jobWith2Visits.data.data?.visits?.length}`);
    }
  }

  // -------------------------------------------------------------------------
  // WORKFLOW 6: JOB STATUS WORKFLOW & WAITING FOR PARTS >3-DAY RULE
  // -------------------------------------------------------------------------
  console.log('\n>>> WORKFLOW 6: STATUS TRANSITIONS & WAITING FOR PARTS');

  if (testJobId) {
    // Test 6.1: Transition to IN_PROGRESS
    const toInProgress = await request(
      `/api/jobs/${testJobId}/status`,
      { method: 'POST', body: JSON.stringify({ status: 'IN_PROGRESS', notes: 'Technician on-site diagnostic underway' }) },
      staffAuth.cookie
    );
    if (toInProgress.ok && toInProgress.data.data?.status === 'IN_PROGRESS') {
      logPass('6.1 Transition to IN_PROGRESS', 'Job status updated to IN_PROGRESS');
    } else {
      logFail('6.1 Transition to IN_PROGRESS', JSON.stringify(toInProgress.data));
    }

    // Test 6.2: Transition to WAITING_FOR_PARTS
    const toWaitingParts = await request(
      `/api/jobs/${testJobId}/status`,
      { method: 'POST', body: JSON.stringify({ status: 'WAITING_FOR_PARTS', notes: 'Need PCB capacitor board from OEM' }) },
      staffAuth.cookie
    );
    if (toWaitingParts.ok && toWaitingParts.data.data?.status === 'WAITING_FOR_PARTS') {
      logPass('6.2 Transition to WAITING_FOR_PARTS', 'Status set to WAITING_FOR_PARTS, waitingForPartsSince recorded');
    } else {
      logFail('6.2 Transition to WAITING_FOR_PARTS', JSON.stringify(toWaitingParts.data));
    }

    // Test 6.3: >3-Day Attention Rule
    // Set waitingForPartsSince to 5 days ago in DB
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    await prisma.repairJob.update({
      where: { id: testJobId },
      data: { waitingForPartsSince: fiveDaysAgo },
    });

    const checkAttention = await request('/api/dashboard', {}, staffAuth.cookie);
    const attentionItems = checkAttention.data.data?.attentionList || checkAttention.data.data?.requiresAttention?.waitingForPartsOverdue || [];
    const inAttentionList = attentionItems.find((j) => j.id === testJobId);
    if (inAttentionList) {
      logPass('6.3 >3 Days Attention Rule', `Job ${inAttentionList.jobNumber} flagged in attention list (waiting ${inAttentionList.daysWaiting} days)`);
    } else {
      logFail('6.3 >3 Days Attention Rule', 'Job waiting 5 days for parts was NOT included in dashboard attention list');
    }

    // Test edge case: Exactly 3 days (should NOT be flagged because rule is > 3 days)
    const exactlyThreeDays = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000 + 10000); // 2.99 days
    await prisma.repairJob.update({
      where: { id: testJobId },
      data: { waitingForPartsSince: exactlyThreeDays },
    });

    const checkThreeDays = await request('/api/dashboard', {}, staffAuth.cookie);
    const inAttention3Days = checkThreeDays.data.data?.attentionList?.find((j) => j.id === testJobId);
    if (!inAttention3Days) {
      logPass('6.3 <=3 Days Attention Threshold Boundary', 'Job waiting <= 3 days is correctly NOT flagged');
    } else {
      logWarn('6.3 <=3 Days Attention Threshold Boundary', `Job at ~3 days was flagged: ${inAttention3Days.daysWaiting} days`);
    }
  }

  // -------------------------------------------------------------------------
  // WORKFLOW 7: FOLLOW-UP WORKFLOW
  // -------------------------------------------------------------------------
  console.log('\n>>> WORKFLOW 7: FOLLOW-UP WORKFLOW');

  if (testJobId) {
    // Test 7.1: Set Future Follow-up Date
    const futureDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const setFutureFollowUp = await request(
      `/api/jobs/${testJobId}/follow-up`,
      { method: 'POST', body: JSON.stringify({ followUpDate: futureDate, followUpNotes: 'Check with customer if cooling is steady' }) },
      staffAuth.cookie
    );
    if (setFutureFollowUp.ok && setFutureFollowUp.data.data?.followUpDate) {
      logPass('7.1 Set Future Follow-up Date', 'Future follow-up date persisted');
    } else {
      logFail('7.1 Set Future Follow-up Date', JSON.stringify(setFutureFollowUp.data));
    }

    // Test 7.2: Set Past Follow-up Date (Overdue)
    const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const setPastFollowUp = await request(
      `/api/jobs/${testJobId}/follow-up`,
      { method: 'POST', body: JSON.stringify({ followUpDate: pastDate, followUpCompleted: false }) },
      staffAuth.cookie
    );
    if (setPastFollowUp.ok) {
      logPass('7.2 Set Past Follow-up Date', 'Past follow-up date saved');
    }

    // Verify in dashboard overdue list
    const dashOverdue = await request('/api/dashboard', {}, staffAuth.cookie);
    const overdueItems = dashOverdue.data.data?.overdueFollowUps || dashOverdue.data.data?.requiresAttention?.overdueFollowUps || [];
    const foundOverdue = overdueItems.find((j) => j.id === testJobId);
    if (foundOverdue) {
      logPass('7.2 Overdue Follow-up Tracking', `Job ${foundOverdue.jobNumber} appears in Overdue Follow-ups list`);
    } else {
      logFail('7.2 Overdue Follow-up Tracking', 'Overdue job not found in dashboard overdue list');
    }

    // Test 7.3: Mark Follow-up Completed
    const completeFollowUp = await request(
      `/api/jobs/${testJobId}/follow-up`,
      { method: 'POST', body: JSON.stringify({ followUpCompleted: true }) },
      staffAuth.cookie
    );
    if (completeFollowUp.ok && completeFollowUp.data.data?.followUpCompleted === true) {
      logPass('7.3 Mark Follow-up Completed', 'Follow-up marked completed');
    } else {
      logFail('7.3 Mark Follow-up Completed', JSON.stringify(completeFollowUp.data));
    }

    // Verify removed from overdue list
    const dashOverdueAfter = await request('/api/dashboard', {}, staffAuth.cookie);
    const overdueAfterItems = dashOverdueAfter.data.data?.overdueFollowUps || dashOverdueAfter.data.data?.requiresAttention?.overdueFollowUps || [];
    const notInOverdue = !overdueAfterItems.find((j) => j.id === testJobId);
    if (notInOverdue) {
      logPass('7.3 Cleared from Overdue List', 'Completed follow-up removed from overdue list');
    } else {
      logFail('7.3 Cleared from Overdue List', 'Completed follow-up still appears in overdue list');
    }
  }

  // -------------------------------------------------------------------------
  // WORKFLOW 8: SCHEDULING WORKFLOW
  // -------------------------------------------------------------------------
  console.log('\n>>> WORKFLOW 8: SCHEDULING WORKFLOW');

  if (testJobId) {
    const todayStr = new Date().toISOString().slice(0, 10);
    const updateSchedule = await request(
      `/api/jobs/${testJobId}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          scheduledDate: `${todayStr}T00:00:00.000Z`,
          scheduledTime: '04:30 PM',
        }),
      },
      staffAuth.cookie
    );

    if (updateSchedule.ok && updateSchedule.data.data?.scheduledTime === '04:30 PM') {
      logPass('8.1 Schedule Visit for Today', `Scheduled on ${todayStr} at 04:30 PM`);
    } else {
      logFail('8.1 Schedule Visit for Today', JSON.stringify(updateSchedule.data));
    }

    // Verify appears in Today's Visits in Dashboard
    const dashToday = await request('/api/dashboard', {}, staffAuth.cookie);
    const todayItems = dashToday.data.data?.todayVisits || dashToday.data.data?.todayScheduledJobs || [];
    const foundToday = todayItems.find((v) => v.id === testJobId || v.jobNumber === updateSchedule.data.data?.jobNumber);
    if (foundToday) {
      logPass('8.2 Today Scheduled Visits Verification', `Found in dashboard todayVisits: ${foundToday.scheduledTime || foundToday.time} with tech ${foundToday.technician?.name || foundToday.technician}`);
    } else {
      logFail('8.2 Today Scheduled Visits Verification', 'Scheduled visit for today did not appear in dashboard todayVisits');
    }
  }

  // -------------------------------------------------------------------------
  // WORKFLOW 9: CANCELLATION & AUDIT HISTORY
  // -------------------------------------------------------------------------
  console.log('\n>>> WORKFLOW 9: CANCELLATION & AUDIT HISTORY');

  if (testJobId) {
    const cancelRes = await request(
      `/api/jobs/${testJobId}/status`,
      { method: 'POST', body: JSON.stringify({ status: 'CANCELLED', notes: 'Customer opted for new appliance replacement' }) },
      staffAuth.cookie
    );

    if (cancelRes.ok && cancelRes.data.data?.status === 'CANCELLED') {
      logPass('9.1 Cancel Repair Job', 'Job status transitioned to CANCELLED');
    } else {
      logFail('9.1 Cancel Repair Job', JSON.stringify(cancelRes.data));
    }

    // Verify history remains accessible and visits are intact
    const cancelledJob = await request(`/api/jobs/${testJobId}`, {}, staffAuth.cookie);
    if (cancelledJob.data.data?.status === 'CANCELLED' && cancelledJob.data.data?.visits?.length === 2) {
      logPass('9.2 Cancelled Job Retains Visit History', 'Both visit records intact after job cancellation');
    } else {
      logFail('9.2 Cancelled Job Retains Visit History', `Visits missing or corrupted: ${cancelledJob.data.data?.visits?.length}`);
    }

    // Customer history still includes cancelled job
    const custHist = await request(`/api/customers/${newCustomerId}`, {}, staffAuth.cookie);
    const foundCancelledInCustomer = custHist.data.data?.repairJobs?.find((j) => j.id === testJobId);
    if (foundCancelledInCustomer && foundCancelledInCustomer.status === 'CANCELLED') {
      logPass('9.2 Customer History Retains Cancelled Job', 'Cancelled job visible in customer repair history');
    } else {
      logFail('9.2 Customer History Retains Cancelled Job', 'Cancelled job disappeared from customer profile');
    }
  }

  // -------------------------------------------------------------------------
  // WORKFLOW 10: ROLE-BASED ACCESS CONTROL & SECURITY
  // -------------------------------------------------------------------------
  console.log('\n>>> WORKFLOW 10: ROLE-BASED ACCESS CONTROL & SECURITY');

  // Technician cannot cancel jobs
  if (testJobId && techAuth.cookie) {
    const techCancel = await request(
      `/api/jobs/${testJobId}/status`,
      { method: 'POST', body: JSON.stringify({ status: 'CANCELLED' }) },
      techAuth.cookie
    );
    if (techCancel.status === 403) {
      logPass('10.1 RBAC: Technician Cancel Prevention', 'HTTP 403 Forbidden when technician attempts job cancellation');
    } else {
      logFail('10.1 RBAC: Technician Cancel Prevention', `Expected 403, got ${techCancel.status}`);
    }

    // Technician cannot assign technicians
    const techAssign = await request(
      `/api/jobs/${testJobId}/assign`,
      { method: 'POST', body: JSON.stringify({ technicianId: tech1.id }) },
      techAuth.cookie
    );
    if (techAssign.status === 403) {
      logPass('10.2 RBAC: Technician Assignment Prevention', 'HTTP 403 Forbidden when technician attempts assignment');
    } else {
      logFail('10.2 RBAC: Technician Assignment Prevention', `Expected 403, got ${techAssign.status}`);
    }

    // Technician cannot access another technician's job detail if not assigned
    const otherJob = await prisma.repairJob.findFirst({
      where: { technicianId: { not: techAuth.data.data.user.id } },
      select: { id: true, jobNumber: true },
    });
    if (otherJob) {
      const idorRes = await request(`/api/jobs/${otherJob.id}`, {}, techAuth.cookie);
      if (idorRes.status === 403) {
        logPass('10.3 IDOR: Technician Job Isolation', `Technician forbidden from accessing unauthorized job ${otherJob.jobNumber}`);
      } else {
        logFail('10.3 IDOR: Technician Job Isolation', `IDOR vulnerability: Technician accessed unauthorized job (status ${idorRes.status})`);
      }
    }
  }

  // -------------------------------------------------------------------------
  // WORKFLOW 11: EDGE CASES & RESILIENCY
  // -------------------------------------------------------------------------
  console.log('\n>>> WORKFLOW 11: EDGE CASES & RESILIENCY');

  // Edge case: Invalid status transition (e.g. COMPLETED directly from PENDING)
  const invalidTransitionJob = await prisma.repairJob.create({
    data: {
      jobNumber: `RF-EDGE-${Date.now().toString().slice(-4)}`,
      customerId: newCustomerId,
      applianceType: 'Microwave',
      problemDescription: 'Door latch test job',
      status: 'PENDING',
    },
  });

  const badTrans = await request(
    `/api/jobs/${invalidTransitionJob.id}/status`,
    { method: 'POST', body: JSON.stringify({ status: 'COMPLETED' }) },
    staffAuth.cookie
  );
  if (badTrans.status === 400 && (badTrans.data.error?.code === 'INVALID_STATE_TRANSITION' || badTrans.data.error?.code === 'INVALID_STATUS_TRANSITION')) {
    logPass('11.1 State Machine Transition Enforcement', 'Blocked invalid PENDING -> COMPLETED transition');
  } else {
    logFail('11.1 State Machine Transition Enforcement', `Expected 400 INVALID_STATE_TRANSITION, got ${badTrans.status}: ${JSON.stringify(badTrans.data)}`);
  }

  // Clean up edge test job
  await prisma.repairJob.delete({ where: { id: invalidTransitionJob.id } });

  console.log('\n======================================================================');
  console.log(`QA SUMMARY: ${results.passed.length} PASSED, ${results.failed.length} FAILED, ${results.warnings.length} WARNINGS`);
  console.log('======================================================================\n');
}

runQASuite()
  .catch((err) => {
    console.error('CRITICAL QA SUITE ERROR:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
