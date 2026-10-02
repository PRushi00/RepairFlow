import React from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessionUser } from '@/lib/auth';
import { getDashboardData } from '@/services/dashboard-service';
import { AppLayout } from '@/components/AppLayout';
import { StatusBadge } from '@/components/StatusBadge';
import {
  Wrench,
  Clock,
  Calendar,
  AlertCircle,
  Package,
  CheckCircle2,
  PlusCircle,
  UserPlus,
  ArrowRight,
  UserCheck,
  Phone,
  MapPin,
  ClipboardList,
  AlertTriangle,
  Bell,
  UserX,
} from 'lucide-react';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  const data = await getDashboardData(user);
  const isTechnician = user.role === 'TECHNICIAN';

  const {
    todayScheduledJobs,
    requiresAttention,
    technicianWorkload,
    metrics,
  } = data;

  return (
    <AppLayout user={user}>
      {/* Top Welcome & Quick Actions Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Operational Dashboard
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-slate-200 text-slate-700">
              {user.role}
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Welcome back, <span className="font-semibold text-slate-900">{user.name}</span>. Daily dispatch and workload snapshot.
          </p>
        </div>

        {!isTechnician && (
          <div className="flex items-center gap-3">
            <Link href="/customers/new" className="btn-secondary">
              <UserPlus className="w-4 h-4 text-slate-500" />
              Add Customer
            </Link>
            <Link href="/jobs/new" className="btn-primary">
              <PlusCircle className="w-4 h-4" />
              Create Repair Job
            </Link>
          </div>
        )}
      </div>

      {/* SECTION 1: TODAY'S SCHEDULED VISITS */}
      <div className="card mb-8 border-2 border-brand-200 bg-gradient-to-b from-brand-50/30 to-white">
        <div className="p-5 border-b border-brand-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-brand-600" />
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Today&apos;s Scheduled Visits
              </h2>
              <p className="text-xs text-slate-500">
                Confirmed field appointments scheduled for today
              </p>
            </div>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-brand-100 text-brand-800">
            {todayScheduledJobs.length} Today
          </span>
        </div>

        {todayScheduledJobs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No technician visits scheduled for today yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {todayScheduledJobs.map((job) => (
              <div
                key={job.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-20 flex-shrink-0 text-center py-1.5 px-2 bg-slate-100 rounded-lg border border-slate-200">
                    <span className="text-xs font-black text-slate-800 font-mono block">
                      {job.scheduledTime || 'Flexible'}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/jobs/${job.id}`}
                        className="font-extrabold text-sm text-slate-900 hover:text-brand-600 transition-colors"
                      >
                        {job.jobNumber}
                      </Link>
                      <StatusBadge status={job.status} size="sm" />
                      <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                        {job.applianceType}
                      </span>
                    </div>

                    <div className="text-xs text-slate-700 flex flex-wrap items-center gap-1.5 font-medium">
                      <span className="text-brand-700 font-bold">
                        {job.technician?.name || 'Unassigned'}
                      </span>
                      <span className="text-slate-400">&rarr;</span>
                      <span className="text-slate-900 font-bold">{job.customer.name}</span>
                      <span className="text-slate-400">&bull;</span>
                      <span className="text-slate-500 truncate max-w-xs">{job.customer.address}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <a
                    href={`tel:${job.customer.phone}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    Call Customer
                  </a>

                  <Link
                    href={`/jobs/${job.id}`}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded hover:bg-slate-100"
                  >
                    Open Job &rarr;
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 2: REQUIRES ATTENTION & OPERATIONAL SUMMARY */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        {/* Left 2 Cols: Requires Attention (Parts >3d, Overdue Follow-ups, Unassigned) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-rose-500" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">Requires Attention</h2>
                  <p className="text-xs text-slate-500">
                    High-priority items needing management or dispatch action
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                  metrics.attentionTotal > 0
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {metrics.attentionTotal} Action Items
              </span>
            </div>

            <div className="p-5 space-y-6">
              {/* Alert Category A: Waiting for Parts > 3 Days */}
              <div>
                <h3 className="text-xs font-bold text-purple-900 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-purple-600" />
                    Waiting for Parts Exceeding 3 Days ({requiresAttention.waitingForPartsOverdue.length})
                  </span>
                  <span className="text-[11px] font-normal text-purple-700">Threshold: &gt; 3 calendar days</span>
                </h3>

                {requiresAttention.waitingForPartsOverdue.length === 0 ? (
                  <p className="text-xs text-slate-400 italic bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    No jobs currently exceeding 3 calendar days waiting for parts.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {requiresAttention.waitingForPartsOverdue.map((j) => (
                      <div
                        key={j.id}
                        className="p-3 rounded-xl bg-purple-50/70 border border-purple-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/jobs/${j.id}`}
                              className="font-extrabold text-sm text-slate-900 hover:underline"
                            >
                              {j.jobNumber}
                            </Link>
                            <span className="px-2 py-0.5 rounded font-black text-rose-700 bg-rose-100 border border-rose-200 text-[11px]">
                              {j.daysWaiting} days waiting
                            </span>
                            <span className="text-slate-600 font-semibold">{j.applianceType}</span>
                          </div>
                          <div className="text-slate-600">
                            Customer: <span className="font-semibold text-slate-800">{j.customer.name}</span> &bull; Tech: <span className="font-semibold text-slate-800">{j.technician?.name || 'Unassigned'}</span>
                          </div>
                        </div>

                        <Link
                          href={`/jobs/${j.id}`}
                          className="btn-primary text-xs py-1 px-3 bg-purple-600 hover:bg-purple-700 text-white self-start sm:self-center"
                        >
                          Check Status &rarr;
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Alert Category B: Overdue Follow-ups */}
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold text-amber-900 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Bell className="w-4 h-4 text-amber-600" />
                    Overdue Follow-ups ({requiresAttention.overdueFollowUps.length})
                  </span>
                  <span className="text-[11px] font-normal text-amber-700">Past target date</span>
                </h3>

                {requiresAttention.overdueFollowUps.length === 0 ? (
                  <p className="text-xs text-slate-400 italic bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    No overdue customer follow-ups.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {requiresAttention.overdueFollowUps.map((j) => (
                      <div
                        key={j.id}
                        className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/jobs/${j.id}`}
                              className="font-extrabold text-sm text-slate-900 hover:underline"
                            >
                              {j.jobNumber}
                            </Link>
                            <span className="px-2 py-0.5 rounded font-black text-rose-700 bg-rose-100 border border-rose-200 text-[11px]">
                              Due: {new Date(j.followUpDate!).toLocaleDateString('en-IN', { dateStyle: 'short' })}
                            </span>
                            <span className="text-slate-600 font-semibold">{j.customer.name}</span>
                          </div>
                          {j.followUpNotes && (
                            <p className="text-slate-600 italic truncate max-w-md">
                              &ldquo;{j.followUpNotes}&rdquo;
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:${j.customer.phone}`}
                            className="px-2.5 py-1 rounded bg-white text-emerald-700 font-bold border border-emerald-200 text-xs hover:bg-emerald-50"
                          >
                            Call
                          </a>
                          <Link
                            href={`/jobs/${j.id}`}
                            className="text-xs font-semibold text-brand-600 hover:underline"
                          >
                            Open &rarr;
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Alert Category C: Unassigned Jobs (Staff view) */}
              {!isTechnician && (
                <div className="pt-4 border-t border-slate-100">
                  <h3 className="text-xs font-bold text-rose-900 uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <UserX className="w-4 h-4 text-rose-600" />
                      Unassigned Jobs Pending Dispatch ({requiresAttention.unassignedJobs.length})
                    </span>
                    <Link
                      href="/jobs?technician=unassigned"
                      className="text-[11px] font-semibold text-brand-600 hover:underline"
                    >
                      View all unassigned &rarr;
                    </Link>
                  </h3>

                  {requiresAttention.unassignedJobs.length === 0 ? (
                    <p className="text-xs text-slate-400 italic bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                      All active jobs are assigned to field technicians.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {requiresAttention.unassignedJobs.slice(0, 4).map((j) => (
                        <div
                          key={j.id}
                          className="p-3 rounded-xl bg-rose-50/60 border border-rose-200 text-xs flex items-center justify-between gap-2"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <Link
                                href={`/jobs/${j.id}`}
                                className="font-extrabold text-sm text-slate-900 hover:underline"
                              >
                                {j.jobNumber}
                              </Link>
                              <StatusBadge status={j.status} size="sm" />
                              <span className="font-semibold text-slate-700">{j.applianceType}</span>
                            </div>
                            <div className="text-slate-500 text-[11px] mt-0.5">
                              {j.customer.name} &bull; {j.customer.address}
                            </div>
                          </div>

                          <Link
                            href={`/jobs/${j.id}`}
                            className="btn-primary text-xs py-1 px-3 whitespace-nowrap"
                          >
                            Assign Tech
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Col: Technician Workload Distribution */}
        <div className="space-y-6">
          <div className="card">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-brand-600" />
                <h2 className="text-base font-bold text-slate-900">Technician Workload</h2>
              </div>
              <span className="text-xs text-slate-500">Active Jobs</span>
            </div>

            <div className="p-4 space-y-3">
              {technicianWorkload.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 italic">
                  No active field technicians found.
                </div>
              ) : (
                technicianWorkload.map((tech) => (
                  <div
                    key={tech.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="font-extrabold text-sm text-slate-900">{tech.name}</div>
                      <span className="px-2 py-0.5 rounded font-black bg-brand-100 text-brand-800 text-xs">
                        {tech.activeCount} active
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] text-slate-600 pt-1">
                      <div className="p-1.5 rounded bg-white border border-slate-100">
                        <span className="block font-bold text-indigo-700">{tech.inProgressCount}</span>
                        <span>In Progress</span>
                      </div>
                      <div className="p-1.5 rounded bg-white border border-slate-100">
                        <span className="block font-bold text-purple-700">{tech.waitingCount}</span>
                        <span>Waiting Parts</span>
                      </div>
                      <div className="p-1.5 rounded bg-white border border-slate-100">
                        <span className="block font-bold text-blue-700">{tech.scheduledTodayCount}</span>
                        <span>Today</span>
                      </div>
                    </div>

                    {tech.phone && (
                      <div className="pt-1 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-mono">{tech.phone}</span>
                        <a
                          href={`tel:${tech.phone}`}
                          className="font-bold text-emerald-700 hover:underline"
                        >
                          Call Tech
                        </a>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: SYSTEM OPERATIONAL METRICS */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
        <div className="card p-4 border-l-4 border-l-brand-600">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Open Jobs</span>
            <ClipboardList className="w-4 h-4 text-brand-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{metrics.openJobs}</div>
          <div className="text-[11px] text-slate-500 mt-1">Active workload</div>
        </div>

        <div className="card p-4 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Pending</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{metrics.pendingJobs}</div>
          <div className="text-[11px] text-slate-500 mt-1">Needs assignment</div>
        </div>

        <div className="card p-4 border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Scheduled</span>
            <Calendar className="w-4 h-4 text-blue-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{metrics.scheduledJobs}</div>
          <div className="text-[11px] text-slate-500 mt-1">Visits booked</div>
        </div>

        <div className="card p-4 border-l-4 border-l-indigo-500">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">In Progress</span>
            <Wrench className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{metrics.inProgressJobs}</div>
          <div className="text-[11px] text-slate-500 mt-1">Active diagnosis</div>
        </div>

        <div className="card p-4 border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Parts Wait</span>
            <Package className="w-4 h-4 text-purple-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">
            {metrics.waitingForPartsJobs}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Components pending</div>
        </div>

        <div className="card p-4 border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Completed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{metrics.completedJobs}</div>
          <div className="text-[11px] text-slate-500 mt-1">Finalized & verified</div>
        </div>
      </div>
    </AppLayout>
  );
}
