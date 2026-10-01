import { NextRequest } from 'next/server';
import { apiSuccess, apiError, AppError } from '@/lib/api-response';
import { requireAuth } from '@/lib/auth';
import { listVisitsByJob, createVisit } from '@/services/visit-service';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    const visits = await listVisitsByJob(id, user);
    return apiSuccess(visits);
  } catch (err: any) {
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to fetch visits', 'INTERNAL_ERROR', 500);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    const body = await req.json();

    // Force repairJobId from URL parameter
    const visitData = {
      ...body,
      repairJobId: id,
    };

    const visit = await createVisit(visitData, user);
    return apiSuccess(visit, 201);
  } catch (err: any) {
    if (err.name === 'ZodError') {
      return apiError('Validation failed', 'VALIDATION_ERROR', 400, err.errors);
    }
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to record visit', 'INTERNAL_ERROR', 500);
  }
}
