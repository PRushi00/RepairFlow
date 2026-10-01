import { describe, it, expect, beforeAll } from 'vitest';
import prisma from '@/lib/prisma';
import { createJob, assignTechnician, transitionJobStatus, getJobById } from '@/services/job-service';
import { createVisit } from '@/services/visit-service';
import { AppError } from '@/lib/api-response';
import { JobStatus, Role } from '@prisma/client';

describe('Security & Authorization Boundary Tests', () => {
  let staffUser: any;
  let techRavi: any;
  let techAnita: any;
  let sampleCustomer: any;

  beforeAll(async () => {
    staffUser = await prisma.user.findUnique({ where: { email: 'staff@repairflow.local' } });
    techRavi = await prisma.user.findUnique({ where: { email: 'ravi@repairflow.local' } });
    techAnita = await prisma.user.findUnique({ where: { email: 'anita@repairflow.local' } });
    sampleCustomer = await prisma.customer.findFirst();

    expect(staffUser).toBeDefined();
    expect(techRavi).toBeDefined();
    expect(techAnita).toBeDefined();
    expect(sampleCustomer).toBeDefined();
  });

  it('PREVENTS IDOR: Technician cannot access a job assigned to another technician', async () => {
    // Create job assigned specifically to Anita
    const anitaJob = await createJob({
      customerId: sampleCustomer.id,
      applianceType: 'Microwave Oven',
      problemDescription: 'High voltage diode issue.',
      technicianId: techAnita.id,
      status: JobStatus.SCHEDULED,
    });

    // Ravi attempts to view Anita's job
    await expect(getJobById(anitaJob.id, techRavi)).rejects.toThrowError(
      /Access denied. You are not authorized to view or modify this repair job/
    );

    // Ravi attempts to record a visit for Anita's job
    await expect(
      createVisit(
        {
          repairJobId: anitaJob.id,
          diagnosis: 'Malicious diagnosis injection attempt',
          workPerformed: 'Unauthorized work',
          outcome: 'Breach attempt',
        },
        techRavi
      )
    ).rejects.toThrowError(
      /Access denied. You are not authorized to view or modify this repair job/
    );
  });

  it('PREVENTS ROLE ESCALATION: Technician cannot assign or reassign technicians', async () => {
    const job = await createJob({
      customerId: sampleCustomer.id,
      applianceType: 'Water Purifier',
      problemDescription: 'Filter choked',
      technicianId: techRavi.id,
      status: JobStatus.SCHEDULED,
    });

    // Ravi attempts to reassign job to Anita
    await expect(
      assignTechnician(job.id, { technicianId: techAnita.id }, techRavi)
    ).rejects.toThrowError(/Only staff or owners can assign technicians/);
  });

  it('PREVENTS STATUS BYPASS: Technician cannot cancel jobs or revert to pending', async () => {
    const job = await createJob({
      customerId: sampleCustomer.id,
      applianceType: 'Washing Machine',
      problemDescription: 'Vibration issue',
      technicianId: techRavi.id,
      status: JobStatus.IN_PROGRESS,
    });

    // Ravi attempts to arbitrarily cancel job
    await expect(
      transitionJobStatus(job.id, { status: JobStatus.CANCELLED }, techRavi)
    ).rejects.toThrowError(
      /Technicians are not authorized to cancel jobs or set jobs to pending/
    );
  });

  it('PREVENTS REOPENING COMPLETED JOBS: Status machine rejects transitions on completed jobs', async () => {
    const job = await createJob({
      customerId: sampleCustomer.id,
      applianceType: 'Dishwasher',
      problemDescription: 'Pump issue',
      technicianId: techRavi.id,
      status: JobStatus.COMPLETED,
    });

    // Even staff cannot illegally transition a completed job back to in-progress
    await expect(
      transitionJobStatus(job.id, { status: JobStatus.IN_PROGRESS }, staffUser)
    ).rejects.toThrowError(/Cannot modify status of a COMPLETED job/);

    // Cannot record visits on a completed job
    await expect(
      createVisit(
        {
          repairJobId: job.id,
          diagnosis: 'Attempt after completion',
          workPerformed: 'Attempt after completion',
          outcome: 'Fail',
        },
        staffUser
      )
    ).rejects.toThrowError(/Cannot record visits for a COMPLETED repair job/);
  });
});
