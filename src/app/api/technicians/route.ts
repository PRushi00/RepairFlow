import { apiSuccess, apiError, AppError } from '@/lib/api-response';
import { requireAuth } from '@/lib/auth';
import { listTechnicians } from '@/services/technician-service';

export async function GET() {
  try {
    await requireAuth();
    const technicians = await listTechnicians();
    return apiSuccess(technicians);
  } catch (err: any) {
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to list technicians', 'INTERNAL_ERROR', 500);
  }
}
