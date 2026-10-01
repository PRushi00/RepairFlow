import prisma from '@/lib/prisma';
import { VisitCreateSchema } from '@/lib/validation';
import { AppError } from '@/lib/api-response';
import { AuthenticatedUser, assertCanAccessJob } from '@/lib/auth';
import { assertValidTransition } from '@/lib/status-machine';
import { JobStatus, Role } from '@prisma/client';

export async function listVisitsByJob(jobId: string, currentUser?: AuthenticatedUser) {
  if (!jobId) {
    throw new AppError('Job ID is required', 'INVALID_ID', 400);
  }

  const job = await prisma.repairJob.findUnique({
    where: { id: jobId },
    select: { id: true, technicianId: true },
  });

  if (!job) {
    throw new AppError(`Repair job with ID "${jobId}" was not found`, 'NOT_FOUND', 404);
  }

  if (currentUser) {
    await assertCanAccessJob(job, currentUser);
  }

  const visits = await prisma.visit.findMany({
    where: { repairJobId: jobId },
    orderBy: { visitedAt: 'desc' },
    include: {
      technician: {
        select: { id: true, name: true, phone: true, email: true },
      },
    },
  });

  return visits;
}

export async function createVisit(input: unknown, currentUser: AuthenticatedUser) {
  const parsed = VisitCreateSchema.parse(input);

  // Authoritative check on job existence and access
  const job = await prisma.repairJob.findUnique({
    where: { id: parsed.repairJobId },
    select: { id: true, status: true, technicianId: true },
  });

  if (!job) {
    throw new AppError('Referenced repair job does not exist', 'NOT_FOUND', 404);
  }

  // Security: Technician can only record visit for job assigned to them
  await assertCanAccessJob(job, currentUser);

  // Completed or Cancelled jobs cannot have new visits recorded
  if (job.status === JobStatus.COMPLETED) {
    throw new AppError('Cannot record visits for a COMPLETED repair job.', 'BAD_REQUEST', 400);
  }
  if (job.status === JobStatus.CANCELLED) {
    throw new AppError('Cannot record visits for a CANCELLED repair job.', 'BAD_REQUEST', 400);
  }

  // The server establishes the technician ID authoritatively from the session
  const effectiveTechnicianId =
    currentUser.role === Role.TECHNICIAN ? currentUser.id : job.technicianId || currentUser.id;

  // Execute in transaction: create visit + optionally transition job status
  const result = await prisma.$transaction(async (tx) => {
    const visit = await tx.visit.create({
      data: {
        repairJobId: parsed.repairJobId,
        technicianId: effectiveTechnicianId,
        visitedAt: parsed.visitedAt || new Date(),
        diagnosis: parsed.diagnosis,
        workPerformed: parsed.workPerformed,
        componentsReplaced: parsed.componentsReplaced || null,
        notes: parsed.notes || null,
        outcome: parsed.outcome,
      },
      include: {
        technician: {
          select: { id: true, name: true, phone: true, email: true },
        },
      },
    });

    // Handle optional status update triggered during visit recording
    if (parsed.updateJobStatus && parsed.updateJobStatus !== job.status) {
      assertValidTransition(job.status, parsed.updateJobStatus);

      // Technicians cannot cancel or reset to pending
      if (currentUser.role === Role.TECHNICIAN) {
        if (
          parsed.updateJobStatus === JobStatus.CANCELLED ||
          parsed.updateJobStatus === JobStatus.PENDING
        ) {
          throw new AppError('Unauthorized status change for technician', 'FORBIDDEN', 403);
        }
      }

      await tx.repairJob.update({
        where: { id: job.id },
        data: { status: parsed.updateJobStatus },
      });
    }

    return visit;
  });

  return result;
}
