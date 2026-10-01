import { NextRequest } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api-response';
import { LoginSchema } from '@/lib/validation';
import { createSessionToken, setSessionCookie, verifyPassword } from '@/lib/auth';
import prisma from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = LoginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      return apiError('Invalid email or password', 'INVALID_CREDENTIALS', 401);
    }

    if (!user.isActive) {
      return apiError('Your account has been deactivated. Please contact the owner.', 'FORBIDDEN', 403);
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return apiError('Invalid email or password', 'INVALID_CREDENTIALS', 401);
    }

    const token = await createSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    await setSessionCookie(token);

    return apiSuccess({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
      },
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return apiError('Validation error', 'VALIDATION_ERROR', 400, error.errors);
    }
    return apiError(error.message || 'Authentication failed', 'INTERNAL_ERROR', 500);
  }
}
