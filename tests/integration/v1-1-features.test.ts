import { describe, it, expect, beforeAll } from 'vitest';
import prisma from '@/lib/prisma';
import { JobStatus, Role } from '@prisma/client';
import {
  listCustomers,
  checkCustomerPhoneDuplicates,
  getCustomerById,
  createCustomer,
} from '@/services/customer-service';
import {
  createJob,
  getJobById,
  listJobs,
  transitionJobStatus,
  updateFollowUp,
} from '@/services/job-service';
import {
  createVisit,
  updateVisit,
  getDraftVisitByJob,
} from '@/services/visit-service';
import { listTechnicians } from '@/services/technician-service';
import { getDashboardData } from '@/services/dashboard-service';
import { AuthenticatedUser } from '@/lib/auth';

describe('RepairFlow V1.1 Customer Requirement Upgrades', () => {
  let testCustomer: any;
  let testTech1: any;
  let testTech2: any;
  let ownerUser: AuthenticatedUser;
  let techUser1: AuthenticatedUser;

  beforeAll(async () => {
    testCustomer = await prisma.customer.findFirst({
      where: { phone: { contains: '98765' } },
    });
    if (!testCustomer) {
      testCustomer = await createCustomer({
        name: 'Rahul Sharma',
        phone: '+91 98765 43210',
        address: '402 Bellandur, Bangalore',
      });
    }

    const techs = await prisma.user.findMany({
      where: { role: Role.TECHNICIAN },
      take: 2,
    });
    testTech1 = techs[0];
    testTech2 = techs[1];

    techUser1 = {
      id: testTech1.id,
      email: testTech1.email,
      name: testTech1.name,
      role: Role.TECHNICIAN,
      phone: testTech1.phone,
      isActive: true,
    };

    const owner = await prisma.user.findFirst({
      where: { role: Role.OWNER },
    });
    ownerUser = {
      id: owner!.id,
      email: owner!.email,
      name: owner!.name,
      role: Role.OWNER,
      phone: owner!.phone,
      isActive: true,
    };
  });

  describe('3. Customer Phone Search & Duplicate Prevention', () => {
    it('finds customer using partial phone number "98765"', async () => {
      const res = await listCustomers({ search: '98765' });
      expect(res.customers.length).toBeGreaterThan(0);
      const found = res.customers.find((c) => c.phone.includes('98765'));
      expect(found).toBeDefined();
      expect(found?.name).toBe('Rahul Sharma');
    });

    it('finds customer when phone search is formatted without country code or spaces', async () => {
      const res = await listCustomers({ search: '9876543210' });
      expect(res.customers.length).toBeGreaterThan(0);
      const found = res.customers.find((c) => c.name === 'Rahul Sharma');
      expect(found).toBeDefined();
    });

    it('identifies existing customer before creation using checkCustomerPhoneDuplicates', async () => {
      const duplicates = await checkCustomerPhoneDuplicates('98765 43210');
      expect(duplicates.length).toBeGreaterThan(0);
      expect(duplicates[0].name).toBe('Rahul Sharma');
      expect(duplicates[0]._count).toBeDefined();
    });

    it('returns empty duplicate array when search phone is genuinely new', async () => {
      const duplicates = await checkCustomerPhoneDuplicates('+91 00000 00000');
      expect(duplicates).toEqual([]);
    });
  });

  describe('4. Customer Repair History & Visit Chronology', () => {
    it('customer profile clearly shows all current and historical repair jobs with chronological visits', async () => {
      const profile = await getCustomerById(testCustomer.id);
      expect(profile).toBeDefined();
      expect(profile.repairJobs).toBeDefined();
      expect(profile.repairJobs.length).toBeGreaterThanOrEqual(1);

      // Verify each repair job has visits array
      for (const job of profile.repairJobs) {
        expect(Array.isArray(job.visits)).toBe(true);
      }
    });
  });

  describe('5 & 11. Technician Workload', () => {
    it('calculates technician workload authoritatively from database active jobs', async () => {
      const workloads = await listTechnicians();
      expect(workloads.length).toBeGreaterThan(0);
      for (const w of workloads) {
        expect(w.id).toBeDefined();
        expect(w.name).toBeDefined();
        expect(typeof w.activeJobs).toBe('number');
        expect(w.activeJobs).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe('6. Waiting for Parts Attention Rule (>3 calendar days)', () => {
    it('correctly categorizes jobs waiting for parts based on > 3 calendar days threshold', async () => {
      // 1. Create a job waiting for parts for 2 days (< 3 days)
      const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      const jobRecent = await prisma.repairJob.create({
        data: {
          jobNumber: `TEST-WFP-REC-${Date.now()}`,
          customerId: testCustomer.id,
          technicianId: testTech1.id,
          applianceType: 'Microwave',
          problemDescription: 'Door switch ordered',
          status: JobStatus.WAITING_FOR_PARTS,
          waitingForPartsSince: twoDaysAgo,
        },
      });

      // 2. Create a job waiting for parts for 5 days (> 3 days)
      const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      const jobOverdue = await prisma.repairJob.create({
        data: {
          jobNumber: `TEST-WFP-OVD-${Date.now()}`,
          customerId: testCustomer.id,
          technicianId: testTech1.id,
          applianceType: 'Refrigerator',
          problemDescription: 'Compressor PCB ordered',
          status: JobStatus.WAITING_FOR_PARTS,
          waitingForPartsSince: fiveDaysAgo,
        },
      });

      const metrics = await getDashboardData(ownerUser);
      const overdueList = metrics.requiresAttention.waitingForPartsOverdue;

      const foundOverdue = overdueList.find((j) => j.id === jobOverdue.id);
      const foundRecent = overdueList.find((j) => j.id === jobRecent.id);

      expect(foundOverdue).toBeDefined();
      expect(foundOverdue?.daysWaiting).toBeGreaterThanOrEqual(4);
      expect(foundRecent).toBeUndefined(); // < 3 days must NOT appear in attention list!
    });
  });

  describe('7. Follow-up Date and Overdue Tracking', () => {
    it('sets follow-up date and detects overdue follow-ups', async () => {
      const pastFollowUp = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      const job = await createJob({
        customerId: testCustomer.id,
        technicianId: testTech1.id,
        applianceType: 'Washing Machine',
        problemDescription: 'Test follow-up tracking',
        followUpDate: pastFollowUp.toISOString(),
      });

      let metrics = await getDashboardData(ownerUser);
      const foundOverdue = metrics.requiresAttention.overdueFollowUps.find((j) => j.id === job.id);
      expect(foundOverdue).toBeDefined();

      // Now complete the follow-up
      await updateFollowUp(
        job.id,
        {
          followUpCompleted: true,
          followUpNotes: 'Spoke with customer; appliance working perfectly.',
        },
        ownerUser
      );

      // After completion, it should no longer be in overdue follow-ups
      metrics = await getDashboardData(ownerUser);
      const afterCompleted = metrics.requiresAttention.overdueFollowUps.find((j) => j.id === job.id);
      expect(afterCompleted).toBeUndefined();
    });
  });

  describe('8 & 11. Scheduled Visit Date/Time & Today Schedule', () => {
    it('stores scheduled visit date/time and shows in today scheduled visits', async () => {
      const today = new Date();
      const todayUTC = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate(), 14, 0, 0));

      const job = await createJob({
        customerId: testCustomer.id,
        technicianId: testTech2.id,
        applianceType: 'Dishwasher',
        problemDescription: 'Scheduled for today test',
        status: JobStatus.SCHEDULED,
        scheduledDate: todayUTC.toISOString(),
        scheduledTime: '03:30 PM',
      });

      const metrics = await getDashboardData(ownerUser);
      const foundToday = metrics.todayScheduledJobs.find((j) => j.id === job.id);
      expect(foundToday).toBeDefined();
      expect(foundToday?.scheduledTime).toBe('03:30 PM');
      expect(foundToday?.technician?.id).toBe(testTech2.id);
      expect(foundToday?.customer?.name).toBe(testCustomer.name);
    });
  });

  describe('12. Unassigned Jobs Filtering', () => {
    it('correctly filters unassigned jobs via listJobs({ technicianId: "unassigned" })', async () => {
      const job = await createJob({
        customerId: testCustomer.id,
        applianceType: 'Water Purifier',
        problemDescription: 'Unassigned job test',
        status: JobStatus.PENDING,
      });

      expect(job.technicianId).toBeNull();

      const res = await listJobs({ technicianId: 'unassigned' });
      expect(res.jobs.length).toBeGreaterThan(0);
      for (const j of res.jobs) {
        expect(j.technicianId).toBeNull();
      }
      const found = res.jobs.find((j) => j.id === job.id);
      expect(found).toBeDefined();
    });
  });

  describe('13. Draft Technician Visits', () => {
    it('allows technician to save an incomplete visit as a DRAFT and later complete it', async () => {
      const job = await createJob({
        customerId: testCustomer.id,
        technicianId: testTech1.id,
        applianceType: 'Air Conditioner',
        problemDescription: 'Draft visit workflow test',
        status: JobStatus.IN_PROGRESS,
      });

      // 1. Create a draft visit
      const draft = await createVisit(
        {
          repairJobId: job.id,
          diagnosis: 'Initial inspection: Compressor capacitor bulging',
          isDraft: true,
        },
        techUser1
      );

      expect(draft.isDraft).toBe(true);
      expect(draft.workPerformed).toBeNull();
      expect(draft.outcome).toBeNull();

      // 2. Query draft visit
      const activeDraft = await getDraftVisitByJob(job.id);
      expect(activeDraft).toBeDefined();
      expect(activeDraft?.id).toBe(draft.id);

      // 3. Complete the draft visit
      const completed = await updateVisit(
        draft.id,
        {
          repairJobId: job.id,
          diagnosis: 'Compressor run capacitor blown (35uF)',
          workPerformed: 'Replaced run capacitor with new OEM part',
          componentsReplaced: '35uF 440VAC Motor Run Capacitor',
          outcome: 'Air conditioner cooling normally; tested amperage',
          isDraft: false,
        },
        techUser1
      );

      expect(completed.isDraft).toBe(false);
      expect(completed.workPerformed).toContain('Replaced run capacitor');
      expect(completed.outcome).toContain('cooling normally');

      // 4. Draft query should now return null
      const postDraft = await getDraftVisitByJob(job.id);
      expect(postDraft).toBeNull();

      // 5. Completed visit cannot be re-saved as draft or edited without draft status
      await expect(
        updateVisit(
          completed.id,
          {
            repairJobId: job.id,
            diagnosis: 'Tampered diagnosis',
            isDraft: true,
          },
          techUser1
        )
      ).rejects.toThrowError(/Completed historical visits cannot be modified/);
    });
  });

  describe('14. Cancelled Jobs & Visit History Preservation', () => {
    it('cancelling a repair job preserves all historical visits', async () => {
      const job = await createJob({
        customerId: testCustomer.id,
        technicianId: testTech1.id,
        applianceType: 'Refrigerator',
        problemDescription: 'Discontinued main board cancellation test',
        status: JobStatus.IN_PROGRESS,
      });

      // Create Visit 1
      const v1 = await createVisit(
        {
          repairJobId: job.id,
          diagnosis: 'Main PCB microcontroller fried',
          workPerformed: 'Checked supply lines and measured transformer',
          outcome: 'Part unavailable from OEM manufacturer',
          isDraft: false,
        },
        techUser1
      );

      // Transition job to CANCELLED (as Owner)
      const cancelledJob = await transitionJobStatus(
        job.id,
        { status: JobStatus.CANCELLED },
        ownerUser
      );
      expect(cancelledJob.status).toBe(JobStatus.CANCELLED);

      // Verify historical visit remains completely accessible and intact
      const jobDetails = await getJobById(job.id);
      expect(jobDetails.status).toBe(JobStatus.CANCELLED);
      expect(jobDetails.visits.length).toBe(1);
      expect(jobDetails.visits[0].id).toBe(v1.id);
      expect(jobDetails.visits[0].outcome).toBe('Part unavailable from OEM manufacturer');
    });

    it('blocks arbitrary invalid state transitions on CANCELLED jobs', async () => {
      const job = await createJob({
        customerId: testCustomer.id,
        applianceType: 'Microwave',
        problemDescription: 'Invalid transition test',
        status: JobStatus.CANCELLED,
      });

      await expect(
        transitionJobStatus(job.id, { status: JobStatus.IN_PROGRESS }, ownerUser)
      ).rejects.toThrowError(/Cannot modify status of a CANCELLED job/);
    });
  });
});
