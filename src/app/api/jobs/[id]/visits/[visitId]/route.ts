import { NextRequest } from 'next/server';
import { apiSuccess, apiError, AppError } from '@/lib/api-response';
import { requireAuth } from '@/lib/auth';
import { updateVisit } from '@/services/visit-service';
import prisma from '@/lib/prisma';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; visitId: string }> }
) {
  try {
    const user = await requireAuth();
    const { id, visitId } = await params;

    const visit = await prisma.visit.findUnique({
      where: { id: visitId, repairJobId: id },
      include: {
        technician: {
          select: { id: true, name: true, phone: true, email: true },
        },
      },
    });

    if (!visit) {
      return apiError('Visit not found', 'NOT_FOUND', 404);
    }

    return apiSuccess(visit);
  } catch (err: any) {
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to fetch visit', 'INTERNAL_ERROR', 500);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; visitId: string }> }
) {
  try {
    const user = await requireAuth();
    const { id, visitId } = await params;
    const body = await req.json();

    const updated = await updateVisit(visitId, body, user);
    return apiSuccess(updated);
  } catch (err: any) {
    if (err.name === 'ZodError') {
      return apiError('Validation failed', 'VALIDATION_ERROR', 400, err.errors);
    }
    if (err instanceof AppError) {
      return apiError(err.message, err.code, err.statusCode, err.details);
    }
    return apiError(err.message || 'Failed to update visit', 'INTERNAL_ERROR', 500);
  }
}

export { PATCH as PUT };

