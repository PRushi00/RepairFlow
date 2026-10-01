import { NextRequest } from 'next/server';
import { apiSuccess, apiError, AppError } from '@/lib/api-response';
import { requireAuth } from '@/lib/auth';
import { transitionJobStatus } from '@/services/job-service';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    const body = await req.json();
    const updated = await transitionJobStatus(id, body, user);
    return apiSuccess(updated);
  } catch (err: any) {
    if (err.name === 'ZodError') {
      return apiError('Validation failed', 'VALIDATION_ERROR', 400, err.errors);
    }
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to update job status', 'INTERNAL_ERROR', 500);
  }
}
