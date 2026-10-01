import React from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessionUser } from '@/lib/auth';
import { listTechnicians } from '@/services/technician-service';
import { AppLayout } from '@/components/AppLayout';
import { Role } from '@prisma/client';
import { UserCheck, Phone, Mail, Wrench, Package, CheckCircle2, ArrowRight } from 'lucide-react';

export default async function TechniciansPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  // Only Staff and Owner can access technicians management
  if (user.role !== Role.OWNER && user.role !== Role.STAFF) {
    redirect('/dashboard');
  }

  const technicians = await listTechnicians();

  return (
    <AppLayout user={user}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Technicians</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-slate-200 text-slate-700">
              {technicians.length} Active Staff
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Field technical staff directory, workload distribution, and active assignments.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {technicians.map((tech) => (
          <div key={tech.id} className="card p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{tech.name}</h2>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    <span>{tech.email}</span>
                  </div>
                  {tech.phone && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-mono">{tech.phone}</span>
                    </div>
                  )}
                </div>

                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    tech.isActive
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border-slate-200'
                  }`}
                >
                  {tech.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              {/* Workload Metric Chips */}
              <div className="mt-6 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Active</div>
                  <div className="text-base font-extrabold text-slate-900 mt-0.5">
                    {tech.activeJobs}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-100">
                  <div className="text-[10px] font-bold uppercase text-indigo-500">In Progress</div>
                  <div className="text-base font-extrabold text-indigo-700 mt-0.5">
                    {tech.inProgressJobs}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <div className="text-[10px] font-bold uppercase text-emerald-600">Done</div>
                  <div className="text-base font-extrabold text-emerald-700 mt-0.5">
                    {tech.completedJobs}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100">
              <Link
                href={`/jobs?technicianId=${tech.id}`}
                className="w-full btn-secondary text-xs flex items-center justify-center gap-1"
              >
                <span>View Assigned Jobs ({tech.totalJobs})</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </AppLayout>
  );
}
