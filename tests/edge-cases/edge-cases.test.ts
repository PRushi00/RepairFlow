import { describe, it, expect, beforeAll } from 'vitest';
import prisma from '@/lib/prisma';
import { createCustomer, getCustomerById, listCustomers } from '@/services/customer-service';
import { createJob, getJobById, listJobs } from '@/services/job-service';
import { createVisit, listVisitsByJob } from '@/services/visit-service';
import { JobStatus } from '@prisma/client';

describe('Edge Cases & Boundary Conditions', () => {
  let staffUser: any;
  let techVikram: any;

  beforeAll(async () => {
    staffUser = await prisma.user.findUnique({ where: { email: 'staff@repairflow.local' } });
    techVikram = await prisma.user.findUnique({ where: { email: 'vikram@repairflow.local' } });
  });

  it('handles customer with zero repair jobs cleanly', async () => {
    const cust = await createCustomer({
      name: 'Zero Jobs Customer',
      phone: '+91 91111 22222',
      address: 'Isolated Villa, Bangalore',
    });

    const retrieved = await getCustomerById(cust.id);
    expect(retrieved.repairJobs).toEqual([]);
  });

  it('handles customer with multiple repair jobs across different appliances', async () => {
    const cust = await createCustomer({
      name: 'Multi Jobs Customer',
      phone: '+91 92222 33333',
      address: 'Main Street, Bangalore',
    });

    await createJob({
      customerId: cust.id,
      applianceType: 'Washing Machine',
      problemDescription: 'Job 1 issue description',
    });

    await createJob({
      customerId: cust.id,
      applianceType: 'Refrigerator',
      problemDescription: 'Job 2 issue description',
    });

    const retrieved = await getCustomerById(cust.id);
    expect(retrieved.repairJobs).toHaveLength(2);
  });

  it('handles repair job with zero visits cleanly', async () => {
    const cust = await prisma.customer.findFirst();
    const job = await createJob({
      customerId: cust!.id,
      applianceType: 'Microwave Oven',
      problemDescription: 'Sparking issue',
    });

    const visits = await listVisitsByJob(job.id);
    expect(visits).toEqual([]);
  });

  it('handles unassigned job (technicianId is null)', async () => {
    const cust = await prisma.customer.findFirst();
    const job = await createJob({
      customerId: cust!.id,
      applianceType: 'Dishwasher',
      problemDescription: 'Water leak',
      technicianId: null,
    });

    const retrieved = await getJobById(job.id);
    expect(retrieved.technicianId).toBeNull();
    expect(retrieved.technician).toBeNull();
  });

  it('throws NOT_FOUND when querying nonexistent customer ID', async () => {
    await expect(getCustomerById('nonexistent_cuid_12345')).rejects.toThrowError(
      /was not found/
    );
  });

  it('throws NOT_FOUND when querying nonexistent repair job ID', async () => {
    await expect(getJobById('nonexistent_job_12345')).rejects.toThrowError(
      /was not found/
    );
  });

  it('handles empty search results gracefully', async () => {
    const res = await listCustomers({ search: 'NONEXISTENT_XYZ_SEARCH_QUERY_9999' });
    expect(res.customers).toEqual([]);
    expect(res.pagination.total).toBe(0);
    expect(res.pagination.totalPages).toBe(1);
  });

  it('handles pagination boundary conditions (e.g. negative page numbers or extreme limits)', async () => {
    const res = await listJobs({ page: -5, limit: 1000 });
    expect(res.pagination.page).toBe(1); // Sanitized to 1
    expect(res.pagination.limit).toBe(50); // Clamped to max 50
  });

  it('rejects creating visits on CANCELLED jobs', async () => {
    const cust = await prisma.customer.findFirst();
    const job = await createJob({
      customerId: cust!.id,
      applianceType: 'Air Conditioner',
      problemDescription: 'Cancelled prior to visit',
      status: JobStatus.CANCELLED,
    });

    await expect(
      createVisit(
        {
          repairJobId: job.id,
          diagnosis: 'Attempt after cancellation',
          workPerformed: 'Attempt after cancellation',
          outcome: 'Failed',
        },
        staffUser
      )
    ).rejects.toThrowError(/Cannot record visits for a CANCELLED repair job/);
  });
});
