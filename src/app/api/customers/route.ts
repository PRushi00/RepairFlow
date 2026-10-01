import { NextRequest } from 'next/server';
import { apiSuccess, apiError, AppError } from '@/lib/api-response';
import { requireAuth, requireStaffOrOwner } from '@/lib/auth';
import { listCustomers, createCustomer } from '@/services/customer-service';

export async function GET(req: NextRequest) {
  try {
    await requireAuth(); // Technicians and staff can search/list customers
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '10', 10);

    const result = await listCustomers({ search, page, limit });
    return apiSuccess(result);
  } catch (err: any) {
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to list customers', 'INTERNAL_ERROR', 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireStaffOrOwner(); // Only staff/owner can create customers
    const body = await req.json();
    const customer = await createCustomer(body);
    return apiSuccess(customer, 201);
  } catch (err: any) {
    if (err.name === 'ZodError') {
      return apiError('Validation failed', 'VALIDATION_ERROR', 400, err.errors);
    }
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to create customer', 'INTERNAL_ERROR', 500);
  }
}
