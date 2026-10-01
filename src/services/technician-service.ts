import prisma from '@/lib/prisma';
import { AppError } from '@/lib/api-response';
import { JobStatus, Role } from '@prisma/client';

export async function listTechnicians() {
  const technicians = await prisma.user.findMany({
    where: { role: Role.TECHNICIAN },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      isActive: true,
      createdAt: true,
      assignedJobs: {
        select: {
          id: true,
          status: true,
        },
      },
    },
  });

  return technicians.map((tech) => {
    const totalJobs = tech.assignedJobs.length;
    const activeJobs = tech.assignedJobs.filter(
      (j) =>
        j.status === JobStatus.PENDING ||
        j.status === JobStatus.SCHEDULED ||
        j.status === JobStatus.IN_PROGRESS ||
        j.status === JobStatus.WAITING_FOR_PARTS
    ).length;
    const inProgressJobs = tech.assignedJobs.filter(
      (j) => j.status === JobStatus.IN_PROGRESS
    ).length;
    const completedJobs = tech.assignedJobs.filter(
      (j) => j.status === JobStatus.COMPLETED
    ).length;

    return {
      id: tech.id,
      name: tech.name,
      email: tech.email,
      phone: tech.phone,
      isActive: tech.isActive,
      totalJobs,
      activeJobs,
      inProgressJobs,
      completedJobs,
    };
  });
}

export async function getTechnicianById(id: string) {
  if (!id) throw new AppError('Technician ID is required', 'INVALID_ID', 400);

  const tech = await prisma.user.findUnique({
    where: { id },
    include: {
      assignedJobs: {
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: { id: true, name: true, phone: true },
          },
        },
      },
    },
  });

  if (!tech || tech.role !== Role.TECHNICIAN) {
    throw new AppError('Technician not found', 'NOT_FOUND', 404);
  }

  return tech;
}
