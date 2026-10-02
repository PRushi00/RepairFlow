import { z } from 'zod';
import { JobStatus, Role } from '@prisma/client';

// Common sanitizers & validators
export const phoneRegex = /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]{6,15}$/;

export const LoginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const CustomerCreateSchema = z.object({
  name: z.string().trim().min(2, 'Customer name must be at least 2 characters').max(100, 'Name too long'),
  phone: z
    .string()
    .trim()
    .min(7, 'Phone number must be at least 7 digits')
    .max(25, 'Phone number too long')
    .refine((val) => phoneRegex.test(val), {
      message: 'Please enter a valid phone number (e.g. +91 98765 43210 or 9876543210)',
    }),
  address: z.string().trim().min(5, 'Address must be at least 5 characters').max(300, 'Address too long'),
  notes: z.string().trim().max(1000, 'Notes cannot exceed 1000 characters').optional().nullable(),
});

export const CustomerUpdateSchema = CustomerCreateSchema.partial();

export const APPLIANCE_TYPES = [
  'Washing Machine',
  'Refrigerator',
  'Air Conditioner',
  'Microwave Oven',
  'Dishwasher',
  'Water Purifier',
  'Television',
  'Geyser / Water Heater',
  'Other Household Appliance',
] as const;

export const RepairJobCreateSchema = z.object({
  customerId: z.string().min(1, 'Customer is required'),
  technicianId: z.string().nullable().optional(),
  applianceType: z.string().trim().min(2, 'Appliance type is required').max(100, 'Appliance type too long'),
  problemDescription: z
    .string()
    .trim()
    .min(5, 'Problem description must be at least 5 characters')
    .max(2000, 'Problem description cannot exceed 2000 characters'),
  preferredVisitDate: z
    .string()
    .nullable()
    .optional()
    .transform((val) => (val ? new Date(val) : null)),
  scheduledDate: z
    .string()
    .nullable()
    .optional()
    .transform((val) => (val ? new Date(val) : null)),
  scheduledTime: z.string().trim().max(50).nullable().optional(),
  followUpDate: z
    .string()
    .nullable()
    .optional()
    .transform((val) => (val ? new Date(val) : null)),
  followUpNotes: z.string().trim().max(1000).nullable().optional(),
  status: z.nativeEnum(JobStatus).default(JobStatus.PENDING),
  notes: z.string().trim().max(2000, 'Notes cannot exceed 2000 characters').optional().nullable(),
});

export const RepairJobUpdateSchema = z.object({
  technicianId: z.string().nullable().optional(),
  applianceType: z.string().trim().min(2).max(100).optional(),
  problemDescription: z.string().trim().min(5).max(2000).optional(),
  preferredVisitDate: z
    .string()
    .nullable()
    .optional()
    .transform((val) => (val ? new Date(val) : null)),
  scheduledDate: z
    .string()
    .nullable()
    .optional()
    .transform((val) => (val ? new Date(val) : null)),
  scheduledTime: z.string().trim().max(50).nullable().optional(),
  followUpDate: z
    .string()
    .nullable()
    .optional()
    .transform((val) => (val ? new Date(val) : null)),
  followUpCompleted: z.boolean().optional(),
  followUpNotes: z.string().trim().max(1000).nullable().optional(),
  status: z.nativeEnum(JobStatus).optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const FollowUpUpdateSchema = z.object({
  followUpDate: z
    .string()
    .nullable()
    .optional()
    .transform((val) => (val ? new Date(val) : null)),
  followUpCompleted: z.boolean().optional(),
  followUpNotes: z.string().trim().max(1000).nullable().optional(),
});

export const AssignTechnicianSchema = z.object({
  technicianId: z.string().nullable(),
});

export const StatusTransitionSchema = z.object({
  status: z.nativeEnum(JobStatus),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const VisitCreateSchema = z
  .object({
    repairJobId: z.string().min(1, 'Repair job ID is required'),
    visitedAt: z
      .string()
      .optional()
      .transform((val) => (val ? new Date(val) : new Date())),
    diagnosis: z.string().trim().max(2000, 'Diagnosis cannot exceed 2000 characters'),
    workPerformed: z.string().trim().max(2000, 'Work performed cannot exceed 2000 characters').optional().nullable(),
    componentsReplaced: z
      .string()
      .trim()
      .max(1000, 'Components replaced cannot exceed 1000 characters')
      .optional()
      .nullable(),
    notes: z.string().trim().max(2000, 'Notes cannot exceed 2000 characters').optional().nullable(),
    outcome: z.string().trim().max(500, 'Outcome cannot exceed 500 characters').optional().nullable(),
    isDraft: z.boolean().default(false),
    updateJobStatus: z.nativeEnum(JobStatus).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.isDraft) {
      if (!data.diagnosis || data.diagnosis.length < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['diagnosis'],
          message: 'Please provide at least an initial note or diagnosis to save a draft.',
        });
      }
    } else {
      if (!data.diagnosis || data.diagnosis.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['diagnosis'],
          message: 'Diagnosis must be at least 3 characters for a completed visit.',
        });
      }
      if (!data.workPerformed || data.workPerformed.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['workPerformed'],
          message: 'Work performed must be at least 3 characters for a completed visit.',
        });
      }
      if (!data.outcome || data.outcome.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['outcome'],
          message: 'Outcome is required (e.g. Repair completed, Parts ordered) for a completed visit.',
        });
      }
    }
  });

export const VisitUpdateSchema = z
  .object({
    visitedAt: z
      .string()
      .optional()
      .transform((val) => (val ? new Date(val) : undefined)),
    diagnosis: z.string().trim().max(2000).optional(),
    workPerformed: z.string().trim().max(2000).optional().nullable(),
    componentsReplaced: z.string().trim().max(1000).optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    outcome: z.string().trim().max(500).optional().nullable(),
    isDraft: z.boolean().optional(),
    updateJobStatus: z.nativeEnum(JobStatus).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.isDraft === false) {
      if (!data.diagnosis || data.diagnosis.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['diagnosis'],
          message: 'Diagnosis must be at least 3 characters for a completed visit.',
        });
      }
      if (!data.workPerformed || data.workPerformed.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['workPerformed'],
          message: 'Work performed must be at least 3 characters for a completed visit.',
        });
      }
      if (!data.outcome || data.outcome.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['outcome'],
          message: 'Outcome is required for a completed visit.',
        });
      }
    }
  });

export type LoginInput = z.infer<typeof LoginSchema>;
export type CustomerCreateInput = z.infer<typeof CustomerCreateSchema>;
export type CustomerUpdateInput = z.infer<typeof CustomerUpdateSchema>;
export type RepairJobCreateInput = z.infer<typeof RepairJobCreateSchema>;
export type RepairJobUpdateInput = z.infer<typeof RepairJobUpdateSchema>;
export type FollowUpUpdateInput = z.infer<typeof FollowUpUpdateSchema>;
export type AssignTechnicianInput = z.infer<typeof AssignTechnicianSchema>;
export type StatusTransitionInput = z.infer<typeof StatusTransitionSchema>;
export type VisitCreateInput = z.infer<typeof VisitCreateSchema>;
export type VisitUpdateInput = z.infer<typeof VisitUpdateSchema>;
