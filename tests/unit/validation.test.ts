import { describe, it, expect } from 'vitest';
import {
  CustomerCreateSchema,
  RepairJobCreateSchema,
  VisitCreateSchema,
  phoneRegex,
} from '@/lib/validation';
import { JobStatus } from '@prisma/client';

describe('Zod Validation Schemas', () => {
  describe('Phone Validation', () => {
    it('accepts valid phone numbers', () => {
      expect(phoneRegex.test('+91 98765 43210')).toBe(true);
      expect(phoneRegex.test('9876543210')).toBe(true);
      expect(phoneRegex.test('+1-555-123-4567')).toBe(true);
      expect(phoneRegex.test('080-23456789')).toBe(true);
    });

    it('rejects invalid phone numbers', () => {
      expect(phoneRegex.test('abc')).toBe(false);
      expect(phoneRegex.test('123')).toBe(false); // too short
      expect(phoneRegex.test('phone12345678')).toBe(false);
    });
  });

  describe('CustomerCreateSchema', () => {
    it('validates a proper customer input', () => {
      const valid = {
        name: 'Sunil Kumar',
        phone: '+91 98765 12345',
        address: '123 MG Road, Bangalore',
        notes: 'Ring bell twice',
      };
      const res = CustomerCreateSchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('rejects customer with short name or short address', () => {
      const invalid = {
        name: 'A',
        phone: '+91 98765 12345',
        address: '12',
      };
      const res = CustomerCreateSchema.safeParse(invalid);
      expect(res.success).toBe(false);
      if (!res.success) {
        const fieldErrors = res.error.flatten().fieldErrors;
        expect(fieldErrors.name).toBeDefined();
        expect(fieldErrors.address).toBeDefined();
      }
    });
  });

  describe('RepairJobCreateSchema', () => {
    it('validates a proper repair job', () => {
      const valid = {
        customerId: 'cust_123',
        applianceType: 'Washing Machine',
        problemDescription: 'Drum bearing broken and leaking grease.',
        status: JobStatus.PENDING,
      };
      const res = RepairJobCreateSchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('rejects job without customerId or with short problem description', () => {
      const invalid = {
        customerId: '',
        applianceType: 'Microwave',
        problemDescription: 'No',
      };
      const res = RepairJobCreateSchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });
  });

  describe('VisitCreateSchema', () => {
    it('validates complete visit record', () => {
      const valid = {
        repairJobId: 'job_123',
        diagnosis: 'Defrost timer malfunctioning',
        workPerformed: 'Replaced defrost timer and bimetal thermostat',
        componentsReplaced: 'Bimetal Sensor Kit (OEM)',
        notes: 'Customer observed test cooling',
        outcome: 'Repair completed successfully',
      };
      const res = VisitCreateSchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('allows visit without optional components replaced', () => {
      const valid = {
        repairJobId: 'job_123',
        diagnosis: 'Algae clog in drain pipe',
        workPerformed: 'Flushed drain line using pressurized nitrogen',
        componentsReplaced: null,
        outcome: 'Drain line cleared, tested leak-free',
      };
      const res = VisitCreateSchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('rejects visit missing outcome or diagnosis for non-draft visit', () => {
      const invalid = {
        repairJobId: 'job_123',
        diagnosis: '',
        workPerformed: 'Looked at machine',
        outcome: '',
        isDraft: false,
      };
      const res = VisitCreateSchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });

    it('allows draft visit with only diagnosis entered', () => {
      const draft = {
        repairJobId: 'job_123',
        diagnosis: 'Compressor humming loudly, pending pressure gauge check',
        isDraft: true,
      };
      const res = VisitCreateSchema.safeParse(draft);
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.isDraft).toBe(true);
        expect(res.data.workPerformed).toBeUndefined();
        expect(res.data.outcome).toBeUndefined();
      }
    });

    it('rejects draft visit if diagnosis is completely empty', () => {
      const draft = {
        repairJobId: 'job_123',
        diagnosis: '',
        isDraft: true,
      };
      const res = VisitCreateSchema.safeParse(draft);
      expect(res.success).toBe(false);
    });
  });

  describe('Scheduled Visit & Follow-up in RepairJob Schema', () => {
    it('accepts scheduledDate, scheduledTime, and followUpDate in RepairJobCreateSchema', () => {
      const valid = {
        customerId: 'cust_123',
        applianceType: 'Refrigerator',
        problemDescription: 'Cooling compartment warm',
        scheduledDate: '2026-10-05T09:00:00.000Z',
        scheduledTime: '10:00 AM',
        followUpDate: '2026-10-10T12:00:00.000Z',
      };
      const res = RepairJobCreateSchema.safeParse(valid);
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.scheduledDate).toBeInstanceOf(Date);
        expect(res.data.scheduledTime).toBe('10:00 AM');
        expect(res.data.followUpDate).toBeInstanceOf(Date);
      }
    });
  });
});
