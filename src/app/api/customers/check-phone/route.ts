import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { checkCustomerPhoneDuplicates } from '@/services/customer-service';
import { apiSuccess, apiError, AppError } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    await requireAuth();

    const { searchParams } = new URL(request.url);
    const phone = searchParams.get('phone') || '';

    const matches = await checkCustomerPhoneDuplicates(phone);

    return apiSuccess({ matches });
  } catch (err: any) {
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to check phone duplicates', 'INTERNAL_ERROR', 500);
  }
}

