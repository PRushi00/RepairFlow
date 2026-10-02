import prisma from '@/lib/prisma';
import { AuthenticatedUser } from '@/lib/auth';
import { JobStatus, Role } from '@prisma/client';

export async function getDashboardData(currentUser: AuthenticatedUser) {
  const isTechnician = currentUser.role === Role.TECHNICIAN;

  // Base filter: Technicians only see their own metrics/jobs
  const jobScope = isTechnician ? { technicianId: currentUser.id } : {};

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const threeDaysAgo = new Date(todayStart.getTime() - 3 * 24 * 60 * 60 * 1000);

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

  // 1. TODAY'S SCHEDULED VISITS
  // Active jobs scheduled for today (excluding completed/cancelled)
  const todayScheduledJobs = await prisma.repairJob.findMany({
    where: {
      ...jobScope,
      status: { notIn: [JobStatus.COMPLETED, JobStatus.CANCELLED] },
      OR: [
        {
          scheduledDate: {
            gte: todayStart,
            lte: todayEnd,
          },
        },
        {
          scheduledDate: null,
          preferredVisitDate: {
            gte: todayStart,
            lte: todayEnd,
          },
        },
      ],
    },
    orderBy: [
      { scheduledTime: 'asc' },
      { scheduledDate: 'asc' },
      { preferredVisitDate: 'asc' },
    ],
    include: {
      customer: { select: { id: true, name: true, phone: true, address: true } },
      technician: { select: { id: true, name: true, phone: true } },
    },
  });

  // 2. REQUIRES ATTENTION:
  // a) Waiting-for-parts jobs exceeding 3 calendar days
  const allWaitingJobs = await prisma.repairJob.findMany({
    where: {
      ...jobScope,
      status: JobStatus.WAITING_FOR_PARTS,
    },
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      technician: { select: { id: true, name: true, phone: true } },
    },
    orderBy: { updatedAt: 'asc' },
  });

  const waitingForPartsOverdue = allWaitingJobs
    .map((job) => {
      const since = job.waitingForPartsSince || job.updatedAt;
      const daysWaiting = Math.floor((now.getTime() - new Date(since).getTime()) / (1000 * 60 * 60 * 24));
      return {
        ...job,
        daysWaiting,
        waitingSince: since,
      };
    })
    .filter((job) => job.daysWaiting > 3);

  // b) Overdue follow-ups: follow-up date has passed and follow-up is not completed
  const overdueFollowUps = await prisma.repairJob.findMany({
    where: {
      ...jobScope,
      followUpDate: {
        lt: todayStart,
      },
      followUpCompleted: false,
      status: { notIn: [JobStatus.COMPLETED, JobStatus.CANCELLED] },
    },
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      technician: { select: { id: true, name: true } },
    },
    orderBy: { followUpDate: 'asc' },
  });

  // c) Unassigned jobs (staff/owner view only)
  const unassignedJobs = isTechnician
    ? []
    : await prisma.repairJob.findMany({
        where: {
          technicianId: null,
          status: { in: [JobStatus.PENDING, JobStatus.SCHEDULED] },
        },
        include: {
          customer: { select: { id: true, name: true, phone: true, address: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

  // 3. TECHNICIAN WORKLOAD DISTRIBUTION
  let technicianWorkload: Array<{
    id: string;
    name: string;
    phone: string | null;
    activeCount: number;
    inProgressCount: number;
    waitingCount: number;
    scheduledTodayCount: number;
  }> = [];

  if (!isTechnician) {
    const technicians = await prisma.user.findMany({
      where: { role: Role.TECHNICIAN, isActive: true },
      select: {
        id: true,
        name: true,
        phone: true,
        assignedJobs: {
          select: {
            id: true,
            status: true,
            scheduledDate: true,
            preferredVisitDate: true,
          },
        },
      },
      orderBy: { name: 'asc' },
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

      const scheduledTodayCount = t.assignedJobs.filter((j) => {
        const d = j.scheduledDate || j.preferredVisitDate;
        return (
          (j.status === JobStatus.SCHEDULED || j.status === JobStatus.IN_PROGRESS) &&
          d &&
          new Date(d) >= todayStart &&
          new Date(d) <= todayEnd
        );
      }).length;

      return {
        id: t.id,
        name: t.name,
        phone: t.phone,
        activeCount,
        activeJobs: activeCount,
        inProgressCount,
        waitingCount,
        scheduledTodayCount,
      };
    });
  }

  // Recently created jobs for activity log
  const recentJobs = await prisma.repairJob.findMany({
    where: jobScope,
    take: 5,
    orderBy: { createdAt: 'desc' },
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      technician: { select: { id: true, name: true } },
    },
  });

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
      attentionTotal:
        waitingForPartsOverdue.length + overdueFollowUps.length + unassignedJobs.length,
    },
    todayScheduledJobs,
    todayVisits: todayScheduledJobs,
    requiresAttention: {
      waitingForPartsOverdue,
      overdueFollowUps,
      unassignedJobs,
    },
    attentionList: waitingForPartsOverdue,
    overdueFollowUps,
    technicianWorkload,
    recentJobs,
  };
}
