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

  const rawTerm = search.trim();
  const isPhoneSearch = /^[\d\s+\-()]+$/.test(rawTerm);
  const digitTerm = rawTerm.replace(/[^0-9]/g, '');

  const orConditions: Prisma.CustomerWhereInput[] = [];

  if (rawTerm) {
    orConditions.push(
      { name: { contains: rawTerm, mode: 'insensitive' } },
      { phone: { contains: rawTerm, mode: 'insensitive' } },
      { address: { contains: rawTerm, mode: 'insensitive' } }
    );

    // If user entered a phone-like search string with at least 3 digits, match normalized phone numbers
    if (isPhoneSearch && digitTerm.length >= 3) {
      try {
        const phoneMatches = await prisma.$queryRaw<{ id: string }[]>`
          SELECT id FROM "Customer" WHERE regexp_replace(phone, '[^0-9]', '', 'g') LIKE ${'%' + digitTerm + '%'}
        `;
        if (phoneMatches.length > 0) {
          orConditions.push({ id: { in: phoneMatches.map((c) => c.id) } });
        }
      } catch (err) {
        // Fallback to substring match
        orConditions.push({ phone: { contains: digitTerm, mode: 'insensitive' } });
      }
    }
  }

  const where: Prisma.CustomerWhereInput = orConditions.length > 0 ? { OR: orConditions } : {};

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

/**
 * Check if existing customers match the supplied phone number (exact or partial)
 * Used in the customer creation workflow to prevent accidental duplicates.
 */
export async function checkCustomerPhoneDuplicates(phone: string) {
  if (!phone || phone.trim().length < 3) {
    return [];
  }

  const rawPhone = phone.trim();
  const digits = rawPhone.replace(/[^0-9]/g, '');

  if (digits.length >= 3) {
    try {
      const rawMatches = await prisma.$queryRaw<{ id: string; name: string; phone: string; address: string }[]>`
        SELECT id, name, phone, address FROM "Customer"
        WHERE regexp_replace(phone, '[^0-9]', '', 'g') LIKE ${'%' + digits + '%'}
        LIMIT 5
      `;

      if (rawMatches.length > 0) {
        const ids = rawMatches.map((m) => m.id);
        const customersWithCount = await prisma.customer.findMany({
          where: { id: { in: ids } },
          select: {
            id: true,
            name: true,
            phone: true,
            address: true,
            _count: {
              select: { repairJobs: true },
            },
          },
        });
        return customersWithCount;
      }
    } catch (err) {
      // Fallback to standard query if raw regex fails
    }
  }

  const orConditions: Prisma.CustomerWhereInput[] = [
    { phone: { contains: rawPhone, mode: 'insensitive' } },
  ];

  if (digits.length >= 3 && digits !== rawPhone) {
    orConditions.push({ phone: { contains: digits, mode: 'insensitive' } });
  }

  const matches = await prisma.customer.findMany({
    where: { OR: orConditions },
    take: 5,
    select: {
      id: true,
      name: true,
      phone: true,
      address: true,
      _count: {
        select: { repairJobs: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return matches;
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
