import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import prisma from '@/lib/prisma';
import { createCustomer, getCustomerById, listCustomers, updateCustomer } from '@/services/customer-service';
import { createJob, getJobById, assignTechnician, transitionJobStatus } from '@/services/job-service';
import { createVisit, listVisitsByJob } from '@/services/visit-service';
import { getDashboardData } from '@/services/dashboard-service';
import { JobStatus, Role } from '@prisma/client';

describe('Integration Services (PostgreSQL & Prisma)', () => {
  let staffUser: any;
  let techUser: any;
  let testCustomer: any;

  beforeAll(async () => {
    // Lookup seeded users for test context
    staffUser = await prisma.user.findUnique({ where: { email: 'staff@repairflow.local' } });
    techUser = await prisma.user.findUnique({ where: { email: 'ravi@repairflow.local' } });

    expect(staffUser).toBeDefined();
    expect(techUser).toBeDefined();
  });

  it('creates and retrieves a customer with accurate counts', async () => {
    const customer = await createCustomer({
      name: 'Integration Test Customer',
      phone: '+91 99999 88888',
      address: '77 Residency Road, Bangalore',
      notes: 'Test customer notes',
    });

    expect(customer.id).toBeDefined();
    expect(customer.name).toBe('Integration Test Customer');

    testCustomer = customer;

    const retrieved = await getCustomerById(customer.id);
    expect(retrieved.id).toBe(customer.id);
    expect(retrieved.repairJobs).toHaveLength(0);

    const listRes = await listCustomers({ search: 'Integration Test' });
    expect(listRes.customers.some((c) => c.id === customer.id)).toBe(true);
  });

  it('updates customer details successfully', async () => {
    const updated = await updateCustomer(testCustomer.id, {
      name: 'Integration Test Customer (Updated)',
      notes: 'Updated preferences',
    });

    expect(updated.name).toBe('Integration Test Customer (Updated)');
    expect(updated.notes).toBe('Updated preferences');
  });

  it('creates a repair job and auto-generates sequential job number', async () => {
    const job = await createJob({
      customerId: testCustomer.id,
      applianceType: 'Refrigerator',
      problemDescription: 'Compressor not starting, click sound heard every 2 minutes.',
      status: JobStatus.PENDING,
      notes: 'Initial intake note',
    });

    expect(job.id).toBeDefined();
    expect(job.jobNumber).toMatch(/^RF-\d+$/);
    expect(job.status).toBe(JobStatus.PENDING);
    expect(job.technicianId).toBeNull();
  });

  it('assigns a technician and transitions status to SCHEDULED', async () => {
    const job = await createJob({
      customerId: testCustomer.id,
      applianceType: 'Washing Machine',
      problemDescription: 'Water inlet valve continuous dripping.',
      status: JobStatus.PENDING,
    });

    const assigned = await assignTechnician(
      job.id,
      { technicianId: techUser.id },
      staffUser
    );

    expect(assigned.technicianId).toBe(techUser.id);
    expect(assigned.status).toBe(JobStatus.SCHEDULED);
  });

  it('records chronological visits and preserves history after job completion', async () => {
    // 1. Create Job and assign
    const job = await createJob({
      customerId: testCustomer.id,
      applianceType: 'Air Conditioner',
      problemDescription: 'AC not blowing cold air.',
      technicianId: techUser.id,
      status: JobStatus.SCHEDULED,
    });

    // 2. Technician performs Visit 1 (Diagnosis)
    const visit1 = await createVisit(
      {
        repairJobId: job.id,
        diagnosis: 'Capacitor 45uF blown; compressor unable to start',
        workPerformed: 'Tested capacitor capacitance (0uF). Disconnected old part.',
        componentsReplaced: null,
        outcome: 'Diagnosis confirmed; parts to be sourced',
        updateJobStatus: JobStatus.IN_PROGRESS,
      },
      techUser
    );

    expect(visit1.id).toBeDefined();
    expect(visit1.technicianId).toBe(techUser.id);

    // Verify job transitioned to IN_PROGRESS
    let updatedJob = await getJobById(job.id);
    expect(updatedJob.status).toBe(JobStatus.IN_PROGRESS);

    // 3. Technician performs Visit 2 (Parts replacement & completion)
    const visit2 = await createVisit(
      {
        repairJobId: job.id,
        diagnosis: 'Capacitor replacement ready',
        workPerformed: 'Installed new 45uF dual-run capacitor, checked amp draw (5.8A normal)',
        componentsReplaced: 'OEM Dual Run Capacitor 45+5uF 440VAC',
        outcome: 'Repair completed and cooling verified',
        updateJobStatus: JobStatus.COMPLETED,
      },
      techUser
    );

    expect(visit2.id).toBeDefined();

    // 4. Verify job is now COMPLETED
    updatedJob = await getJobById(job.id);
    expect(updatedJob.status).toBe(JobStatus.COMPLETED);

    // 5. CRITICAL CHECK: Visit history remains intact after job completion!
    const visits = await listVisitsByJob(job.id);
    expect(visits).toHaveLength(2);
    expect(visits[0].id).toBe(visit2.id); // Latest first
    expect(visits[1].id).toBe(visit1.id);
    expect(visits[0].componentsReplaced).toBe('OEM Dual Run Capacitor 45+5uF 440VAC');
    expect(visits[1].componentsReplaced).toBeNull();

    // 6. Verify Customer detail shows full history
    const customerWithHistory = await getCustomerById(testCustomer.id);
    const historyJob = customerWithHistory.repairJobs.find((j) => j.id === job.id);
    expect(historyJob).toBeDefined();
    expect(historyJob?.status).toBe(JobStatus.COMPLETED);
    expect(historyJob?.visits).toHaveLength(2);
  });

  it('aggregates authoritative dashboard metrics accurately from the database', async () => {
    const dashboard = await getDashboardData(staffUser);

    expect(dashboard.metrics).toBeDefined();
    expect(dashboard.metrics.totalJobs).toBeGreaterThan(0);
    expect(dashboard.metrics.openJobs).toBe(
      dashboard.metrics.pendingJobs +
        dashboard.metrics.scheduledJobs +
        dashboard.metrics.inProgressJobs +
        dashboard.metrics.waitingForPartsJobs
    );
    expect(dashboard.recentJobs.length).toBeGreaterThan(0);
    expect(dashboard.technicianWorkload.length).toBeGreaterThan(0);
  });
});
