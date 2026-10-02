import React from 'react';
import { notFound, redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { getJobById } from '@/services/job-service';
import { listTechnicians } from '@/services/technician-service';
import { JobDetailView } from './JobDetailView';
import { Role } from '@prisma/client';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface JobDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  const { id } = await params;

  let job;
  try {
    job = await getJobById(id, user);
  } catch (err: any) {
    // If not found or forbidden, handle appropriately
    if (err.statusCode === 403) {
      redirect('/jobs');
    }
    notFound();
  }

  const technicians =
    user.role === Role.OWNER || user.role === Role.STAFF
      ? await listTechnicians()
      : [];

  return (
    <JobDetailView
      initialJob={job}
      technicians={technicians}
      currentUser={user}
    />
  );
}
