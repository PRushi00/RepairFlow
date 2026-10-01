import { describe, it, expect } from 'vitest';
import {
  canTransition,
  assertValidTransition,
  getAllowedNextStatuses,
} from '@/lib/status-machine';
import { JobStatus, Role } from '@prisma/client';

describe('Job Status State Machine', () => {
  describe('canTransition', () => {
    it('allows valid normal workflow transitions', () => {
      expect(canTransition(JobStatus.PENDING, JobStatus.SCHEDULED)).toBe(true);
      expect(canTransition(JobStatus.SCHEDULED, JobStatus.IN_PROGRESS)).toBe(true);
      expect(canTransition(JobStatus.IN_PROGRESS, JobStatus.COMPLETED)).toBe(true);
    });

    it('allows parts wait alternative flow', () => {
      expect(canTransition(JobStatus.IN_PROGRESS, JobStatus.WAITING_FOR_PARTS)).toBe(true);
      expect(canTransition(JobStatus.WAITING_FOR_PARTS, JobStatus.IN_PROGRESS)).toBe(true);
    });

    it('allows cancellation from active states', () => {
      expect(canTransition(JobStatus.PENDING, JobStatus.CANCELLED)).toBe(true);
      expect(canTransition(JobStatus.SCHEDULED, JobStatus.CANCELLED)).toBe(true);
      expect(canTransition(JobStatus.IN_PROGRESS, JobStatus.CANCELLED)).toBe(true);
      expect(canTransition(JobStatus.WAITING_FOR_PARTS, JobStatus.CANCELLED)).toBe(true);
    });

    it('rejects illegal transitions from terminal states', () => {
      expect(canTransition(JobStatus.COMPLETED, JobStatus.IN_PROGRESS)).toBe(false);
      expect(canTransition(JobStatus.COMPLETED, JobStatus.PENDING)).toBe(false);
      expect(canTransition(JobStatus.COMPLETED, JobStatus.CANCELLED)).toBe(false);
      expect(canTransition(JobStatus.CANCELLED, JobStatus.IN_PROGRESS)).toBe(false);
      expect(canTransition(JobStatus.CANCELLED, JobStatus.PENDING)).toBe(false);
    });

    it('rejects jumping backwards improperly', () => {
      expect(canTransition(JobStatus.WAITING_FOR_PARTS, JobStatus.PENDING)).toBe(false);
      expect(canTransition(JobStatus.WAITING_FOR_PARTS, JobStatus.SCHEDULED)).toBe(false);
    });
  });

  describe('assertValidTransition', () => {
    it('throws AppError with 400 when attempting to reopen completed job', () => {
      expect(() =>
        assertValidTransition(JobStatus.COMPLETED, JobStatus.IN_PROGRESS)
      ).toThrowError(/Cannot modify status of a COMPLETED job/);
    });

    it('throws AppError when attempting to revive cancelled job', () => {
      expect(() =>
        assertValidTransition(JobStatus.CANCELLED, JobStatus.PENDING)
      ).toThrowError(/Cannot modify status of a CANCELLED job/);
    });

    it('does not throw for valid transitions', () => {
      expect(() =>
        assertValidTransition(JobStatus.IN_PROGRESS, JobStatus.COMPLETED)
      ).not.toThrow();
    });

    it('allows idempotent same-status transition without error', () => {
      expect(() =>
        assertValidTransition(JobStatus.IN_PROGRESS, JobStatus.IN_PROGRESS)
      ).not.toThrow();
    });
  });

  describe('getAllowedNextStatuses by Role', () => {
    it('gives staff and owner full state-machine transition options', () => {
      const allowed = getAllowedNextStatuses(JobStatus.IN_PROGRESS, Role.STAFF);
      expect(allowed).toContain(JobStatus.WAITING_FOR_PARTS);
      expect(allowed).toContain(JobStatus.COMPLETED);
      expect(allowed).toContain(JobStatus.CANCELLED);
    });

    it('restricts technicians from cancelling jobs or resetting to pending', () => {
      const allowed = getAllowedNextStatuses(JobStatus.IN_PROGRESS, Role.TECHNICIAN);
      expect(allowed).toContain(JobStatus.WAITING_FOR_PARTS);
      expect(allowed).toContain(JobStatus.COMPLETED);
      expect(allowed).not.toContain(JobStatus.CANCELLED);
    });
  });
});
