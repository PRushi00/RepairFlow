import { apiSuccess, apiError } from '@/lib/api-response';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return apiError('Not authenticated', 'UNAUTHORIZED', 401);
  }
  return apiSuccess({ user });
}
