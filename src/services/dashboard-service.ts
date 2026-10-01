import prisma from '@/lib/prisma';
import { AuthenticatedUser } from '@/lib/auth';
import { JobStatus, Role } from '@prisma/client';

export async function getDashboardData(currentUser: AuthenticatedUser) {
  const isTechnician = currentUser.role === Role.TECHNICIAN;

  // Base filter: Technicians only see their own metrics/jobs
  const jobScope = isTechnician ? { technicianId: currentUser.id } : {};

  // Status counts from authoritative database state
  const [
    totalJobs,
    pendingJobs,
    scheduledJobs,
    inProgressJobs,
    waitingForPartsJobs,
    completedJobs,
    cancelledJobs,
    totalCustomers,
  ] = await Promise.all([
    prisma.repairJob.count({ where: jobScope }),
    prisma.repairJob.count({ where: { ...jobScope, status: JobStatus.PENDING } }),
    prisma.repairJob.count({ where: { ...jobScope, status: JobStatus.SCHEDULED } }),
    prisma.repairJob.count({ where: { ...jobScope, status: JobStatus.IN_PROGRESS } }),
    prisma.repairJob.count({ where: { ...jobScope, status: JobStatus.WAITING_FOR_PARTS } }),
    prisma.repairJob.count({ where: { ...jobScope, status: JobStatus.COMPLETED } }),
    prisma.repairJob.count({ where: { ...jobScope, status: JobStatus.CANCELLED } }),
    isTechnician ? Promise.resolve(0) : prisma.customer.count(),
  ]);

  const openJobs = pendingJobs + scheduledJobs + inProgressJobs + waitingForPartsJobs;

  // Recently created jobs
  const recentJobs = await prisma.repairJob.findMany({
    where: jobScope,
    take: 6,
    orderBy: { createdAt: 'desc' },
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      technician: { select: { id: true, name: true } },
    },
  });

  // Jobs requiring attention:
  // For staff: WAITING_FOR_PARTS, or unassigned PENDING jobs
  // For technician: their WAITING_FOR_PARTS jobs
  const jobsRequiringAttention = await prisma.repairJob.findMany({
    where: isTechnician
      ? { technicianId: currentUser.id, status: JobStatus.WAITING_FOR_PARTS }
      : {
          OR: [
            { status: JobStatus.WAITING_FOR_PARTS },
            { status: JobStatus.PENDING, technicianId: null },
          ],
        },
    take: 6,
    orderBy: { updatedAt: 'desc' },
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      technician: { select: { id: true, name: true } },
    },
  });

  // Upcoming scheduled jobs
  const upcomingJobs = await prisma.repairJob.findMany({
    where: {
      ...jobScope,
      status: JobStatus.SCHEDULED,
      preferredVisitDate: { not: null },
    },
    take: 6,
    orderBy: { preferredVisitDate: 'asc' },
    include: {
      customer: { select: { id: true, name: true, phone: true, address: true } },
      technician: { select: { id: true, name: true } },
    },
  });

  // Technician workload distribution (for management staff/owner)
  let technicianWorkload: Array<{
    id: string;
    name: string;
    activeCount: number;
    inProgressCount: number;
    waitingCount: number;
    phone: string | null;
  }> = [];

  if (!isTechnician) {
    const technicians = await prisma.user.findMany({
      where: { role: Role.TECHNICIAN, isActive: true },
      select: {
        id: true,
        name: true,
        phone: true,
        assignedJobs: {
          select: { status: true },
        },
      },
    });

    technicianWorkload = technicians.map((t) => {
      const activeCount = t.assignedJobs.filter(
        (j) =>
          j.status === JobStatus.PENDING ||
          j.status === JobStatus.SCHEDULED ||
          j.status === JobStatus.IN_PROGRESS ||
          j.status === JobStatus.WAITING_FOR_PARTS
      ).length;
      const inProgressCount = t.assignedJobs.filter(
        (j) => j.status === JobStatus.IN_PROGRESS
      ).length;
      const waitingCount = t.assignedJobs.filter(
        (j) => j.status === JobStatus.WAITING_FOR_PARTS
      ).length;

      return {
        id: t.id,
        name: t.name,
        phone: t.phone,
        activeCount,
        inProgressCount,
        waitingCount,
      };
    });
  }

  return {
    metrics: {
      totalJobs,
      openJobs,
      pendingJobs,
      scheduledJobs,
      inProgressJobs,
      waitingForPartsJobs,
      completedJobs,
      cancelledJobs,
      totalCustomers,
    },
    recentJobs,
    jobsRequiringAttention,
    upcomingJobs,
    technicianWorkload,
  };
}
