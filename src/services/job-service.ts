import prisma from '@/lib/prisma';
import {
  RepairJobCreateSchema,
  RepairJobUpdateSchema,
  AssignTechnicianSchema,
  StatusTransitionSchema,
  FollowUpUpdateSchema,
} from '@/lib/validation';
import { AppError } from '@/lib/api-response';
import { assertValidTransition } from '@/lib/status-machine';
import { AuthenticatedUser, assertCanAccessJob } from '@/lib/auth';
import { JobStatus, Prisma, Role } from '@prisma/client';

export interface JobListParams {
  status?: JobStatus;
  technicianId?: string;
  applianceType?: string;
  search?: string;
  page?: number;
  limit?: number;
  forTechnicianId?: string; // Strict filter when technician is viewing
}

/**
 * Generate next sequential job number atomically via PostgreSQL sequence
 */
let sequenceInitialized = false;

async function generateJobNumber(): Promise<string> {
  if (!sequenceInitialized) {
    try {
      await prisma.$executeRawUnsafe(
        'CREATE SEQUENCE IF NOT EXISTS job_number_seq START WITH 1100;'
      );
      sequenceInitialized = true;
    } catch (e) {
      // Sequence may already exist
    }
  }

  try {
    const res = await prisma.$queryRawUnsafe<Array<{ num: bigint | string }>>(
      "SELECT nextval('job_number_seq') as num;"
    );
    if (res && res[0]) {
      return `RF-${res[0].num}`;
    }
  } catch (err) {
    // Fallback if sequence lookup fails
  }

  // Fallback to timestamp suffix
  return `RF-${Date.now().toString().slice(-5)}`;
}

export async function listJobs({
  status,
  technicianId,
  applianceType,
  search,
  page = 1,
  limit = 10,
  forTechnicianId,
}: JobListParams) {
  const currentPage = Math.max(1, page);
  const take = Math.min(50, Math.max(1, limit));
  const skip = (currentPage - 1) * take;

  const where: Prisma.RepairJobWhereInput = {};

  // If a technician is querying, restrict to their assigned jobs only
  if (forTechnicianId) {
    where.technicianId = forTechnicianId;
  } else if (technicianId) {
    if (technicianId === 'unassigned') {
      where.technicianId = null;
    } else {
      where.technicianId = technicianId;
    }
  }

  if (status) {
    where.status = status;
  }

  if (applianceType) {
    where.applianceType = { equals: applianceType, mode: 'insensitive' };
  }

  if (search?.trim()) {
    const term = search.trim();
    const digits = term.replace(/[^0-9]/g, '');
    const searchConditions: Prisma.RepairJobWhereInput[] = [
      { jobNumber: { contains: term, mode: 'insensitive' } },
      { problemDescription: { contains: term, mode: 'insensitive' } },
      { applianceType: { contains: term, mode: 'insensitive' } },
      { customer: { name: { contains: term, mode: 'insensitive' } } },
      { customer: { phone: { contains: term, mode: 'insensitive' } } },
    ];

    if (digits.length >= 3 && digits !== term) {
      searchConditions.push({ customer: { phone: { contains: digits, mode: 'insensitive' } } });
    }

    where.OR = searchConditions;
  }

  const [total, jobs] = await Promise.all([
    prisma.repairJob.count({ where }),
    prisma.repairJob.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: {
          select: { id: true, name: true, phone: true, address: true },
        },
        technician: {
          select: { id: true, name: true, phone: true, email: true },
        },
        _count: {
          select: { visits: true },
        },
      },
    }),
  ]);

  return {
    jobs,
    pagination: {
      page: currentPage,
      limit: take,
      total,
      totalPages: Math.ceil(total / take) || 1,
    },
  };
}

export async function getJobById(id: string, currentUser?: AuthenticatedUser) {
  if (!id) {
    throw new AppError('Job ID is required', 'INVALID_ID', 400);
  }

  const job = await prisma.repairJob.findUnique({
    where: { id },
    include: {
      customer: true,
      technician: {
        select: { id: true, name: true, phone: true, email: true, role: true },
      },
      visits: {
        orderBy: { visitedAt: 'desc' }, // Latest first for visits list
        include: {
          technician: {
            select: { id: true, name: true },
          },
        },
      },
    },
  });

  if (!job) {
    throw new AppError(`Repair job with ID "${id}" was not found`, 'NOT_FOUND', 404);
  }

  if (currentUser) {
    await assertCanAccessJob(job, currentUser);
  }

  return job;
}

