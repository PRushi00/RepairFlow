import { apiSuccess, apiError, AppError } from '@/lib/api-response';
import { requireAuth } from '@/lib/auth';
import { getDashboardData } from '@/services/dashboard-service';

export async function GET() {
  try {
    const user = await requireAuth();
    const data = await getDashboardData(user);
    return apiSuccess(data);
  } catch (err: any) {
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to fetch dashboard data', 'INTERNAL_ERROR', 500);
  }
}
