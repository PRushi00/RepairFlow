import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { Role } from '@prisma/client';
import prisma from './prisma';
import { AppError } from './api-response';

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: Role;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  phone: string | null;
  isActive: boolean;
}

const COOKIE_NAME = 'repairflow_session';
const SESSION_DURATION_SECONDS = 7 * 24 * 60 * 60; // 7 days

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET || 'repairflow-dev-secret-key-at-least-32-chars-long';
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload as unknown as SessionPayload;
  } catch (err) {
    return null;
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_DURATION_SECONDS,
    path: '/',
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

/**
 * Authoritative Current User Resolution
 * Extracts JWT token, verifies signature, and re-validates against database.
 */
export async function getSessionUser(): Promise<AuthenticatedUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifySessionToken(token);
    if (!payload?.userId) return null;

    // Database is authoritative
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      return null;
    }

    return user;
  } catch (error) {
    return null;
  }
}

/**
 * Guard: Requires any authenticated active user
 */
export async function requireAuth(): Promise<AuthenticatedUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AppError('Authentication required. Please sign in.', 'UNAUTHORIZED', 401);
  }
  return user;
}

/**
 * Guard: Requires OWNER or STAFF role
 */
export async function requireStaffOrOwner(): Promise<AuthenticatedUser> {
  const user = await requireAuth();
  if (user.role !== Role.OWNER && user.role !== Role.STAFF) {
    throw new AppError(
      'Access denied. Only management staff or owners may perform this action.',
      'FORBIDDEN',
      403
    );
  }
  return user;
}

/**
 * Guard: Verifies that technician is assigned to the specific job or user is Staff/Owner
 */
export async function assertCanAccessJob(
  job: { id: string; technicianId: string | null },
  user: AuthenticatedUser
): Promise<void> {
  if (user.role === Role.OWNER || user.role === Role.STAFF) {
    return; // Staff & Owner can access all jobs
  }

  if (user.role === Role.TECHNICIAN) {
    if (job.technicianId !== user.id) {
      throw new AppError(
        'Access denied. You are not authorized to view or modify this repair job.',
        'FORBIDDEN',
        403
      );
    }
    return;
  }

  throw new AppError('Access denied.', 'FORBIDDEN', 403);
}
