import { NextRequest } from 'next/server';
import { apiSuccess, apiError, AppError } from '@/lib/api-response';
import { requireAuth, requireStaffOrOwner } from '@/lib/auth';
import { listJobs, createJob } from '@/services/job-service';
import { JobStatus, Role } from '@prisma/client';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(req.url);

    const statusParam = searchParams.get('status');
    const status = statusParam && Object.values(JobStatus).includes(statusParam as JobStatus)
      ? (statusParam as JobStatus)
      : undefined;

    const technicianId = searchParams.get('technicianId') || undefined;
    const applianceType = searchParams.get('applianceType') || undefined;
    const search = searchParams.get('search') || undefined;
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '10', 10);

    // If logged in as technician, enforce server-side job scoping
    const forTechnicianId = user.role === Role.TECHNICIAN ? user.id : undefined;

    const result = await listJobs({
      status,
      technicianId,
      applianceType,
      search,
      page,
      limit,
      forTechnicianId,
    });

    return apiSuccess(result);
  } catch (err: any) {
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to list repair jobs', 'INTERNAL_ERROR', 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireStaffOrOwner(); // Only staff or owner can create repair jobs
    const body = await req.json();
    const job = await createJob(body);
    return apiSuccess(job, 201);
  } catch (err: any) {
    if (err.name === 'ZodError') {
      return apiError('Validation failed', 'VALIDATION_ERROR', 400, err.errors);
    }
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to create repair job', 'INTERNAL_ERROR', 500);
  }
}
