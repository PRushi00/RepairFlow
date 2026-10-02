'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/AppLayout';
import { APPLIANCE_TYPES } from '@/lib/validation';
import { AuthenticatedUser } from '@/lib/auth';
import { Edit3, ArrowLeft, AlertCircle, Calendar, User } from 'lucide-react';
import { JobStatus } from '@prisma/client';

export default function EditJobPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;

  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [job, setJob] = useState<any>(null);
  const [technicians, setTechnicians] = useState<any[]>([]);

  const [formData, setFormData] = useState({
    technicianId: '',
    applianceType: '',
    problemDescription: '',
    preferredVisitDate: '',
    scheduledDate: '',
    scheduledTime: '',
    followUpDate: '',
    followUpCompleted: false,
    followUpNotes: '',
    status: '',
    notes: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        const authRes = await fetch('/api/auth/me');
        const authData = await authRes.json();
        if (!authData.success || !authData.data?.user) {
          router.push('/login');
          return;
        }

        if (authData.data.user.role === 'TECHNICIAN') {
          router.push(`/jobs/${id}`); // Technicians cannot edit job parameters
          return;
        }
        setCurrentUser(authData.data.user);

        const [jobRes, techRes] = await Promise.all([
          fetch(`/api/jobs/${id}`),
          fetch('/api/technicians'),
        ]);

        const [jobData, techData] = await Promise.all([jobRes.json(), techRes.json()]);

        if (!jobData.success) {
          setServerError(jobData.error?.message || 'Failed to load job');
          setLoading(false);
          return;
        }

        const j = jobData.data;
        setJob(j);
        setTechnicians(techData.success ? techData.data : []);

        const visitDateStr = j.preferredVisitDate
          ? new Date(j.preferredVisitDate).toISOString().slice(0, 16)
          : '';

        const scheduledDateStr = j.scheduledDate
          ? new Date(j.scheduledDate).toISOString().slice(0, 10)
          : '';

        const followUpDateStr = j.followUpDate
          ? new Date(j.followUpDate).toISOString().slice(0, 10)
          : '';

        setFormData({
          technicianId: j.technicianId || '',
          applianceType: j.applianceType || '',
          problemDescription: j.problemDescription || '',
          preferredVisitDate: visitDateStr,
          scheduledDate: scheduledDateStr,
          scheduledTime: j.scheduledTime || '',
          followUpDate: followUpDateStr,
          followUpCompleted: j.followUpCompleted || false,
          followUpNotes: j.followUpNotes || '',
          status: j.status || '',
          notes: j.notes || '',
        });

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
    if (!formData.applianceType.trim()) {
      errs.applianceType = 'Appliance category is required.';
    }
    if (!formData.problemDescription.trim() || formData.problemDescription.trim().length < 5) {
      errs.problemDescription = 'Problem description must be at least 5 characters.';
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
        applianceType: formData.applianceType,
        problemDescription: formData.problemDescription,
        preferredVisitDate: formData.preferredVisitDate
          ? new Date(formData.preferredVisitDate).toISOString()
          : null,
        scheduledDate: formData.scheduledDate
          ? new Date(formData.scheduledDate).toISOString()
          : null,
        scheduledTime: formData.scheduledTime.trim() || null,
        followUpDate: formData.followUpDate
          ? new Date(formData.followUpDate).toISOString()
          : null,
        followUpCompleted: formData.followUpCompleted,
        followUpNotes: formData.followUpNotes.trim() || null,
        technicianId: formData.technicianId || null,
        notes: formData.notes || null,
      };

      if (formData.status && formData.status !== job.status) {
        payload.status = formData.status;
      }

      const res = await fetch(`/api/jobs/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setServerError(data.error?.message || 'Failed to update job');
        setSubmitting(false);
        return;
      }

      router.push(`/jobs/${id}`);
      router.refresh();
    } catch (err: any) {
      setServerError(err.message || 'An unexpected error occurred');
      setSubmitting(false);
    }
  }

  if (loading || !currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Loading repair job...
      </div>
    );
  }

  return (
    <AppLayout user={currentUser}>
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <Link
            href={`/jobs/${id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Job {job?.jobNumber}
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Edit3 className="w-6 h-6 text-brand-600" />
            Edit Repair Job {job?.jobNumber}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Customer: <span className="font-semibold text-slate-900">{job?.customer.name}</span> ({job?.customer.phone})
          </p>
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="applianceType" className="form-label">
                  Appliance Category <span className="text-rose-500">*</span>
                </label>
                <select
                  id="applianceType"
                  value={formData.applianceType}
                  onChange={(e) => setFormData({ ...formData, applianceType: e.target.value })}
                  className="form-input"
                >
                  {APPLIANCE_TYPES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
                {errors.applianceType && <p className="form-error">{errors.applianceType}</p>}
              </div>

              <div>
                <label htmlFor="preferredVisitDate" className="form-label">
                  Customer Preferred Window (Optional)
                </label>
                <input
                  id="preferredVisitDate"
                  type="datetime-local"
                  value={formData.preferredVisitDate}
                  onChange={(e) =>
                    setFormData({ ...formData, preferredVisitDate: e.target.value })
                  }
                  className="form-input"
                />
              </div>
            </div>

            {/* Confirmed Schedule & Follow-up Section */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                Confirmed Visit Schedule & Follow-up
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="scheduledDate" className="form-label text-xs">
                    Scheduled Visit Date
                  </label>
                  <input
                    id="scheduledDate"
                    type="date"
                    value={formData.scheduledDate}
                    onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
                    className="form-input bg-white text-xs"
                  />
                </div>

                <div>
                  <label htmlFor="scheduledTime" className="form-label text-xs">
                    Scheduled Time Slot
                  </label>
                  <input
                    id="scheduledTime"
                    type="text"
                    placeholder="e.g. 09:00 AM or 02:30 PM"
                    value={formData.scheduledTime}
                    onChange={(e) => setFormData({ ...formData, scheduledTime: e.target.value })}
                    className="form-input bg-white text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/60">
                <div>
                  <label htmlFor="followUpDate" className="form-label text-xs">
                    Staff Follow-Up Date
                  </label>
                  <input
                    id="followUpDate"
                    type="date"
                    value={formData.followUpDate}
                    onChange={(e) => setFormData({ ...formData, followUpDate: e.target.value })}
                    className="form-input bg-white text-xs"
                  />
                </div>

                <div className="flex items-center gap-2 pt-6">
                  <input
                    id="followUpCompleted"
                    type="checkbox"
                    checked={formData.followUpCompleted}
                    onChange={(e) =>
                      setFormData({ ...formData, followUpCompleted: e.target.checked })
                    }
                    className="rounded border-slate-300 text-brand-600 focus:ring-brand-500 w-4 h-4"
                  />
                  <label htmlFor="followUpCompleted" className="text-xs font-semibold text-slate-700">
                    Mark Follow-Up Completed
                  </label>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="problemDescription" className="form-label">
                Problem Description <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="problemDescription"
                rows={3}
                required
                value={formData.problemDescription}
                onChange={(e) =>
                  setFormData({ ...formData, problemDescription: e.target.value })
                }
                className="form-input"
              />
              {errors.problemDescription && (
                <p className="form-error">{errors.problemDescription}</p>
              )}
            </div>

            {/* Technician Assignment */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <label htmlFor="technicianId" className="form-label flex items-center gap-1.5">
                <User className="w-4 h-4 text-brand-600" />
                Assigned Technician
              </label>
              <select
                id="technicianId"
                value={formData.technicianId}
                onChange={(e) => setFormData({ ...formData, technicianId: e.target.value })}
                className="form-input bg-white"
              >
                <option value="">-- Unassigned (Pending Dispatch) --</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.activeJobs} active jobs)
                  </option>
                ))}
              </select>
            </div>

            {/* Operational Notes */}
            <div>
              <label htmlFor="notes" className="form-label">
                Operational Notes & Instructions
              </label>
              <textarea
                id="notes"
                rows={3}
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="form-input"
              />
            </div>

            <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
              <Link href={`/jobs/${id}`} className="btn-secondary">
                Cancel
              </Link>
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? 'Saving Changes...' : 'Save Job Details'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}
