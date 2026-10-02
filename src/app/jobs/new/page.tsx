'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/AppLayout';
import { APPLIANCE_TYPES } from '@/lib/validation';
import { AuthenticatedUser } from '@/lib/auth';
import { PlusCircle, ArrowLeft, AlertCircle, Calendar, User, Wrench } from 'lucide-react';

interface CustomerOption {
  id: string;
  name: string;
  phone: string;
  address: string;
}

interface TechOption {
  id: string;
  name: string;
  phone: string | null;
  activeJobs: number;
}

function NewJobForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedCustomerId = searchParams.get('customerId') || '';

  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [loading, setLoading] = useState(true);

  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [technicians, setTechnicians] = useState<TechOption[]>([]);

  const [formData, setFormData] = useState({
    customerId: preselectedCustomerId,
    technicianId: '',
    applianceType: 'Washing Machine',
    problemDescription: '',
    preferredVisitDate: '',
    scheduledDate: '',
    scheduledTime: '',
    followUpDate: '',
    notes: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function init() {
      try {
        const authRes = await fetch('/api/auth/me');
        const authData = await authRes.json();
        if (!authData.success || !authData.data?.user) {
          router.push('/login');
          return;
        }

        if (authData.data.user.role === 'TECHNICIAN') {
          router.push('/jobs'); // Technicians cannot create jobs
          return;
        }
        setCurrentUser(authData.data.user);

        // Fetch customers list for dropdown
        const custRes = await fetch('/api/customers?limit=100');
        const custData = await custRes.json();
        if (custData.success) {
          setCustomers(custData.data.customers);
        }

        // Fetch technicians list
        const techRes = await fetch('/api/technicians');
        const techData = await techRes.json();
        if (techData.success) {
          setTechnicians(techData.data);
        }

        setLoading(false);
      } catch (err: any) {
        setServerError('Failed to initialize page data.');
        setLoading(false);
      }
    }

    init();
  }, [router]);

  function validate() {
    const errs: Record<string, string> = {};
    if (!formData.customerId) {
      errs.customerId = 'Please select a customer for this repair job.';
    }
    if (!formData.applianceType.trim()) {
      errs.applianceType = 'Please select or specify the appliance type.';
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
      const payload = {
        customerId: formData.customerId,
        technicianId: formData.technicianId || null,
        applianceType: formData.applianceType,
        problemDescription: formData.problemDescription,
        preferredVisitDate: formData.preferredVisitDate ? new Date(formData.preferredVisitDate).toISOString() : null,
        scheduledDate: formData.scheduledDate ? new Date(formData.scheduledDate).toISOString() : null,
        scheduledTime: formData.scheduledTime.trim() || null,
        followUpDate: formData.followUpDate ? new Date(formData.followUpDate).toISOString() : null,
        notes: formData.notes || null,
      };

      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setServerError(data.error?.message || 'Failed to create repair job');
        setSubmitting(false);
        return;
      }

      router.push(`/jobs/${data.data.id}`);
      router.refresh();
    } catch (err: any) {
      setServerError(err.message || 'An unexpected error occurred');
      setSubmitting(false);
    }
  }

  if (loading || !currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Loading...
      </div>
    );
  }

  return (
    <AppLayout user={currentUser}>
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <Link
            href="/jobs"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Repair Jobs
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <PlusCircle className="w-6 h-6 text-brand-600" />
            Create New Repair Job
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Dispatch a new repair work order, assign a technician, and specify appliance issue details.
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
            {/* Customer Selection */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="customerId" className="form-label mb-0">
                  Select Customer <span className="text-rose-500">*</span>
                </label>
                <Link
                  href="/customers/new"
                  target="_blank"
                  className="text-xs font-semibold text-brand-600 hover:underline"
                >
                  + Add New Customer
                </Link>
              </div>

              <select
                id="customerId"
                required
                value={formData.customerId}
                onChange={(e) => setFormData({ ...formData, customerId: e.target.value })}
                className="form-input"
              >
                <option value="">-- Choose a registered customer --</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone}) - {c.address}
                  </option>
                ))}
              </select>
              {errors.customerId && <p className="form-error">{errors.customerId}</p>}
            </div>

            {/* Appliance Details */}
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

            {/* Confirmed Schedule & Follow-up */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <label htmlFor="scheduledDate" className="form-label text-xs font-semibold">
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
                <label htmlFor="scheduledTime" className="form-label text-xs font-semibold">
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

              <div>
                <label htmlFor="followUpDate" className="form-label text-xs font-semibold">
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
            </div>

            {/* Problem Description */}
            <div>
              <label htmlFor="problemDescription" className="form-label">
                Problem Description & Symptoms <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="problemDescription"
                rows={3}
                required
                value={formData.problemDescription}
                onChange={(e) =>
                  setFormData({ ...formData, problemDescription: e.target.value })
                }
                placeholder="Describe what the customer reported (e.g. error code displayed, leaking water, drum not spinning, noises...)"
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
                Assign Technician (Optional - Can be assigned later)
              </label>
              <select
                id="technicianId"
                value={formData.technicianId}
                onChange={(e) => setFormData({ ...formData, technicianId: e.target.value })}
                className="form-input bg-white"
              >
                <option value="">-- Leave Unassigned (Pending Dispatch) --</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} &bull; Current Workload: {t.activeJobs} active jobs
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500 mt-1">
                Assigning a technician will automatically set the job status to Scheduled if a visit date is set.
              </p>
            </div>

            {/* Operational Notes */}
            <div>
              <label htmlFor="notes" className="form-label">
                Internal Operational Notes (Optional)
              </label>
              <textarea
                id="notes"
                rows={2}
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Internal dispatch instructions, access instructions, special parts required..."
                className="form-input"
              />
            </div>

            <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
              <Link href="/jobs" className="btn-secondary">
                Cancel
              </Link>
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? 'Creating Job...' : 'Create & Dispatch Job'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}

export default function NewJobPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
          Loading job form...
        </div>
      }
    >
      <NewJobForm />
    </Suspense>
  );
}