export async function createJob(input: unknown) {
  const parsed = RepairJobCreateSchema.parse(input);

  // Validate customer existence
  const customer = await prisma.customer.findUnique({
    where: { id: parsed.customerId },
  });
  if (!customer) {
    throw new AppError('Referenced customer does not exist', 'NOT_FOUND', 404);
  }

  // Validate technician if provided
  if (parsed.technicianId) {
    const technician = await prisma.user.findUnique({
      where: { id: parsed.technicianId },
    });
    if (!technician || !technician.isActive) {
      throw new AppError('Referenced technician does not exist or is inactive', 'NOT_FOUND', 404);
    }
    if (technician.role !== Role.TECHNICIAN) {
      throw new AppError('Assigned user must have the TECHNICIAN role', 'INVALID_ROLE', 400);
    }
  }

  // If technician is assigned upon creation and status is PENDING, default to SCHEDULED if date provided
  let initialStatus = parsed.status || JobStatus.PENDING;
  if (parsed.technicianId && initialStatus === JobStatus.PENDING && (parsed.preferredVisitDate || parsed.scheduledDate)) {
    initialStatus = JobStatus.SCHEDULED;
  }

  // Retry up to 3 times in case of concurrent jobNumber collision
  for (let attempt = 0; attempt < 3; attempt++) {
    const jobNumber = await generateJobNumber();
    try {
      const job = await prisma.repairJob.create({
        data: {
          jobNumber,
          customerId: parsed.customerId,
          technicianId: parsed.technicianId || null,
          applianceType: parsed.applianceType,
          problemDescription: parsed.problemDescription,
          preferredVisitDate: parsed.preferredVisitDate || null,
          scheduledDate: parsed.scheduledDate || null,
          scheduledTime: parsed.scheduledTime || null,
          followUpDate: parsed.followUpDate || null,
          followUpNotes: parsed.followUpNotes || null,
          status: initialStatus,
          waitingForPartsSince: initialStatus === JobStatus.WAITING_FOR_PARTS ? new Date() : null,
          notes: parsed.notes || null,
        },
      });

      return getJobById(job.id);
    } catch (err: any) {
      if (err.code === 'P2002' && attempt < 2) {
        // Unique constraint violation on jobNumber, retry with next number
        continue;
      }
      throw err;
    }
  }

  throw new AppError('Failed to generate unique job number', 'INTERNAL_ERROR', 500);
}

export async function updateJob(id: string, input: unknown, currentUser: AuthenticatedUser) {
  const existingJob = await getJobById(id, currentUser);

  // Technicians cannot edit general job parameters (only staff/owner)
  if (currentUser.role === Role.TECHNICIAN) {
    throw new AppError(
      'Technicians cannot edit job definitions. Please use the Visit workflow or Status update.',
      'FORBIDDEN',
      403
    );
  }

  const parsed = RepairJobUpdateSchema.parse(input);

  if (parsed.status && parsed.status !== existingJob.status) {
    assertValidTransition(existingJob.status, parsed.status);
  }

  if (parsed.technicianId !== undefined && parsed.technicianId !== null) {
    const tech = await prisma.user.findUnique({ where: { id: parsed.technicianId } });
    if (!tech || !tech.isActive || tech.role !== Role.TECHNICIAN) {
      throw new AppError('Invalid or inactive technician selected', 'BAD_REQUEST', 400);
    }
  }

  let waitingForPartsSinceUpdate: Date | null | undefined = undefined;
  if (parsed.status) {
    if (parsed.status === JobStatus.WAITING_FOR_PARTS && existingJob.status !== JobStatus.WAITING_FOR_PARTS) {
      waitingForPartsSinceUpdate = new Date();
    } else if (parsed.status !== JobStatus.WAITING_FOR_PARTS && existingJob.status === JobStatus.WAITING_FOR_PARTS) {
      waitingForPartsSinceUpdate = null;
    }
  }

  await prisma.repairJob.update({
    where: { id },
    data: {
      ...(parsed.technicianId !== undefined ? { technicianId: parsed.technicianId } : {}),
      ...(parsed.applianceType ? { applianceType: parsed.applianceType } : {}),
      ...(parsed.problemDescription ? { problemDescription: parsed.problemDescription } : {}),
      ...(parsed.preferredVisitDate !== undefined
        ? { preferredVisitDate: parsed.preferredVisitDate }
        : {}),
      ...(parsed.scheduledDate !== undefined ? { scheduledDate: parsed.scheduledDate } : {}),
      ...(parsed.scheduledTime !== undefined ? { scheduledTime: parsed.scheduledTime } : {}),
      ...(parsed.followUpDate !== undefined ? { followUpDate: parsed.followUpDate } : {}),
      ...(parsed.followUpCompleted !== undefined
        ? {
            followUpCompleted: parsed.followUpCompleted,
            followUpCompletedAt: parsed.followUpCompleted ? new Date() : null,
          }
        : {}),
      ...(parsed.followUpNotes !== undefined ? { followUpNotes: parsed.followUpNotes } : {}),
      ...(parsed.status ? { status: parsed.status } : {}),
      ...(waitingForPartsSinceUpdate !== undefined
        ? { waitingForPartsSince: waitingForPartsSinceUpdate }
        : {}),
      ...(parsed.notes !== undefined ? { notes: parsed.notes } : {}),
    },
  });

  return getJobById(id, currentUser);
}

