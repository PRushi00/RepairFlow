import { JobStatus, Role } from '@prisma/client';
import { AppError } from './api-response';

/**
 * Authoritative Job Status State Machine
 *
 * Rules:
 * - PENDING: Can transition to SCHEDULED (assigned/booked), IN_PROGRESS (immediate work started), CANCELLED
 * - SCHEDULED: Can transition to IN_PROGRESS (technician arrives), PENDING (unscheduled/reassigned), CANCELLED
 * - IN_PROGRESS: Can transition to WAITING_FOR_PARTS (parts needed), COMPLETED (work finished), CANCELLED
 * - WAITING_FOR_PARTS: Can transition to IN_PROGRESS (parts arrived, work resumed), CANCELLED
 * - COMPLETED: Terminal state. Cannot transition back.
 * - CANCELLED: Terminal state. Cannot transition back.
 */
export const ALLOWED_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  PENDING: [JobStatus.SCHEDULED, JobStatus.IN_PROGRESS, JobStatus.CANCELLED],
  SCHEDULED: [JobStatus.IN_PROGRESS, JobStatus.PENDING, JobStatus.CANCELLED],
  IN_PROGRESS: [JobStatus.WAITING_FOR_PARTS, JobStatus.COMPLETED, JobStatus.CANCELLED],
  WAITING_FOR_PARTS: [JobStatus.IN_PROGRESS, JobStatus.CANCELLED],
  COMPLETED: [],
  CANCELLED: [],
};

/**
 * Checks if a status transition is valid according to business rules.
 */
export function canTransition(current: JobStatus, target: JobStatus): boolean {
  if (current === target) return true; // Idempotent same-state is allowed
  const allowed = ALLOWED_TRANSITIONS[current] ?? [];
  return allowed.includes(target);
}

/**
 * Enforces transition validity and throws an AppError if invalid.
 */
export function assertValidTransition(current: JobStatus, target: JobStatus): void {
  if (current === target) return;

  if (current === JobStatus.COMPLETED) {
    throw new AppError(
      'Cannot modify status of a COMPLETED job. Completed jobs are finalized.',
      'INVALID_STATE_TRANSITION',
      400
    );
  }

  if (current === JobStatus.CANCELLED) {
    throw new AppError(
      'Cannot modify status of a CANCELLED job. Cancelled jobs are finalized.',
      'INVALID_STATE_TRANSITION',
      400
    );
  }

  if (!canTransition(current, target)) {
    throw new AppError(
      `Invalid status transition from "${current}" to "${target}". Allowed transitions: [${ALLOWED_TRANSITIONS[current].join(', ') || 'none'}]`,
      'INVALID_STATE_TRANSITION',
      400
    );
  }
}

/**
 * Gets allowed next statuses filtered by role.
 * Technicians can transition between IN_PROGRESS, WAITING_FOR_PARTS, COMPLETED.
 * Only STAFF/OWNER can cancel or revert to PENDING.
 */
export function getAllowedNextStatuses(current: JobStatus, role: Role): JobStatus[] {
  const allAllowed = ALLOWED_TRANSITIONS[current] ?? [];
  if (role === Role.OWNER || role === Role.STAFF) {
    return allAllowed;
  }

  // Technicians have a focused workflow:
  // Can start scheduled job, move in-progress to waiting for parts or completed
  const technicianAllowed: Record<JobStatus, JobStatus[]> = {
    PENDING: [JobStatus.IN_PROGRESS],
    SCHEDULED: [JobStatus.IN_PROGRESS],
    IN_PROGRESS: [JobStatus.WAITING_FOR_PARTS, JobStatus.COMPLETED],
    WAITING_FOR_PARTS: [JobStatus.IN_PROGRESS],
    COMPLETED: [],
    CANCELLED: [],
  };

  return technicianAllowed[current] ?? [];
}

export const STATUS_METADATA: Record<
  JobStatus,
  { label: string; description: string; badgeClass: string; textClass: string; bgClass: string }
> = {
  PENDING: {
    label: 'Pending',
    description: 'Awaiting scheduling or technician assignment',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    textClass: 'text-amber-700',
    bgClass: 'bg-amber-500',
  },
  SCHEDULED: {
    label: 'Scheduled',
    description: 'Visit date/time confirmed with customer',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    textClass: 'text-blue-700',
    bgClass: 'bg-blue-500',
  },
  IN_PROGRESS: {
    label: 'In Progress',
    description: 'Technician is actively working or diagnosing',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    textClass: 'text-indigo-700',
    bgClass: 'bg-indigo-500',
  },
  WAITING_FOR_PARTS: {
    label: 'Waiting for Parts',
    description: 'Components ordered, pending delivery/procurement',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    textClass: 'text-purple-700',
    bgClass: 'bg-purple-500',
  },
  COMPLETED: {
    label: 'Completed',
    description: 'Repair completed and verified',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    textClass: 'text-emerald-700',
    bgClass: 'bg-emerald-500',
  },
  CANCELLED: {
    label: 'Cancelled',
    description: 'Job was cancelled before completion',
    badgeClass: 'bg-gray-100 text-gray-600 border-gray-200',
    textClass: 'text-gray-600',
    bgClass: 'bg-gray-400',
  },
};
