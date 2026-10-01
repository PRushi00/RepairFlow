'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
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
} from 'lucide-react';

export default function RecordVisitPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;

  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [job, setJob] = useState<any>(null);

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

        // Suggest default next status based on current status
        let defaultNextStatus = '';
        if (j.status === JobStatus.SCHEDULED || j.status === JobStatus.PENDING) {
          defaultNextStatus = JobStatus.IN_PROGRESS;
        }

        setFormData((prev) => ({
          ...prev,
          updateJobStatus: defaultNextStatus,
        }));

        setLoading(false);
      } catch (err: any) {
        setServerError('Error loading data');
        setLoading(false);
      }
    }

    if (id) {
      loadData();
    }
  }, [id, router]);

  function validate() {
    const errs: Record<string, string> = {};
    if (!formData.diagnosis.trim() || formData.diagnosis.trim().length < 3) {
      errs.diagnosis = 'Please enter a clear diagnosis of the appliance issue.';
    }
    if (!formData.workPerformed.trim() || formData.workPerformed.trim().length < 3) {
      errs.workPerformed = 'Please describe the actual work performed during this visit.';
    }
    if (!formData.outcome.trim() || formData.outcome.trim().length < 2) {
      errs.outcome = 'Outcome is required (e.g. Repair completed, Parts ordered, Diagnosis only).';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);

    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload: any = {
        visitedAt: formData.visitedAt ? new Date(formData.visitedAt).toISOString() : new Date().toISOString(),
        diagnosis: formData.diagnosis.trim(),
        workPerformed: formData.workPerformed.trim(),
        componentsReplaced: formData.componentsReplaced.trim() || null,
        notes: formData.notes.trim() || null,
        outcome: formData.outcome.trim(),
      };

      if (formData.updateJobStatus) {
        payload.updateJobStatus = formData.updateJobStatus;
      }

      const res = await fetch(`/api/jobs/${id}/visits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setServerError(data.error?.message || 'Failed to record visit.');
        setSubmitting(false);
        return;
      }

      router.push(`/jobs/${id}`);
      router.refresh();
    } catch (err: any) {
      setServerError(err.message || 'An unexpected error occurred.');
      setSubmitting(false);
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
        <div className="mb-6">
          <Link
            href={`/jobs/${id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Job {job.jobNumber}
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
              <Wrench className="w-6 h-6 text-brand-600" />
              Record Technician Visit
            </h1>
            <span className="text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
              Job: {job.jobNumber} &bull; {job.applianceType}
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Log on-site diagnostic findings, technical work executed, parts replaced, and update job status.
          </p>
        </div>

        {/* Customer on-site summary banner */}
        <div className="card p-4 mb-6 bg-brand-50/40 border-brand-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-bold text-sm text-slate-900">{job.customer.name}</div>
            <div className="text-slate-600 flex items-center gap-1 mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              {job.customer.address}
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-slate-700 sm:text-right">
            <Phone className="w-3.5 h-3.5 text-slate-400" />
            <a href={`tel:${job.customer.phone}`} className="font-mono font-semibold hover:underline">
              {job.customer.phone}
            </a>
          </div>
        </div>

        <div className="card p-6 sm:p-8">
          {serverError && (
            <div
              className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-3"
              role="alert"
            >
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div>{serverError}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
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
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label flex items-center gap-1.5">
                  <User className="w-4 h-4 text-brand-600" />
                  Technician (Authoritative)
                </label>
                <div className="p-2.5 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 border border-slate-200">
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
                required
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
                Work Performed <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="workPerformed"
                rows={3}
                required
                value={formData.workPerformed}
                onChange={(e) => setFormData({ ...formData, workPerformed: e.target.value })}
                placeholder="Details of actions taken on-site (e.g. Dismounted drive belt, flushed condensate drain line with nitrogen, bench-tested PCB, recharged R600a refrigerant...)"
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
                placeholder="e.g. OEM Washing Machine Drive Motor (WM-500W), 10uF 450V Capacitor (Leave blank if none)"
                className="form-input"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Leave empty if no parts were physically replaced during this visit.
              </p>
            </div>

            {/* Outcome */}
            <div>
              <label htmlFor="outcome" className="form-label">
                Visit Outcome Summary <span className="text-rose-500">*</span>
              </label>
              <input
                id="outcome"
                type="text"
                required
                value={formData.outcome}
                onChange={(e) => setFormData({ ...formData, outcome: e.target.value })}
                placeholder="e.g. Repair completed successfully & tested, Parts ordered from warehouse - ETA 2 days, Diagnosis only"
                className="form-input"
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
                  className="form-input bg-white text-xs"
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

            <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
              <Link href={`/jobs/${id}`} className="btn-secondary">
                Cancel
              </Link>
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? 'Saving Visit Record...' : 'Save Historical Visit Record'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}
