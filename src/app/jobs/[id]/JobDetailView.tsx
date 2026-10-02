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
  Bell,
  Check,
} from 'lucide-react';

interface JobDetailViewProps {
  initialJob: any;
  technicians: Array<{ id: string; name: string; phone: string | null; activeJobs: number }>;
  currentUser: AuthenticatedUser;
}

export function JobDetailView({ initialJob, technicians: initialTechnicians, currentUser }: JobDetailViewProps) {
  const router = useRouter();
  const [job, setJob] = useState(initialJob);
  const [technicians, setTechnicians] = useState(initialTechnicians);

  // Status transition state
  const [transitioning, setTransitioning] = useState(false);
  const [targetStatus, setTargetStatus] = useState<JobStatus | null>(null);
  const [statusNote, setStatusNote] = useState('');
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Technician assignment state
  const [assigning, setAssigning] = useState(false);
  const [selectedTechId, setSelectedTechId] = useState(job?.technicianId || '');

  // Follow-up toggle state
  const [updatingFollowUp, setUpdatingFollowUp] = useState(false);

  const isStaffOrOwner = currentUser.role === Role.OWNER || currentUser.role === Role.STAFF;
  const isAssignedTech = currentUser.role === Role.TECHNICIAN && job?.technicianId === currentUser.id;
  const canRecordVisit =
    (isStaffOrOwner || isAssignedTech) &&
    job?.status !== JobStatus.COMPLETED &&
    job?.status !== JobStatus.CANCELLED;

  const allowedNextStatuses = getAllowedNextStatuses(job.status, currentUser.role);

  // Distinguish draft visit vs completed historical visits safely
  const visits = Array.isArray(job?.visits) ? job.visits : [];
  const draftVisit = visits.find((v: any) => v.isDraft);
  const completedVisits = visits.filter((v: any) => !v.isDraft);

  // Waiting for parts calendar days calculation
  let daysWaitingParts = 0;
  if (job.status === JobStatus.WAITING_FOR_PARTS) {
    const since = job.waitingForPartsSince || job.updatedAt;
    daysWaitingParts = Math.floor(
      (new Date().getTime() - new Date(since).getTime()) / (1000 * 60 * 60 * 24)
    );
  }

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
          technicianId: selectedTechId ? selectedTechId : null,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data.error?.message || 'Failed to update technician assignment.');
        setAssigning(false);
        return;
      }

      setJob(data.data);
      setSelectedTechId(data.data.technicianId || '');

      // Refresh technician workload counts
      try {
        const techRes = await fetch('/api/technicians');
        const techData = await techRes.json();
        if (techData.success && Array.isArray(techData.data)) {
          setTechnicians(techData.data);
        }
      } catch (e) {
        // Non-blocking
      }

      setAssigning(false);
      router.refresh();
    } catch (err: any) {
      setErrorMessage(err.message || 'Error updating technician assignment');
      setAssigning(false);
    }
  }

  async function handleToggleFollowUp(completed: boolean) {
    setUpdatingFollowUp(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/jobs/${job.id}/follow-up`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          followUpCompleted: completed,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data.error?.message || 'Failed to update follow-up state.');
        setUpdatingFollowUp(false);
        return;
      }

      setJob(data.data);
      setUpdatingFollowUp(false);
      router.refresh();
    } catch (err: any) {
      setErrorMessage(err.message || 'Error updating follow-up');
      setUpdatingFollowUp(false);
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
          {/* Quick Call Customer button for mobile / desk */}
          <a
            href={`tel:${job.customer.phone}`}
            className="btn-secondary text-xs bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
          >
            <Phone className="w-3.5 h-3.5 text-emerald-600" />
            Call Customer
          </a>

          {canRecordVisit && (
            <Link
              href={
                draftVisit
                  ? `/jobs/${job.id}/visits/new?draftId=${draftVisit.id}`
                  : `/jobs/${job.id}/visits/new`
              }
              className="btn-primary"
            >
              <PlusCircle className="w-4 h-4" />
              {draftVisit ? 'Resume Draft Visit' : 'Record Technician Visit'}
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
            <div className="flex items-center justify-between mb-3">
              <div>
                <StatusBadge status={job.status} size="lg" />
                <p className="text-xs text-slate-500 mt-1.5">
                  {STATUS_METADATA[job.status as JobStatus]?.description}
                </p>
              </div>
            </div>

            {/* Waiting for Parts Threshold Alert */}
            {job.status === JobStatus.WAITING_FOR_PARTS && (
              <div
                className={`p-3 rounded-xl border text-xs mt-3 space-y-1 ${
                  daysWaitingParts > 3
                    ? 'bg-rose-50 border-rose-300 text-rose-900 font-medium'
                    : 'bg-purple-50 border-purple-200 text-purple-900'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle
                    className={`w-4 h-4 ${daysWaitingParts > 3 ? 'text-rose-600' : 'text-purple-600'}`}
                  />
                  Waiting for Parts: {daysWaitingParts} calendar day{daysWaitingParts === 1 ? '' : 's'}
                </div>
                {daysWaitingParts > 3 ? (
                  <p className="text-rose-700 text-[11px]">
                    ⚠️ Exceeds 3-day threshold! This job requires attention. Check with supplier or follow up with customer.
                  </p>
                ) : (
                  <p className="text-purple-700 text-[11px]">
                    Since{' '}
                    {new Date(job.waitingForPartsSince || job.updatedAt).toLocaleDateString('en-IN', {
                      dateStyle: 'medium',
                    })}
                    .
                  </p>
                )}
              </div>
            )}

            {/* Allowed Transitions */}
            {allowedNextStatuses.length > 0 ? (
              <div className="pt-4 border-t border-slate-200 mt-4">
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
              <div className="pt-3 border-t border-slate-200 text-xs text-slate-500 italic flex items-center gap-1.5 mt-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                This job is in a finalized state ({job.status}). No further state transitions allowed.
              </div>
            )}
          </div>

          {/* Follow-up Card */}
          {(job.followUpDate || isStaffOrOwner) && (
            <div className="card p-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-indigo-600" />
                  Staff Follow-up
                </h2>
                {job.followUpDate && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      job.followUpCompleted
                        ? 'bg-emerald-100 text-emerald-800'
                        : new Date(job.followUpDate) < new Date()
                        ? 'bg-rose-100 text-rose-800 flex items-center gap-1'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {job.followUpCompleted
                      ? '✓ Completed'
                      : new Date(job.followUpDate) < new Date()
                      ? '⚠️ Overdue'
                      : 'Scheduled'}
                  </span>
                )}
              </div>

              {job.followUpDate ? (
                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-slate-400 block font-medium">Follow-Up Date:</span>
                    <span className="font-bold text-slate-900 text-sm">
                      {new Date(job.followUpDate).toLocaleDateString('en-IN', {
                        dateStyle: 'medium',
                      })}
                    </span>
                  </div>

                  {job.followUpNotes && (
                    <div className="p-2.5 rounded bg-slate-50 border border-slate-200/80 text-slate-700">
                      <span className="font-semibold block text-[11px] text-slate-500">Note:</span>
                      {job.followUpNotes}
                    </div>
                  )}

                  {isStaffOrOwner && (
                    <div className="pt-2">
                      {job.followUpCompleted ? (
                        <button
                          type="button"
                          disabled={updatingFollowUp}
                          onClick={() => handleToggleFollowUp(false)}
                          className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 underline"
                        >
                          Reopen Follow-up
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={updatingFollowUp}
                          onClick={() => handleToggleFollowUp(true)}
                          className="btn-secondary text-xs py-1 px-3 w-full bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border-emerald-200"
                        >
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Mark Follow-Up Completed
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-xs text-slate-500">
                  <p>No follow-up scheduled for this repair job.</p>
                  {isStaffOrOwner && (
                    <Link
                      href={`/jobs/${job.id}/edit`}
                      className="text-xs font-semibold text-brand-600 hover:underline inline-block mt-2"
                    >
                      + Set Follow-Up Date &rarr;
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}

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
                <div className="flex items-center justify-between mt-0.5">
                  <div className="flex items-center gap-1.5 text-slate-800">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span className="font-mono text-sm font-semibold">{job.customer.phone}</span>
                  </div>
                  <a
                    href={`tel:${job.customer.phone}`}
                    className="text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded border border-emerald-200 transition-colors flex items-center gap-1"
                  >
                    <Phone className="w-3 h-3" /> Call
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
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1" data-testid="assigned-tech-info">
                  <div className="font-bold text-sm text-slate-900">{job.technician.name}</div>
                  <div className="text-xs text-slate-500">{job.technician.email}</div>
                  {job.technician.phone && (
                    <div className="text-xs text-slate-600 flex items-center justify-between mt-1">
                      <span className="font-mono">{job.technician.phone}</span>
                      <a
                        href={`tel:${job.technician.phone}`}
                        className="text-[11px] font-semibold text-emerald-700 hover:underline"
                      >
                        Call Tech
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium" data-testid="unassigned-tech-info">
                  No technician currently assigned. This job is pending dispatch.
                </div>
              )}

              {/* Staff Reassignment Control with visible workload */}
              {isStaffOrOwner && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <label htmlFor="reassignTech" className="text-xs font-semibold text-slate-700 block">
                    {job.technicianId ? 'Reassign or Unassign Technician:' : 'Assign Field Technician:'}
                  </label>
                  <div className="flex gap-2">
                    <select
                      id="reassignTech"
                      data-testid="tech-select"
                      value={selectedTechId}
                      onChange={(e) => setSelectedTechId(e.target.value)}
                      className="form-input text-xs py-1.5"
                    >
                      <option value="">-- Unassign (Pending) --</option>
                      {technicians.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} — {t.activeJobs} active jobs
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      data-testid="assign-tech-btn"
                      disabled={assigning || selectedTechId === (job.technicianId || '')}
                      onClick={handleAssignTechnician}
                      className="btn-primary text-xs py-1.5 px-3 whitespace-nowrap"
                    >
                      {assigning
                        ? 'Saving...'
                        : selectedTechId === ''
                        ? 'Unassign'
                        : job.technicianId
                        ? 'Reassign'
                        : 'Assign'}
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
                Confirmed Scheduled Visit
              </span>
              <div className="flex items-center gap-1.5 text-slate-900 mt-1 font-bold text-sm">
                <Calendar className="w-4 h-4 text-brand-600" />
                {job.scheduledDate ? (
                  <span>
                    {new Date(job.scheduledDate).toLocaleDateString('en-IN', {
                      dateStyle: 'medium',
                    })}
                    {job.scheduledTime ? ` at ${job.scheduledTime}` : ''}
                  </span>
                ) : job.preferredVisitDate ? (
                  <span>
                    {new Date(job.preferredVisitDate).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    <span className="text-xs font-normal text-slate-500">(Preferred)</span>
                  </span>
                ) : (
                  <span className="text-slate-500 font-normal">Not scheduled yet</span>
                )}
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

          {/* Draft Visit Alert Banner (if exists) */}
          {draftVisit && (
            <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-900 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amber-600" />
                  Unfinished Draft Visit
                </span>
                <span className="text-[11px] text-amber-700">
                  Started{' '}
                  {new Date(draftVisit.visitedAt).toLocaleString('en-IN', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                </span>
              </div>
              <div className="text-xs text-amber-800">
                <span className="font-semibold">Diagnostic Notes:</span> {draftVisit.diagnosis}
              </div>
              {canRecordVisit && (
                <div className="pt-1">
                  <Link
                    href={`/jobs/${job.id}/visits/new?draftId=${draftVisit.id}`}
                    className="btn-primary text-xs py-1.5 px-3 bg-amber-600 hover:bg-amber-700 text-white inline-flex items-center gap-1.5"
                  >
                    Resume & Complete Draft Visit &rarr;
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Chronological Completed Visit History */}
          <div className="card">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-brand-600" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Technician Visit History ({completedVisits.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Immutable chronological record of on-site diagnoses and work performed.
                  </p>
                </div>
              </div>

              {canRecordVisit && (
                <Link
                  href={
                    draftVisit
                      ? `/jobs/${job.id}/visits/new?draftId=${draftVisit.id}`
                      : `/jobs/${job.id}/visits/new`
                  }
                  className="btn-primary text-xs py-1.5 px-3"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  {draftVisit ? 'Resume Draft' : 'Record Visit'}
                </Link>
              )}
            </div>

            {completedVisits.length === 0 ? (
              <div className="p-12 text-center">
                <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
                  <Wrench className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">No completed visits recorded yet</h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  When a technician visits the customer on-site, they will log the diagnosis, work performed,
                  components replaced, and outcome here.
                </p>
                {canRecordVisit && !draftVisit && (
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
                {completedVisits.map((visit: any, index: number) => {
                  const visitNumber = completedVisits.length - index;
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
                            Technician: {visit.technician?.name || 'Field Technician'}
                          </span>
                        </div>
                        <span className="text-slate-400 font-mono text-[11px]">
                          {new Date(visit.visitedAt).toLocaleString('en-IN', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </span>
                      </div>

                      {/* Technical details */}
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                        <div>
                          <span className="font-bold text-slate-900 block text-[11px] uppercase tracking-wider mb-0.5">
                            Diagnosis:
                          </span>
                          <p className="text-slate-800 leading-relaxed font-medium">
                            {visit.diagnosis}
                          </p>
                        </div>

                        <div>
                          <span className="font-bold text-slate-900 block text-[11px] uppercase tracking-wider mb-0.5">
                            Work Performed:
                          </span>
                          <p className="text-slate-800 leading-relaxed font-medium">
                            {visit.workPerformed}
                          </p>
                        </div>

                        {visit.componentsReplaced && (
                          <div className="p-2.5 rounded-lg bg-purple-50/70 border border-purple-200 text-purple-900">
                            <span className="font-bold flex items-center gap-1.5 text-[11px] uppercase tracking-wider mb-0.5">
                              <Package className="w-3.5 h-3.5 text-purple-600" />
                              Components Replaced:
                            </span>
                            <p className="font-semibold text-xs">{visit.componentsReplaced}</p>
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between">
                          <div>
                            <span className="text-slate-500 font-semibold mr-1.5">Outcome:</span>
                            <span className="font-extrabold text-slate-900">{visit.outcome}</span>
                          </div>
                        </div>

                        {visit.notes && (
                          <div className="pt-1.5 border-t border-slate-200/60 text-slate-600 italic">
                            <span className="font-semibold not-italic text-slate-700">Remarks:</span>{' '}
                            {visit.notes}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal for State Transitions */}
      <ConfirmModal
        isOpen={statusModalOpen}
        title={`Confirm Status Transition to ${targetStatus ? STATUS_METADATA[targetStatus]?.label : ''}`}
        message={
          <div>
            <p className="mb-3 text-slate-600 text-sm">
              Are you sure you want to transition job <strong>{job.jobNumber}</strong> from{' '}
              <span className="font-semibold text-slate-800">{job.status}</span> to{' '}
              <span className="font-semibold text-slate-800">{targetStatus}</span>?
            </p>
            <div>
              <label htmlFor="statusNote" className="form-label text-xs">
                Optional Status Transition Note (Appended to audit trail):
              </label>
              <textarea
                id="statusNote"
                rows={2}
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Reason for change, customer agreed to quote, parts arrived..."
                className="form-input text-xs"
              />
            </div>
          </div>
        }
        confirmLabel={transitioning ? 'Updating...' : 'Confirm Transition'}
        onConfirm={handleStatusTransition}
        onCancel={() => {
          setStatusModalOpen(false);
          setTargetStatus(null);
          setStatusNote('');
        }}
        isDestructive={targetStatus === JobStatus.CANCELLED}
      />
    </AppLayout>
  );
}
