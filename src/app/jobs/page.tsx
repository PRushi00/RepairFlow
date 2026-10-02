import React from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessionUser } from '@/lib/auth';
import { listJobs } from '@/services/job-service';
import { listTechnicians } from '@/services/technician-service';
import { AppLayout } from '@/components/AppLayout';
import { StatusBadge } from '@/components/StatusBadge';
import { JobStatus, Role } from '@prisma/client';
import { APPLIANCE_TYPES } from '@/lib/validation';
import {
  ClipboardList,
  PlusCircle,
  Search,
  Filter,
  User,
  Wrench,
  Calendar,
  History,
  Phone,
} from 'lucide-react';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface JobsPageProps {
  searchParams: Promise<{
    status?: string;
    technicianId?: string;
    applianceType?: string;
    search?: string;
    page?: string;
  }>;
}

export default async function JobsPage({ searchParams }: JobsPageProps) {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  const resolvedParams = await searchParams;
  const statusParam = resolvedParams.status;
  const status = statusParam && Object.values(JobStatus).includes(statusParam as JobStatus)
    ? (statusParam as JobStatus)
    : undefined;

  const technicianId = resolvedParams.technicianId || undefined;
  const applianceType = resolvedParams.applianceType || undefined;
  const search = resolvedParams.search || '';
  const page = parseInt(resolvedParams.page || '1', 10);
  const limit = 10;

  const isTechnician = user.role === Role.TECHNICIAN;
  const isStaffOrOwner = user.role === Role.OWNER || user.role === Role.STAFF;

  const forTechnicianId = isTechnician ? user.id : undefined;

  const [{ jobs, pagination }, technicians] = await Promise.all([
    listJobs({
      status,
      technicianId,
      applianceType,
      search,
      page,
      limit,
      forTechnicianId,
    }),
    isStaffOrOwner ? listTechnicians() : Promise.resolve([]),
  ]);

  return (
    <AppLayout user={user}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {isTechnician ? 'My Assigned Repair Jobs' : 'All Repair Jobs'}
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-slate-200 text-slate-700">
              {pagination.total} Total
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            {isTechnician
              ? 'Work orders assigned to you for field diagnosis and repair.'
              : 'Track repair lifecycle, status state transitions, and technician assignments.'}
          </p>
        </div>

        {isStaffOrOwner && (
          <Link href="/jobs/new" className="btn-primary self-start sm:self-auto">
            <PlusCircle className="w-4 h-4" />
            Create Repair Job
          </Link>
        )}
      </div>

      {/* Quick Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 mb-4 text-xs font-semibold">
        <Link
          href="/jobs"
          className={`px-3 py-1.5 rounded-lg border transition-colors ${
            !status && !technicianId
              ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          All Jobs
        </Link>

        {isStaffOrOwner && (
          <Link
            href="/jobs?technicianId=unassigned"
            className={`px-3 py-1.5 rounded-lg border transition-colors ${
              technicianId === 'unassigned'
                ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-rose-50 hover:text-rose-700'
            }`}
          >
            ⚠️ Unassigned Jobs
          </Link>
        )}

        <Link
          href="/jobs?status=SCHEDULED"
          className={`px-3 py-1.5 rounded-lg border transition-colors ${
            status === JobStatus.SCHEDULED
              ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Scheduled
        </Link>

        <Link
          href="/jobs?status=IN_PROGRESS"
          className={`px-3 py-1.5 rounded-lg border transition-colors ${
            status === JobStatus.IN_PROGRESS
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          In Progress
        </Link>

        <Link
          href="/jobs?status=WAITING_FOR_PARTS"
          className={`px-3 py-1.5 rounded-lg border transition-colors ${
            status === JobStatus.WAITING_FOR_PARTS
              ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Waiting for Parts
        </Link>

        <Link
          href="/jobs?status=COMPLETED"
          className={`px-3 py-1.5 rounded-lg border transition-colors ${
            status === JobStatus.COMPLETED
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Completed
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <div className="card p-4 mb-6 bg-white space-y-3">
        <form method="GET" action="/jobs" className="space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                name="search"
                defaultValue={search}
                placeholder="Search job number, customer, phone digits, or problem..."
                className="form-input pl-10"
              />
            </div>

            <button type="submit" className="btn-secondary self-start md:self-auto">
              Search
            </button>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Filter className="w-3.5 h-3.5" />
              Filters:
            </div>

            {/* Status Filter */}
            <select
              name="status"
              defaultValue={status || ''}
              className="text-xs rounded-lg border border-slate-300 bg-white py-1.5 px-2.5 text-slate-700 focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            >
              <option value="">All Statuses</option>
              {Object.values(JobStatus).map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>

            {/* Technician Filter (for Staff/Owner) */}
            {isStaffOrOwner && (
              <select
                name="technicianId"
                defaultValue={technicianId || ''}
                className="text-xs rounded-lg border border-slate-300 bg-white py-1.5 px-2.5 text-slate-700 focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              >
                <option value="">All Technicians</option>
                <option value="unassigned">-- Unassigned Jobs --</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.activeJobs} active jobs)
                  </option>
                ))}
              </select>
            )}

            {/* Appliance Type Filter */}
            <select
              name="applianceType"
              defaultValue={applianceType || ''}
              className="text-xs rounded-lg border border-slate-300 bg-white py-1.5 px-2.5 text-slate-700 focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            >
              <option value="">All Appliances</option>
              {APPLIANCE_TYPES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>

            <button type="submit" className="text-xs font-semibold text-brand-600 hover:text-brand-800">
              Apply Filters
            </button>

            {(status || technicianId || applianceType || search) && (
              <Link href="/jobs" className="text-xs text-slate-400 hover:text-slate-600 ml-auto">
                Reset all filters
              </Link>
            )}
          </div>
        </form>
      </div>

      {/* Jobs Table */}
      <div className="card">
        {jobs.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
              <ClipboardList className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">No repair jobs found</h3>
            <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
              {isTechnician
                ? 'No repair jobs matching this filter are currently assigned to you.'
                : 'No repair jobs matched your criteria. You can create a new job anytime.'}
            </p>
            {isStaffOrOwner && (
              <div className="mt-6">
                <Link href="/jobs/new" className="btn-primary">
                  <PlusCircle className="w-4 h-4" />
                  Create Repair Job
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3.5">Job Number</th>
                  <th className="px-6 py-3.5">Customer & Location</th>
                  <th className="px-6 py-3.5">Appliance & Problem</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Technician</th>
                  <th className="px-6 py-3.5 text-center">Visits</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4">
                      <Link
                        href={`/jobs/${job.id}`}
                        className="font-extrabold text-slate-900 hover:text-brand-600 transition-colors block"
                      >
                        {job.jobNumber}
                      </Link>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {new Date(job.createdAt).toLocaleDateString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <Link
                        href={`/customers/${job.customer.id}`}
                        className="font-semibold text-slate-900 hover:underline block"
                      >
                        {job.customer.name}
                      </Link>
                      <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3 text-emerald-600" />
                        <a href={`tel:${job.customer.phone}`} className="font-mono text-emerald-700 hover:underline">
                          {job.customer.phone}
                        </a>
                      </div>
                    </td>

                    <td className="px-6 py-4 max-w-xs">
                      <div className="font-semibold text-slate-800 text-xs">{job.applianceType}</div>
                      <div className="text-xs text-slate-600 line-clamp-1 mt-0.5">
                        {job.problemDescription}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <StatusBadge status={job.status} size="sm" />
                    </td>

                    <td className="px-6 py-4 text-xs">
                      {job.technician ? (
                        <div className="font-medium text-slate-800 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          {job.technician.name}
                        </div>
                      ) : (
                        <span className="text-rose-600 font-semibold text-xs">Unassigned</span>
                      )}
                    </td>

                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                        <History className="w-3 h-3 text-slate-500" />
                        {job._count.visits}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <Link href={`/jobs/${job.id}`} className="btn-secondary py-1 px-3 text-xs">
                        Open Job &rarr;
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Server Pagination */}
        {jobs.length > 0 && (
          <div className="border-t border-slate-200">
            <div className="flex items-center justify-between p-4">
              <div className="text-xs text-slate-500">
                Page <span className="font-semibold text-slate-800">{pagination.page}</span> of{' '}
                <span className="font-semibold text-slate-800">{pagination.totalPages}</span> ({pagination.total} records)
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/jobs?search=${encodeURIComponent(search)}&status=${status || ''}&technicianId=${technicianId || ''}&applianceType=${applianceType || ''}&page=${pagination.page - 1}`}
                  className={`btn-secondary py-1 px-3 text-xs ${pagination.page <= 1 ? 'pointer-events-none opacity-40' : ''}`}
                >
                  Previous
                </Link>
                <Link
                  href={`/jobs?search=${encodeURIComponent(search)}&status=${status || ''}&technicianId=${technicianId || ''}&applianceType=${applianceType || ''}&page=${pagination.page + 1}`}
                  className={`btn-secondary py-1 px-3 text-xs ${pagination.page >= pagination.totalPages ? 'pointer-events-none opacity-40' : ''}`}
                >
                  Next
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
