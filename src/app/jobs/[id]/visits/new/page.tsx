'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/AppLayout';
import { AuthenticatedUser } from '@/lib/auth';
import { JobStatus, Role } from '@prisma/client';
import { getAllowedNextStatuses, STATUS_METADATA } from '@/lib/status-machine';
import {
  Wrench,
  ArrowLeft,
  AlertCircle,
  Clock,
  Package,
  CheckCircle2,
  FileText,
  User,
  MapPin,
  Phone,
  Bookmark,
  Check,
} from 'lucide-react';

function RecordVisitContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const id = params?.id as string;
  const draftId = searchParams.get('draftId');

  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [job, setJob] = useState<any>(null);
  const [existingDraftId, setExistingDraftId] = useState<string | null>(draftId);

  const [formData, setFormData] = useState({
    visitedAt: new Date().toISOString().slice(0, 16),
    diagnosis: '',
    workPerformed: '',
    componentsReplaced: '',
    notes: '',
    outcome: '',
    updateJobStatus: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        const [authRes, jobRes] = await Promise.all([
          fetch('/api/auth/me'),
          fetch(`/api/jobs/${id}`),
        ]);

        const [authData, jobData] = await Promise.all([authRes.json(), jobRes.json()]);

        if (!authData.success || !authData.data?.user) {
          router.push('/login');
          return;
        }

        const user = authData.data.user;
        setCurrentUser(user);

        if (!jobData.success) {
          setServerError(jobData.error?.message || 'Failed to load job');
          setLoading(false);
          return;
        }

        const j = jobData.data;
        setJob(j);

        // Check authorization: if technician, must be assigned to this job
        if (user.role === Role.TECHNICIAN && j.technicianId !== user.id) {
          router.push('/jobs');
          return;
        }

        // If there is an existing draft on this job, pre-populate it
        const draft = j.visits?.find((v: any) => v.isDraft && (!draftId || v.id === draftId));
        if (draft) {
          setExistingDraftId(draft.id);
          setFormData({
            visitedAt: new Date(draft.visitedAt).toISOString().slice(0, 16),
            diagnosis: draft.diagnosis || '',
            workPerformed: draft.workPerformed || '',
            componentsReplaced: draft.componentsReplaced || '',
            notes: draft.notes || '',
            outcome: draft.outcome || '',
            updateJobStatus: '',
          });
        } else {
          // Suggest default next status based on current status
          let defaultNextStatus = '';
          if (j.status === JobStatus.SCHEDULED || j.status === JobStatus.PENDING) {
            defaultNextStatus = JobStatus.IN_PROGRESS;
          }
          setFormData((prev) => ({
            ...prev,
            updateJobStatus: defaultNextStatus,
          }));
        }

        setLoading(false);
      } catch (err: any) {
        setServerError('Error loading visit sheet');
        setLoading(false);
      }
    }

    if (id) {
      loadData();
    }
  }, [id, draftId, router]);

  function validateForCompletion() {
    const errs: Record<string, string> = {};
    if (!formData.diagnosis.trim() || formData.diagnosis.trim().length < 3) {
      errs.diagnosis = 'Please enter a clear diagnosis of the appliance issue (min 3 chars).';
    }
    if (!formData.workPerformed.trim() || formData.workPerformed.trim().length < 3) {
      errs.workPerformed = 'Please describe the work performed during this visit (min 3 chars).';
    }
    if (!formData.outcome.trim() || formData.outcome.trim().length < 2) {
      errs.outcome = 'Outcome is required to complete the visit (e.g. Repair completed, Parts ordered).';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function validateForDraft() {
    const errs: Record<string, string> = {};
    if (!formData.diagnosis.trim() && !formData.notes.trim()) {
      errs.diagnosis = 'Please enter at least an initial diagnosis or note to save a draft.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSave(isDraft: boolean) {
    setServerError(null);

    if (isDraft) {
      if (!validateForDraft()) return;
      setSavingDraft(true);
    } else {
      if (!validateForCompletion()) return;
      setSubmitting(true);
    }

    try {
      const payload: any = {
        visitedAt: formData.visitedAt ? new Date(formData.visitedAt).toISOString() : new Date().toISOString(),
        diagnosis: formData.diagnosis.trim() || 'Preliminary diagnosis in progress',
        workPerformed: formData.workPerformed.trim() || null,
        componentsReplaced: formData.componentsReplaced.trim() || null,
        notes: formData.notes.trim() || null,
        outcome: formData.outcome.trim() || null,
        isDraft,
      };

      if (formData.updateJobStatus) {
        payload.updateJobStatus = formData.updateJobStatus;
      }

      let res;
      if (existingDraftId) {
        // Updating existing draft (either saving more draft notes or completing it)
        res = await fetch(`/api/jobs/${id}/visits/${existingDraftId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        // Creating new visit (draft or completed)
        res = await fetch(`/api/jobs/${id}/visits`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, repairJobId: id }),
        });
      }

      const data = await res.json();
      if (!res.ok || !data.success) {
        setServerError(data.error?.message || 'Failed to save visit record.');
        setSubmitting(false);
        setSavingDraft(false);
        return;
      }

      router.push(`/jobs/${id}`);
      router.refresh();
    } catch (err: any) {
      setServerError(err.message || 'An unexpected error occurred.');
      setSubmitting(false);
      setSavingDraft(false);
    }
  }

  if (loading || !currentUser || !job) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Loading visit logging sheet...
      </div>
    );
  }

  const allowedStatuses = getAllowedNextStatuses(job.status, currentUser.role);

  return (
    <AppLayout user={currentUser}>
      <div className="max-w-3xl mx-auto">
        {/* Top Header */}
        <div className="mb-4">
          <Link
            href={`/jobs/${id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-2 transition-colors py-1"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Job {job.jobNumber}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <Wrench className="w-6 h-6 text-brand-600" />
              {existingDraftId ? 'Edit Draft Visit' : 'Record Technician Visit'}
            </h1>
            <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
              {job.jobNumber} &bull; {job.applianceType}
            </span>
          </div>
        </div>

        {/* Mobile Quick Customer Call & Info Banner */}
        <div className="card p-4 mb-5 bg-gradient-to-r from-brand-50/50 to-slate-50 border-brand-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-bold text-sm text-slate-900">{job.customer.name}</div>
            <div className="text-slate-600 flex items-center gap-1 mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
              <span className="leading-snug">{job.customer.address}</span>
            </div>
          </div>
          <a
            href={`tel:${job.customer.phone}`}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-colors min-h-[44px]"
          >
            <Phone className="w-4 h-4" />
            Call: {job.customer.phone}
          </a>
        </div>

        {/* Existing Draft Alert */}
        {existingDraftId && (
          <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-bold">
              <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
              Currently Editing Saved Draft Visit
            </span>
            <span className="text-[11px] text-amber-700">Not yet finalized in audit history</span>
          </div>
        )}

        <div className="card p-5 sm:p-8">
          {serverError && (
            <div
              className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-3"
              role="alert"
            >
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div>{serverError}</div>
            </div>
          )}

          <form onSubmit={(e) => { e.preventDefault(); handleSave(false); }} className="space-y-5">
            {/* Visit Timestamp */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="visitedAt" className="form-label flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-brand-600" />
                  Visit Date & Time <span className="text-rose-500">*</span>
                </label>
                <input
                  id="visitedAt"
                  type="datetime-local"
                  required
                  value={formData.visitedAt}
                  onChange={(e) => setFormData({ ...formData, visitedAt: e.target.value })}
                  className="form-input min-h-[44px]"
                />
              </div>

              <div>
                <label className="form-label flex items-center gap-1.5">
                  <User className="w-4 h-4 text-brand-600" />
                  Technician (Authoritative)
                </label>
                <div className="p-2.5 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 border border-slate-200 min-h-[44px] flex items-center">
                  {currentUser.name} ({currentUser.email})
                </div>
              </div>
            </div>

            {/* Diagnosis */}
            <div>
              <label htmlFor="diagnosis" className="form-label">
                Diagnosis & Technical Findings <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="diagnosis"
                rows={3}
                value={formData.diagnosis}
                onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                placeholder="What is wrong with the appliance? (e.g. Motor windings burnt, defrost timer stuck, drain pipe clogged, compressor capacitor blown...)"
                className="form-input"
              />
              {errors.diagnosis && <p className="form-error">{errors.diagnosis}</p>}
            </div>

            {/* Work Performed */}
            <div>
              <label htmlFor="workPerformed" className="form-label">
                Work Performed <span className="text-slate-400 text-xs font-normal">(Required to complete visit)</span>
              </label>
              <textarea
                id="workPerformed"
                rows={3}
                value={formData.workPerformed}
                onChange={(e) => setFormData({ ...formData, workPerformed: e.target.value })}
                placeholder="Details of actions taken on-site (e.g. Dismounted drive belt, flushed condensate drain line, bench-tested PCB...)"
                className="form-input"
              />
              {errors.workPerformed && <p className="form-error">{errors.workPerformed}</p>}
            </div>

            {/* Components Replaced */}
            <div>
              <label htmlFor="componentsReplaced" className="form-label flex items-center gap-1.5">
                <Package className="w-4 h-4 text-purple-600" />
                Components / Spare Parts Replaced (Optional)
              </label>
              <input
                id="componentsReplaced"
                type="text"
                value={formData.componentsReplaced}
                onChange={(e) =>
                  setFormData({ ...formData, componentsReplaced: e.target.value })
                }
                placeholder="e.g. OEM Drive Motor (WM-500W), 10uF 450V Capacitor"
                className="form-input min-h-[44px]"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Leave empty if no parts were physically replaced during this visit.
              </p>
            </div>

            {/* Outcome */}
            <div>
              <label htmlFor="outcome" className="form-label">
                Visit Outcome Summary <span className="text-slate-400 text-xs font-normal">(Required to complete visit)</span>
              </label>
              <input
                id="outcome"
                type="text"
                value={formData.outcome}
                onChange={(e) => setFormData({ ...formData, outcome: e.target.value })}
                placeholder="e.g. Repair completed successfully, Parts ordered from warehouse, Diagnosis complete"
                className="form-input min-h-[44px]"
              />
              {errors.outcome && <p className="form-error">{errors.outcome}</p>}
            </div>

            {/* Additional Notes */}
            <div>
              <label htmlFor="notes" className="form-label">
                Technician Notes / Follow-Up Recommendations (Optional)
              </label>
              <textarea
                id="notes"
                rows={2}
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Any special remarks, advice given to the customer, next visit timing..."
                className="form-input"
              />
            </div>

            {/* Optional Status Transition */}
            {allowedStatuses.length > 0 && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <label htmlFor="updateJobStatus" className="form-label mb-1">
                  Update Repair Job Status (Optional)
                </label>
                <select
                  id="updateJobStatus"
                  value={formData.updateJobStatus}
                  onChange={(e) =>
                    setFormData({ ...formData, updateJobStatus: e.target.value })
                  }
                  className="form-input bg-white text-xs min-h-[44px]"
                >
                  <option value="">Keep current status ({job.status})</option>
                  {allowedStatuses.map((s) => (
                    <option key={s} value={s}>
                      Update status to: {STATUS_METADATA[s]?.label || s}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500">
                  Selecting a status update here updates the job state machine simultaneously with the visit record.
                </p>
              </div>
            )}

            {/* Action Buttons: Save Draft vs Complete Visit */}
            <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <Link href={`/jobs/${id}`} className="btn-secondary w-full sm:w-auto text-center min-h-[44px] flex items-center justify-center">
                Cancel
              </Link>

              <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  disabled={savingDraft || submitting}
                  onClick={() => handleSave(true)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs flex items-center justify-center gap-1.5 min-h-[44px] transition-colors"
                >
                  <Bookmark className="w-4 h-4 text-amber-600" />
                  {savingDraft ? 'Saving Draft...' : 'Save as Draft'}
                </button>

                <button
                  type="submit"
                  disabled={submitting || savingDraft}
                  className="w-full sm:w-auto btn-primary min-h-[44px] flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  {submitting ? 'Finalizing Visit...' : 'Complete & Finalize Visit'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}

export default function RecordVisitPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
          Loading visit sheet...
        </div>
      }
    >
      <RecordVisitContent />
    </Suspense>
  );
}
