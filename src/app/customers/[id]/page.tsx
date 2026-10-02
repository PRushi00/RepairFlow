import React from 'react';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessionUser } from '@/lib/auth';
import { getCustomerById } from '@/services/customer-service';
import { AppLayout } from '@/components/AppLayout';
import { StatusBadge } from '@/components/StatusBadge';
import {
  User,
  Phone,
  MapPin,
  Calendar,
  Wrench,
  PlusCircle,
  Edit3,
  ArrowLeft,
  Clock,
  History,
  CheckCircle2,
} from 'lucide-react';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface CustomerDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function CustomerDetailPage({ params }: CustomerDetailPageProps) {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  const { id } = await params;
  let customer;
  try {
    customer = await getCustomerById(id);
  } catch (err) {
    notFound();
  }

  const isStaffOrOwner = user.role === 'OWNER' || user.role === 'STAFF';

  return (
    <AppLayout user={user}>
      {/* Top breadcrumb & actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <Link
            href="/customers"
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-2 transition-colors"
            data-testid="back-to-customers-link"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Customers Directory
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {customer.name}
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700 border border-slate-200">
              Customer ID: {customer.id.slice(-6).toUpperCase()}
            </span>
          </div>
        </div>

        {isStaffOrOwner && (
          <div className="flex items-center gap-3">
            <Link href={`/customers/${customer.id}/edit`} className="btn-secondary">
              <Edit3 className="w-4 h-4" />
              Edit Customer Info
            </Link>
            <Link href={`/jobs/new?customerId=${customer.id}`} className="btn-primary">
              <PlusCircle className="w-4 h-4" />
              Create Repair Job
            </Link>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Customer Information Card */}
        <div className="space-y-6">
          <div className="card p-6">
            <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3 mb-4 flex items-center gap-2">
              <User className="w-4 h-4 text-brand-600" />
              Customer Profile
            </h2>

            <div className="space-y-4 text-sm">
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Phone Number
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <Phone className="w-4 h-4 text-slate-400" />
                  <a
                    href={`tel:${customer.phone}`}
                    className="font-mono text-sm font-semibold text-brand-700 hover:underline"
                  >
                    {customer.phone}
                  </a>
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Service Address
                </span>
                <div className="flex items-start gap-2 mt-1 text-slate-700">
                  <MapPin className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
                  <p className="text-xs leading-relaxed">{customer.address}</p>
                </div>
              </div>

              {customer.notes && (
                <div>
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                    Customer Preferences & Notes
                  </span>
                  <div className="mt-1 p-3 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-600 leading-relaxed">
                    {customer.notes}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between">
                <span>Customer since:</span>
                <span>
                  {new Date(customer.createdAt).toLocaleDateString('en-IN', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Summary Card */}
          <div className="card p-6 bg-brand-50/50 border-brand-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-900 mb-2">
              Service Summary
            </h3>
            <div className="flex items-center justify-between text-sm py-1 border-b border-brand-100">
              <span className="text-slate-600">Total Repair Jobs:</span>
              <span className="font-bold text-slate-900">{customer.repairJobs.length}</span>
            </div>
            <div className="flex items-center justify-between text-sm py-1 border-b border-brand-100">
              <span className="text-slate-600">Active Jobs:</span>
              <span className="font-bold text-brand-700">
                {
                  customer.repairJobs.filter(
                    (j) => j.status !== 'COMPLETED' && j.status !== 'CANCELLED'
                  ).length
                }
              </span>
            </div>
            <div className="flex items-center justify-between text-sm py-1">
              <span className="text-slate-600">Completed Repairs:</span>
              <span className="font-bold text-emerald-700">
                {customer.repairJobs.filter((j) => j.status === 'COMPLETED').length}
              </span>
            </div>
          </div>
        </div>

        {/* Repair Jobs and Historical Visits */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-slate-700" />
                <h2 className="text-base font-bold text-slate-900">Repair History & Jobs</h2>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                {customer.repairJobs.length} Records
              </span>
            </div>

            {customer.repairJobs.length === 0 ? (
              <div className="p-12 text-center">
                <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
                  <Wrench className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">No repair jobs recorded</h3>
                <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
                  This customer has no active or past repair jobs logged in the system.
                </p>
                {isStaffOrOwner && (
                  <div className="mt-6">
                    <Link
                      href={`/jobs/new?customerId=${customer.id}`}
                      className="btn-primary"
                    >
                      <PlusCircle className="w-4 h-4" />
                      Create First Repair Job
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {customer.repairJobs.map((job) => (
                  <div key={job.id} className="p-6 space-y-4 hover:bg-slate-50/50 transition-colors">
                    {/* Job Top Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Link
                          href={`/jobs/${job.id}`}
                          className="font-extrabold text-base text-slate-900 hover:text-brand-600 transition-colors"
                        >
                          {job.jobNumber}
                        </Link>
                        <StatusBadge status={job.status} size="sm" />
                        <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                          {job.applianceType}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/jobs/${job.id}`}
                          className="text-xs font-semibold text-brand-600 hover:text-brand-800"
                        >
                          Open Job Detail &rarr;
                        </Link>
                      </div>
                    </div>

                    {/* Problem Description */}
                    <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-100">
                      {job.problemDescription}
                    </p>

                    {/* Meta info: Technician & Schedule */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
                      <div>
                        <span className="text-slate-400 block font-medium">Assigned Technician:</span>
                        <span className="font-semibold text-slate-900">
                          {job.technician ? (
                            `${job.technician.name} (${job.technician.phone || 'No phone'})`
                          ) : (
                            <span className="text-rose-600">Unassigned</span>
                          )}
                        </span>
                      </div>

                      <div>
                        <span className="text-slate-400 block font-medium">Preferred Visit Schedule:</span>
                        <span>
                          {job.preferredVisitDate
                            ? new Date(job.preferredVisitDate).toLocaleString('en-IN', {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })
                            : 'No specific schedule set'}
                        </span>
                      </div>
                    </div>

                    {/* Chronological Visits History for this Job */}
                    <div className="pt-3 border-t border-slate-100">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5 text-slate-400" />
                          Visits History ({job.visits.length})
                        </span>
                        {job.status !== 'COMPLETED' && job.status !== 'CANCELLED' && (
                          <Link
                            href={`/jobs/${job.id}/visits/new`}
                            className="text-[11px] font-semibold text-brand-600 hover:underline"
                          >
                            + Record Visit
                          </Link>
                        )}
                      </div>

                      {job.visits.length === 0 ? (
                        <div className="text-xs text-slate-400 italic py-1">
                          No technician visits recorded yet for this job.
                        </div>
                      ) : (
                        <div className="space-y-2 mt-2">
                          {job.visits.map((v, idx) => (
                            <div
                              key={v.id}
                              className="p-3 rounded-lg border border-slate-200 bg-white text-xs space-y-1.5"
                            >
                              <div className="flex items-center justify-between text-slate-600">
                                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  Visit #{job.visits.length - idx}: {v.technician.name}
                                </span>
                                <span className="text-[11px] text-slate-400 font-mono">
                                  {new Date(v.visitedAt).toLocaleString('en-IN', {
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                  })}
                                </span>
                              </div>
                              <div className="text-slate-700">
                                <span className="font-semibold text-slate-900">Diagnosis:</span>{' '}
                                {v.diagnosis}
                              </div>
                              <div className="text-slate-700">
                                <span className="font-semibold text-slate-900">Work Performed:</span>{' '}
                                {v.workPerformed}
                              </div>
                              {v.componentsReplaced && (
                                <div className="text-purple-700 font-medium bg-purple-50 p-1.5 rounded">
                                  <span className="font-bold">Replaced:</span> {v.componentsReplaced}
                                </div>
                              )}
                              <div className="text-slate-600">
                                <span className="font-semibold text-slate-800">Outcome:</span>{' '}
                                {v.outcome}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
