import { NextRequest } from 'next/server';
import { requireStaffOrOwner } from '@/lib/auth';
import { updateFollowUp } from '@/services/job-service';
import { apiSuccess, apiError, AppError } from '@/lib/api-response';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireStaffOrOwner();
    const { id } = await params;
    const body = await request.json();

    const job = await updateFollowUp(id, body, user);

    return apiSuccess(job);
  } catch (err: any) {
    if (err.name === 'ZodError') {
      return apiError('Validation failed', 'VALIDATION_ERROR', 400, err.errors);
    }
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to update follow-up', 'INTERNAL_ERROR', 500);
  }
}

