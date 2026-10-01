'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { StatusBadge } from '@/components/StatusBadge';
import { ConfirmModal } from '@/components/ConfirmModal';
import { AuthenticatedUser } from '@/lib/auth';
import { JobStatus, Role } from '@prisma/client';
import { getAllowedNextStatuses, STATUS_METADATA } from '@/lib/status-machine';
import {
  Wrench,
  User,
  Calendar,
  Phone,
  MapPin,
  Clock,
  History,
  PlusCircle,
  Edit3,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Package,
  UserCheck,
  FileText,
  XCircle,
} from 'lucide-react';

interface JobDetailViewProps {
  initialJob: any;
  technicians: Array<{ id: string; name: string; phone: string | null; activeJobs: number }>;
  currentUser: AuthenticatedUser;
}

export function JobDetailView({ initialJob, technicians, currentUser }: JobDetailViewProps) {
  const router = useRouter();
  const [job, setJob] = useState(initialJob);

  // Status transition state
  const [transitioning, setTransitioning] = useState(false);
  const [targetStatus, setTargetStatus] = useState<JobStatus | null>(null);
  const [statusNote, setStatusNote] = useState('');
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Technician assignment state
  const [assigning, setAssigning] = useState(false);
  const [selectedTechId, setSelectedTechId] = useState(job.technicianId || '');

  const isStaffOrOwner = currentUser.role === Role.OWNER || currentUser.role === Role.STAFF;
  const isAssignedTech = currentUser.role === Role.TECHNICIAN && job.technicianId === currentUser.id;
  const canRecordVisit =
    (isStaffOrOwner || isAssignedTech) &&
    job.status !== JobStatus.COMPLETED &&
    job.status !== JobStatus.CANCELLED;

  const allowedNextStatuses = getAllowedNextStatuses(job.status, currentUser.role);

  async function handleStatusTransition() {
    if (!targetStatus) return;
    setTransitioning(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/jobs/${job.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: targetStatus,
          notes: statusNote.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data.error?.message || 'Failed to update job status.');
        setTransitioning(false);
        return;
      }

      setJob(data.data);
      setStatusModalOpen(false);
      setTargetStatus(null);
      setStatusNote('');
      setTransitioning(false);
      router.refresh();
    } catch (err: any) {
      setErrorMessage(err.message || 'Error updating status');
      setTransitioning(false);
    }
  }

  async function handleAssignTechnician() {
    setAssigning(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/jobs/${job.id}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          technicianId: selectedTechId || null,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data.error?.message || 'Failed to assign technician.');
        setAssigning(false);
        return;
      }

      setJob(data.data);
      setAssigning(false);
      router.refresh();
    } catch (err: any) {
      setErrorMessage(err.message || 'Error updating assignment');
      setAssigning(false);
    }
  }

  return (
    <AppLayout user={currentUser}>
      {/* Top Breadcrumb & Action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <Link
            href="/jobs"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Repair Jobs
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {job.jobNumber}
            </h1>
            <StatusBadge status={job.status} size="lg" />
            <span className="text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
              {job.applianceType}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {canRecordVisit && (
            <Link href={`/jobs/${job.id}/visits/new`} className="btn-primary">
              <PlusCircle className="w-4 h-4" />
              Record Technician Visit
            </Link>
          )}

          {isStaffOrOwner && (
            <Link href={`/jobs/${job.id}/edit`} className="btn-secondary">
              <Edit3 className="w-4 h-4" />
              Edit Job
            </Link>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-3"
          role="alert"
        >
          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-rose-500" />
          <div>{errorMessage}</div>
        </div>
      )}

      {/* Main Grid: Left Column Details & Right Column Visits */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Job & Customer Meta */}
        <div className="space-y-6">
          {/* Status State Machine Controller Card */}
          <div className="card p-6 bg-gradient-to-b from-white to-slate-50/50">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Current Job State
            </h2>
            <div className="flex items-center justify-between mb-4">
              <div>
                <StatusBadge status={job.status} size="lg" />
                <p className="text-xs text-slate-500 mt-1.5">
                  {STATUS_METADATA[job.status as JobStatus]?.description}
                </p>
              </div>
            </div>

            {/* Allowed Transitions */}
            {allowedNextStatuses.length > 0 ? (
              <div className="pt-4 border-t border-slate-200">
                <span className="text-xs font-bold text-slate-700 block mb-2">
                  Transition Status To:
                </span>
                <div className="flex flex-wrap gap-2">
                  {allowedNextStatuses.map((next) => {
                    const meta = STATUS_METADATA[next];
                    const isCancel = next === JobStatus.CANCELLED;
                    return (
                      <button
                        key={next}
                        type="button"
                        onClick={() => {
                          setTargetStatus(next);
                          setStatusModalOpen(true);
                        }}
                        className={`text-xs px-3 py-1.5 rounded-lg font-semibold border transition-all ${
                          isCancel
                            ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                            : 'bg-white text-slate-800 border-slate-300 hover:border-brand-500 hover:bg-brand-50 shadow-sm'
                        }`}
                      >
                        &rarr; {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="pt-3 border-t border-slate-200 text-xs text-slate-500 italic flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                This job is in a finalized state ({job.status}). No further state transitions allowed.
              </div>
            )}
          </div>

          {/* Customer Summary Card */}
          <div className="card p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <User className="w-4 h-4 text-brand-600" />
                Customer Information
              </h2>
              <Link
                href={`/customers/${job.customer.id}`}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                View Profile &rarr;
              </Link>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Customer Name
                </span>
                <span className="font-bold text-slate-900 text-base">{job.customer.name}</span>
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Contact Phone
                </span>
                <div className="flex items-center gap-1.5 mt-0.5 text-slate-800">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <a href={`tel:${job.customer.phone}`} className="font-mono text-sm hover:underline">
                    {job.customer.phone}
                  </a>
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Service Address
                </span>
                <div className="flex items-start gap-1.5 mt-0.5 text-slate-700">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
                  <p className="text-xs leading-relaxed">{job.customer.address}</p>
                </div>
              </div>

              {job.customer.notes && (
                <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200/80 text-xs text-amber-800">
                  <span className="font-bold block">Customer Note:</span>
                  {job.customer.notes}
                </div>
              )}
            </div>
          </div>

          {/* Technician Assignment Card */}
          <div className="card p-6">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
              <UserCheck className="w-4 h-4 text-brand-600" />
              Assigned Field Technician
            </h2>

            <div className="space-y-3">
              {job.technician ? (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-bold text-sm text-slate-900">{job.technician.name}</div>
                  <div className="text-xs text-slate-500">{job.technician.email}</div>
                  {job.technician.phone && (
                    <div className="text-xs text-slate-600 flex items-center gap-1 mt-1">
                      <Phone className="w-3 h-3 text-slate-400" />
                      <span className="font-mono">{job.technician.phone}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  No technician currently assigned. This job is pending dispatch.
                </div>
              )}

              {/* Staff Reassignment Control */}
              {isStaffOrOwner && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <label htmlFor="reassignTech" className="text-xs font-semibold text-slate-700 block">
                    Reassign Technician:
                  </label>
                  <div className="flex gap-2">
                    <select
                      id="reassignTech"
                      value={selectedTechId}
                      onChange={(e) => setSelectedTechId(e.target.value)}
                      className="form-input text-xs py-1.5"
                    >
                      <option value="">-- Unassign (Pending) --</option>
                      {technicians.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.activeJobs} active jobs)
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={assigning || selectedTechId === (job.technicianId || '')}
                      onClick={handleAssignTechnician}
                      className="btn-primary text-xs py-1.5 px-3 whitespace-nowrap"
                    >
                      {assigning ? 'Saving...' : 'Assign'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Schedule & Metadata */}
          <div className="card p-6 text-xs space-y-3 text-slate-600">
            <div>
              <span className="text-slate-400 uppercase font-bold tracking-wider block">
                Preferred Visit Window
              </span>
              <div className="flex items-center gap-1.5 text-slate-800 mt-1 font-medium">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {job.preferredVisitDate
                  ? new Date(job.preferredVisitDate).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })
                  : 'Flexible / Not specified'}
              </div>
            </div>

            <div>
              <span className="text-slate-400 uppercase font-bold tracking-wider block">
                Created On
              </span>
              <span className="text-slate-700 mt-1 block">
                {new Date(job.createdAt).toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
            </div>

            <div>
              <span className="text-slate-400 uppercase font-bold tracking-wider block">
                Last Updated
              </span>
              <span className="text-slate-700 mt-1 block">
                {new Date(job.updatedAt).toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Problem Description, Operational Notes, and Chronological Visit History */}
        <div className="lg:col-span-2 space-y-6">
          {/* Problem Description Card */}
          <div className="card p-6">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-2 flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-600" />
              Reported Problem Description
            </h2>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm text-slate-800 leading-relaxed font-normal">
              {job.problemDescription}
            </div>

            {job.notes && (
              <div className="mt-4 pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Internal Operational Notes & Audit Trail
                </h3>
                <div className="p-3 rounded-lg bg-amber-50/50 border border-amber-200/60 text-xs text-slate-700 whitespace-pre-wrap font-mono">
                  {job.notes}
                </div>
              </div>
            )}
          </div>

          {/* Chronological Technician Visit History */}
          <div className="card">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-brand-600" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Technician Visit History
                  </h2>
                  <p className="text-xs text-slate-500">
                    Immutable chronological record of on-site diagnoses and work performed.
                  </p>
                </div>
              </div>

              {canRecordVisit && (
                <Link
                  href={`/jobs/${job.id}/visits/new`}
                  className="btn-primary text-xs py-1.5 px-3"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  Record Visit
                </Link>
              )}
            </div>

            {job.visits.length === 0 ? (
              <div className="p-12 text-center">
                <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
                  <Wrench className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">No visits recorded yet</h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  When a technician visits the customer on-site, they will log the diagnosis, work performed,
                  components replaced, and outcome here.
                </p>
                {canRecordVisit && (
                  <div className="mt-6">
                    <Link href={`/jobs/${job.id}/visits/new`} className="btn-primary">
                      <PlusCircle className="w-4 h-4" />
                      Record First Visit
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6 space-y-6">
                {job.visits.map((visit: any, index: number) => {
                  const visitNumber = job.visits.length - index;
                  return (
                    <div
                      key={visit.id}
                      className="relative pl-6 pb-6 last:pb-0 border-l-2 border-brand-200 last:border-transparent space-y-3"
                    >
                      {/* Timeline dot */}
                      <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-brand-600 border-4 border-white shadow-sm" />

                      {/* Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-slate-900">
                            Visit #{visitNumber}
                          </span>
                          <span className="font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            Technician: {visit.technician.name}
                          </span>
                        </div>
                        <span className="text-slate-400 font-mono text-[11px]">
                          {new Date(visit.visitedAt).toLocaleString('en-IN', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </span>
                      </div>

                      {/* Visit Details Box */}
                      <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-sm space-y-3 text-xs">
                        <div>
                          <span className="font-bold text-slate-900 block mb-0.5">
                            On-Site Diagnosis:
                          </span>
                          <p className="text-slate-700 leading-relaxed">{visit.diagnosis}</p>
                        </div>

                        <div>
                          <span className="font-bold text-slate-900 block mb-0.5">
                            Work Performed:
                          </span>
                          <p className="text-slate-700 leading-relaxed">{visit.workPerformed}</p>
                        </div>

                        {visit.componentsReplaced && (
                          <div className="p-2.5 rounded-lg bg-purple-50 border border-purple-200/80">
                            <span className="font-bold text-purple-900 block mb-0.5 flex items-center gap-1.5">
                              <Package className="w-3.5 h-3.5 text-purple-600" />
                              Components Replaced:
                            </span>
                            <p className="text-purple-800 font-medium">{visit.componentsReplaced}</p>
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-900">Outcome: </span>
                            <span className="font-semibold text-slate-700">{visit.outcome}</span>
                          </div>
                          {visit.notes && (
                            <div className="text-slate-500 italic">
                              Note: {visit.notes}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* State Transition Confirmation Modal */}
      {statusModalOpen && targetStatus && (
        <ConfirmModal
          isOpen={statusModalOpen}
          title={`Confirm Status Change: ${STATUS_METADATA[targetStatus].label}`}
          message={`Are you sure you want to transition job ${job.jobNumber} from "${job.status}" to "${targetStatus}"? This transition is enforced by the authoritative state machine.`}
          confirmLabel={transitioning ? 'Updating...' : `Confirm: ${STATUS_METADATA[targetStatus].label}`}
          isDestructive={targetStatus === JobStatus.CANCELLED}
          onConfirm={handleStatusTransition}
          onCancel={() => {
            setStatusModalOpen(false);
            setTargetStatus(null);
            setStatusNote('');
          }}
        />
      )}
    </AppLayout>
  );
}
