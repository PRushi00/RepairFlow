import prisma from '@/lib/prisma';
import { CustomerCreateSchema, CustomerUpdateSchema } from '@/lib/validation';
import { AppError } from '@/lib/api-response';
import { Prisma } from '@prisma/client';

export interface CustomerListParams {
  search?: string;
  page?: number;
  limit?: number;
}

export async function listCustomers({ search = '', page = 1, limit = 10 }: CustomerListParams) {
  const currentPage = Math.max(1, page);
  const take = Math.min(50, Math.max(1, limit));
  const skip = (currentPage - 1) * take;

  const where: Prisma.CustomerWhereInput = search.trim()
    ? {
        OR: [
          { name: { contains: search.trim(), mode: 'insensitive' } },
          { phone: { contains: search.trim(), mode: 'insensitive' } },
          { address: { contains: search.trim(), mode: 'insensitive' } },
        ],
      }
    : {};

  const [total, customers] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { repairJobs: true },
        },
      },
    }),
  ]);

  return {
    customers,
    pagination: {
      page: currentPage,
      limit: take,
      total,
      totalPages: Math.ceil(total / take) || 1,
    },
  };
}

export async function getCustomerById(id: string) {
  if (!id) {
    throw new AppError('Customer ID is required', 'INVALID_ID', 400);
  }

  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      repairJobs: {
        orderBy: { createdAt: 'desc' },
        include: {
          technician: {
            select: { id: true, name: true, phone: true, email: true },
          },
          visits: {
            orderBy: { visitedAt: 'desc' },
            include: {
              technician: {
                select: { id: true, name: true },
              },
            },
          },
        },
      },
    },
  });

  if (!customer) {
    throw new AppError(`Customer with ID "${id}" was not found`, 'NOT_FOUND', 404);
  }

  return customer;
}

export async function createCustomer(input: unknown) {
  const parsed = CustomerCreateSchema.parse(input);

  const customer = await prisma.customer.create({
    data: {
      name: parsed.name,
      phone: parsed.phone,
      address: parsed.address,
      notes: parsed.notes || null,
    },
  });

  return customer;
}

export async function updateCustomer(id: string, input: unknown) {
  if (!id) {
    throw new AppError('Customer ID is required', 'INVALID_ID', 400);
  }

  await getCustomerById(id); // Asserts existence

  const parsed = CustomerUpdateSchema.parse(input);

  const updated = await prisma.customer.update({
    where: { id },
    data: {
      ...(parsed.name !== undefined ? { name: parsed.name } : {}),
      ...(parsed.phone !== undefined ? { phone: parsed.phone } : {}),
      ...(parsed.address !== undefined ? { address: parsed.address } : {}),
      ...(parsed.notes !== undefined ? { notes: parsed.notes } : {}),
    },
  });

  return updated;
}