export async function assignTechnician(
  id: string,
  input: unknown,
  currentUser: AuthenticatedUser
) {
  // Only Staff or Owner can assign/reassign technicians
  if (currentUser.role !== Role.OWNER && currentUser.role !== Role.STAFF) {
    throw new AppError('Only staff or owners can assign technicians', 'FORBIDDEN', 403);
  }

  const existingJob = await getJobById(id);
  const parsed = AssignTechnicianSchema.parse(input);

  if (parsed.technicianId) {
    const tech = await prisma.user.findUnique({
      where: { id: parsed.technicianId },
    });
    if (!tech || !tech.isActive || tech.role !== Role.TECHNICIAN) {
      throw new AppError('Selected technician does not exist or is inactive', 'BAD_REQUEST', 400);
    }
  }

  // If assigning a technician to a PENDING job, transition status to SCHEDULED automatically
  let newStatus = existingJob.status;
  if (parsed.technicianId && existingJob.status === JobStatus.PENDING) {
    newStatus = JobStatus.SCHEDULED;
  } else if (!parsed.technicianId && existingJob.status === JobStatus.SCHEDULED) {
    // If unassigning, transition back to PENDING
    newStatus = JobStatus.PENDING;
  }

  await prisma.repairJob.update({
    where: { id },
    data: {
      technicianId: parsed.technicianId,
      status: newStatus,
    },
  });

  return getJobById(id, currentUser);
}

export async function transitionJobStatus(
  id: string,
  input: unknown,
  currentUser: AuthenticatedUser
) {
  const existingJob = await getJobById(id, currentUser);
  const parsed = StatusTransitionSchema.parse(input);

  // Enforce authoritative state machine rules
  assertValidTransition(existingJob.status, parsed.status);

  // Enforce role constraints: Technicians cannot cancel or reset to pending
  if (currentUser.role === Role.TECHNICIAN) {
    if (parsed.status === JobStatus.CANCELLED || parsed.status === JobStatus.PENDING) {
      throw new AppError(
        'Technicians are not authorized to cancel jobs or set jobs to pending.',
        'FORBIDDEN',
        403
      );
    }
  }

  // Handle waitingForPartsSince timestamp
  let waitingForPartsSinceUpdate: Date | null | undefined = undefined;
  if (parsed.status === JobStatus.WAITING_FOR_PARTS && existingJob.status !== JobStatus.WAITING_FOR_PARTS) {
    waitingForPartsSinceUpdate = new Date();
  } else if (parsed.status !== JobStatus.WAITING_FOR_PARTS && existingJob.status === JobStatus.WAITING_FOR_PARTS) {
    waitingForPartsSinceUpdate = null;
  }

  // Append operational note if provided
  let newNotes = existingJob.notes;
  if (parsed.notes?.trim()) {
    const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
    const noteEntry = `[${timestamp} - ${currentUser.name} (${currentUser.role})]: ${parsed.notes.trim()}`;
    newNotes = newNotes ? `${newNotes}\n\n${noteEntry}` : noteEntry;
  }

  await prisma.repairJob.update({
    where: { id },
    data: {
      status: parsed.status,
      ...(waitingForPartsSinceUpdate !== undefined
        ? { waitingForPartsSince: waitingForPartsSinceUpdate }
        : {}),
      notes: newNotes,
    },
  });

  return getJobById(id, currentUser);
}

export async function updateFollowUp(
  id: string,
  input: unknown,
  currentUser: AuthenticatedUser
) {
  if (currentUser.role === Role.TECHNICIAN) {
    throw new AppError('Only staff or owner can manage follow-ups', 'FORBIDDEN', 403);
  }

  await getJobById(id);
  const parsed = FollowUpUpdateSchema.parse(input);

  await prisma.repairJob.update({
    where: { id },
    data: {
      ...(parsed.followUpDate !== undefined ? { followUpDate: parsed.followUpDate } : {}),
      ...(parsed.followUpCompleted !== undefined
        ? {
            followUpCompleted: parsed.followUpCompleted,
            followUpCompletedAt: parsed.followUpCompleted ? new Date() : null,
          }
        : {}),
      ...(parsed.followUpNotes !== undefined ? { followUpNotes: parsed.followUpNotes } : {}),
    },
  });

  return getJobById(id, currentUser);
}
