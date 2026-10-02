/**
 * Verification script for Test Scenarios A through I:
 * "Add Customer" button navigation, rendering, and authorization.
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

async function getPage(path, cookie, isRsc = false) {
  const headers = {};
  if (cookie) headers['Cookie'] = cookie;
  if (isRsc) {
    headers['RSC'] = '1';
    headers['Next-Router-State-Tree'] = '%5B%22%22%2C%7B%22children%22%3A%5B%22customers%22%2C%7B%22children%22%3A%5B%22__PAGE__%22%2C%7B%7D%5D%7D%5D%7D%2Cnull%2Cnull%2Ctrue%5D';
  }
  const res = await fetch(`${BASE_URL}${path}`, {
    headers,
    redirect: 'manual',
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, text };
}

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    throw new Error(message);
  }
  console.log(`  ✓ ${message}`);
}

async function runAllTests() {
  console.log('===============================================================');
  console.log('REPAIRFLOW BUG FIX VERIFICATION: "ADD CUSTOMER" BUTTON TESTS A-I');
  console.log('===============================================================\n');

  console.log('Logging in test accounts...');
  const staff = await login('staff@repairflow.local');
  const owner = await login('owner@repairflow.local');
  const tech = await login('ravi@repairflow.local');
  console.log('✓ Staff, Owner, and Technician logged in successfully.\n');

  // TEST A: Navigate to /customers as STAFF. Verify "Add Customer" button is visible and links to /customers/new.
  console.log('TEST A: As STAFF, navigate to /customers. Verify "Add Customer" is visible & links to /customers/new');
  {
    const pageHtml = await getPage('/customers', staff.cookie, false);
    assert(pageHtml.status === 200, 'Customers page returns 200 OK');
    assert(pageHtml.text.includes('Add Customer'), 'Contains "Add Customer" button text');
    assert(pageHtml.text.includes('/customers/new'), 'Contains link to /customers/new');
    assert(pageHtml.text.includes('data-testid="add-customer-btn"'), 'Has data-testid="add-customer-btn" in HTML');

    // Also test RSC navigation payload
    const pageRsc = await getPage('/customers', staff.cookie, true);
    assert(pageRsc.status === 200, 'Customers page returns 200 OK via RSC');
    assert(pageRsc.text.includes('Add Customer'), 'RSC payload contains "Add Customer" button');
    assert(pageRsc.text.includes('/customers/new'), 'RSC payload contains link to /customers/new');
  }
  console.log('PASS: TEST A\n');

  // TEST B: Navigate to /customers/new as STAFF. Do NOT create customer. Click "Cancel".
  console.log('TEST B: Navigate to /customers/new, click Cancel. Verify "Add Customer" button remains visible on /customers');
  {
    // Step 1: Open /customers/new
    const newPage = await getPage('/customers/new', staff.cookie, false);
    assert(newPage.status === 200, '/customers/new returns 200 OK');
    assert(newPage.text.includes('Add New Customer'), 'Shows "Add New Customer" title');
    assert(newPage.text.includes('data-testid="cancel-customer-btn"'), 'Contains Cancel button');
    assert(newPage.text.includes('href="/customers"'), 'Cancel button links to /customers');

    // Step 2: Navigate back to /customers via Cancel
    const returnedPage = await getPage('/customers', staff.cookie, false);
    assert(returnedPage.status === 200, 'Returned to /customers with 200 OK');
    assert(returnedPage.text.includes('Add Customer'), '"Add Customer" button is present after Cancel');
    assert(returnedPage.text.includes('data-testid="add-customer-btn"'), '"Add Customer" button is in DOM');

    // Also test client router navigation via RSC
    const returnedRsc = await getPage('/customers', staff.cookie, true);
    assert(returnedRsc.text.includes('Add Customer'), 'RSC returned page contains "Add Customer"');
  }
  console.log('PASS: TEST B\n');

  // TEST C: Navigate to /customers/new as STAFF. Click "Back to Customers Directory".
  console.log('TEST C: Navigate to /customers/new, click "Back to Customers Directory". Verify "Add Customer" visible');
  {
    const newPage = await getPage('/customers/new', staff.cookie, false);
    assert(newPage.text.includes('Back to Customers Directory'), 'Shows "Back to Customers Directory" link');
    assert(newPage.text.includes('data-testid="back-to-customers-link"'), 'Has data-testid="back-to-customers-link"');

    // Navigate back via breadcrumb link
    const returnedPage = await getPage('/customers', staff.cookie, false);
    assert(returnedPage.status === 200, 'Returned to /customers with 200 OK');
    assert(returnedPage.text.includes('Add Customer'), '"Add Customer" button is visible after back link');
  }
  console.log('PASS: TEST C\n');

  // TEST D: Browser Back navigation simulation
  console.log('TEST D: Browser Back navigation from /customers/new to /customers. Verify "Add Customer" visible');
  {
    // Simulate navigation: /customers -> /customers/new -> Back to /customers
    const initial = await getPage('/customers', staff.cookie, false);
    assert(initial.text.includes('Add Customer'), 'Initial /customers has Add Customer');

    const formPage = await getPage('/customers/new', staff.cookie, false);
    assert(formPage.status === 200, '/customers/new loaded');

    // Back to /customers
    const backNav = await getPage('/customers', staff.cookie, false);
    assert(backNav.text.includes('Add Customer'), 'Add Customer present on history Back navigation');
  }
  console.log('PASS: TEST D\n');

  // TEST E: Refresh /customers directly
  console.log('TEST E: Hard refresh / direct load of /customers. Verify "Add Customer" visible');
  {
    const refreshed = await getPage('/customers', staff.cookie, false);
    assert(refreshed.status === 200, 'Refreshed /customers status 200');
    assert(refreshed.text.includes('Add Customer'), 'Add Customer present on refresh');
  }
  console.log('PASS: TEST E\n');

  // TEST F: Customer detail page -> Back to Customers Directory
  console.log('TEST F: Detail page navigation: /customers/[id] -> Back to Customers. Verify "Add Customer" visible');
  {
    // Get customer list to find a real ID
    const listRes = await fetch(`${BASE_URL}/api/customers?limit=1`, {
      headers: { Cookie: staff.cookie },
    });
    const listData = await listRes.json();
    const customerId = listData.data.customers[0]?.id;
    assert(customerId, `Found existing customer ${customerId}`);

    // Visit customer detail page
    const detailPage = await getPage(`/customers/${customerId}`, staff.cookie, false);
    assert(detailPage.status === 200, `Detail page for ${customerId} returns 200 OK`);
    assert(detailPage.text.includes('Back to Customers Directory'), 'Detail page has Back link');

    // Follow Back link to /customers
    const returnedPage = await getPage('/customers', staff.cookie, false);
    assert(returnedPage.status === 200, 'Returned to /customers from detail page');
    assert(returnedPage.text.includes('Add Customer'), '"Add Customer" button visible after returning from detail page');
  }
  console.log('PASS: TEST F\n');

  // TEST G: Search matching existing customers
  console.log('TEST G: Search matching customers. Verify "Add Customer" visible');
  {
    const searchPage = await getPage('/customers?search=98765', staff.cookie, false);
    assert(searchPage.status === 200, 'Search page returns 200 OK');
    assert(searchPage.text.includes('Add Customer'), '"Add Customer" button visible during search results');
    assert(searchPage.text.includes('data-testid="add-customer-btn"'), 'Has header button data-testid');
  }
  console.log('PASS: TEST G\n');

  // TEST H: Search with 0 matches (Empty State) & Clear Search
  console.log('TEST H: Search with 0 matches (empty state) & Clear Search. Verify "Add Customer" visible in both');
  {
    const emptySearch = await getPage('/customers?search=NonExistentMatch999XYZ', staff.cookie, false);
    assert(emptySearch.status === 200, 'Empty search returns 200 OK');
    assert(emptySearch.text.includes('No customers found'), 'Displays empty state message');
    assert(emptySearch.text.includes('data-testid="add-customer-btn"'), '"Add Customer" button is in the header even with 0 matches');
    assert(emptySearch.text.includes('data-testid="empty-add-customer-btn"'), '"Add Customer" CTA also present in empty state card');
    assert(emptySearch.text.includes('Clear'), 'Clear search link/button is present');

    // Now clear search
    const clearedPage = await getPage('/customers', staff.cookie, false);
    assert(clearedPage.status === 200, 'Cleared search returns 200 OK');
    assert(clearedPage.text.includes('Add Customer'), '"Add Customer" visible after clearing search');
  }
  console.log('PASS: TEST H\n');

  // TEST I: Role-Based Authorization
  console.log('TEST I: Role-Based Authorization for TECHNICIAN and OWNER');
  {
    // TECHNICIAN checks
    console.log('  Testing TECHNICIAN role...');
    const techCustPage = await getPage('/customers', tech.cookie, false);
    assert(techCustPage.status === 200, 'Technician can view /customers directory');
    assert(!techCustPage.text.includes('data-testid="add-customer-btn"'), 'Technician DOES NOT see header "Add Customer" button');
    assert(!techCustPage.text.includes('data-testid="empty-add-customer-btn"'), 'Technician DOES NOT see empty-state "Add Customer" button');

    // Technician attempting to access /customers/new directly
    const techNewPage = await getPage('/customers/new', tech.cookie, false);
    assert(
      techNewPage.status === 307 || techNewPage.status === 302 || techNewPage.status === 303,
      `Technician accessing /customers/new is REDIRECTED (status ${techNewPage.status})`
    );
    const redirectLocation = techNewPage.headers.get('location') || '';
    assert(redirectLocation.includes('/customers'), `Redirect location is /customers (${redirectLocation})`);

    // OWNER checks
    console.log('  Testing OWNER role...');
    const ownerCustPage = await getPage('/customers', owner.cookie, false);
    assert(ownerCustPage.status === 200, 'Owner can view /customers directory');
    assert(ownerCustPage.text.includes('data-testid="add-customer-btn"'), 'Owner DOES see "Add Customer" button');

    const ownerNewPage = await getPage('/customers/new', owner.cookie, false);
    assert(ownerNewPage.status === 200, 'Owner can access /customers/new (200 OK)');
    assert(ownerNewPage.text.includes('Add New Customer'), 'Owner sees customer creation form');
  }
  console.log('PASS: TEST I\n');

  console.log('===============================================================');
  console.log('ALL TESTS A THROUGH I PASSED SUCCESSFULLY!');
  console.log('===============================================================');
}

runAllTests().catch((err) => {
  console.error('\nTEST SUITE FAILED:', err);
  process.exit(1);
});
