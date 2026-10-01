import { NextRequest } from 'next/server';
import { apiSuccess, apiError, AppError } from '@/lib/api-response';
import { requireAuth, requireStaffOrOwner } from '@/lib/auth';
import { getCustomerById, updateCustomer } from '@/services/customer-service';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await params;
    const customer = await getCustomerById(id);
    return apiSuccess(customer);
  } catch (err: any) {
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to fetch customer', 'INTERNAL_ERROR', 500);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireStaffOrOwner();
    const { id } = await params;
    const body = await req.json();
    const updated = await updateCustomer(id, body);
    return apiSuccess(updated);
  } catch (err: any) {
    if (err.name === 'ZodError') {
      return apiError('Validation failed', 'VALIDATION_ERROR', 400, err.errors);
    }
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to update customer', 'INTERNAL_ERROR', 500);
  }
}
