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
} from 'lucide-react';

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  const data = await getDashboardData(user);
  const isTechnician = user.role === 'TECHNICIAN';

  return (
    <AppLayout user={user}>
      {/* Top Welcome & Quick Actions Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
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
            Welcome back, <span className="font-semibold text-slate-900">{user.name}</span>. Real-time operations snapshot.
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

      {/* Metrics Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 mb-8">
        <div className="card p-4 border-l-4 border-l-brand-600">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Open Jobs</span>
            <ClipboardList className="w-4 h-4 text-brand-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{data.metrics.openJobs}</div>
          <div className="text-[11px] text-slate-500 mt-1">Active workload</div>
        </div>

        <div className="card p-4 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Pending</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{data.metrics.pendingJobs}</div>
          <div className="text-[11px] text-slate-500 mt-1">Needs assignment</div>
        </div>

        <div className="card p-4 border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Scheduled</span>
            <Calendar className="w-4 h-4 text-blue-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{data.metrics.scheduledJobs}</div>
          <div className="text-[11px] text-slate-500 mt-1">Visits booked</div>
        </div>

        <div className="card p-4 border-l-4 border-l-indigo-500">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">In Progress</span>
            <Wrench className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{data.metrics.inProgressJobs}</div>
          <div className="text-[11px] text-slate-500 mt-1">Active diagnosis</div>
        </div>

        <div className="card p-4 border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Parts Wait</span>
            <Package className="w-4 h-4 text-purple-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">
            {data.metrics.waitingForPartsJobs}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Components pending</div>
        </div>

        <div className="card p-4 border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Completed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{data.metrics.completedJobs}</div>
          <div className="text-[11px] text-slate-500 mt-1">Finalized & verified</div>
        </div>
      </div>

      {/* Main Grid: Jobs Requiring Attention & Upcoming Scheduled Jobs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Jobs Requiring Attention */}
        <div className="card">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-amber-500" />
              <h2 className="text-base font-bold text-slate-900">Jobs Requiring Attention</h2>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
              {data.jobsRequiringAttention.length}
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {data.jobsRequiringAttention.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No jobs currently requiring immediate escalation or parts follow-up.
              </div>
            ) : (
              data.jobsRequiringAttention.map((job) => (
                <Link
                  key={job.id}
                  href={`/jobs/${job.id}`}
                  className="p-4 flex items-center justify-between hover:bg-slate-50 transition-colors group block"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900 group-hover:text-brand-600 transition-colors">
                        {job.jobNumber}
                      </span>
                      <StatusBadge status={job.status} size="sm" />
                      <span className="text-xs font-medium text-slate-600">
                        &bull; {job.applianceType}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 line-clamp-1">
                      {job.problemDescription}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-3">
                      <span>Customer: {job.customer.name}</span>
                      <span>
                        Technician:{' '}
                        {job.technician ? (
                          <span className="text-slate-700 font-medium">{job.technician.name}</span>
                        ) : (
                          <span className="text-rose-600 font-semibold">Unassigned</span>
                        )}
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-brand-600 group-hover:translate-x-1 transition-all flex-shrink-0" />
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Upcoming Scheduled Jobs */}
        <div className="card">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-500" />
              <h2 className="text-base font-bold text-slate-900">Upcoming Scheduled Visits</h2>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
              {data.upcomingJobs.length}
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {data.upcomingJobs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No upcoming visits currently scheduled on the calendar.
              </div>
            ) : (
              data.upcomingJobs.map((job) => (
                <Link
                  key={job.id}
                  href={`/jobs/${job.id}`}
                  className="p-4 flex items-center justify-between hover:bg-slate-50 transition-colors group block"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900 group-hover:text-brand-600 transition-colors">
                        {job.jobNumber}
                      </span>
                      <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                        {job.preferredVisitDate
                          ? new Date(job.preferredVisitDate).toLocaleDateString('en-IN', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Date TBD'}
                      </span>
                      <span className="text-xs font-medium text-slate-600">
                        &bull; {job.applianceType}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 line-clamp-1">
                      {job.problemDescription}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span className="truncate max-w-[200px]">{job.customer.address}</span>
                      </span>
                      <span>Tech: {job.technician?.name || 'Unassigned'}</span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-brand-600 group-hover:translate-x-1 transition-all flex-shrink-0" />
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Technician Workload (Visible to Staff and Owner) */}
      {!isTechnician && data.technicianWorkload.length > 0 && (
        <div className="card mb-8">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-brand-600" />
              <h2 className="text-base font-bold text-slate-900">Technician Active Workload</h2>
            </div>
            <Link
              href="/technicians"
              className="text-xs font-semibold text-brand-600 hover:text-brand-700 flex items-center gap-1"
            >
              Manage Technicians
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {data.technicianWorkload.map((tech) => (
              <div
                key={tech.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="font-bold text-sm text-slate-900">{tech.name}</div>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-brand-100 text-brand-800">
                    {tech.activeCount} active
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  {tech.phone || 'No phone'}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/80 grid grid-cols-2 gap-2 text-center text-xs">
                  <div className="bg-white p-2 rounded-lg border border-slate-100">
                    <div className="text-slate-500 text-[10px] uppercase font-semibold">
                      In Progress
                    </div>
                    <div className="text-base font-bold text-indigo-600">
                      {tech.inProgressCount}
                    </div>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-slate-100">
                    <div className="text-slate-500 text-[10px] uppercase font-semibold">
                      Parts Wait
                    </div>
                    <div className="text-base font-bold text-purple-600">{tech.waitingCount}</div>
                  </div>
                </div>

                <Link
                  href={`/jobs?technicianId=${tech.id}`}
                  className="mt-3 block text-center text-xs font-medium text-brand-600 hover:text-brand-700"
                >
                  View assigned jobs &rarr;
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recently Created Jobs Table */}
      <div className="card">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-slate-700" />
            <h2 className="text-base font-bold text-slate-900">Recently Created Jobs</h2>
          </div>
          <Link
            href="/jobs"
            className="text-xs font-semibold text-brand-600 hover:text-brand-700 flex items-center gap-1"
          >
            View all jobs
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Job Number</th>
                <th className="px-6 py-3">Customer</th>
                <th className="px-6 py-3">Appliance</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Technician</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentJobs.map((job) => (
                <tr key={job.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4 font-bold text-slate-900">{job.jobNumber}</td>
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-900">{job.customer.name}</div>
                    <div className="text-xs text-slate-500">{job.customer.phone}</div>
                  </td>
                  <td className="px-6 py-4 text-slate-700">{job.applianceType}</td>
                  <td className="px-6 py-4">
                    <StatusBadge status={job.status} size="sm" />
                  </td>
                  <td className="px-6 py-4 text-slate-600 text-xs">
                    {job.technician?.name || (
                      <span className="text-rose-600 font-medium">Unassigned</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      href={`/jobs/${job.id}`}
                      className="text-xs font-semibold text-brand-600 hover:text-brand-800"
                    >
                      View Details &rarr;
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
