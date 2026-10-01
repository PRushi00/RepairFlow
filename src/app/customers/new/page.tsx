'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/AppLayout';
import { UserPlus, ArrowLeft, AlertCircle } from 'lucide-react';
import { AuthenticatedUser } from '@/lib/auth';

export default function NewCustomerPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: '',
    notes: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (!data.success || !data.data?.user) {
          router.push('/login');
          return;
        }
        if (data.data.user.role === 'TECHNICIAN') {
          router.push('/customers'); // Technicians cannot create customers
          return;
        }
        setCurrentUser(data.data.user);
        setLoadingUser(false);
      })
      .catch(() => router.push('/login'));
  }, [router]);

  function validate() {
    const errs: Record<string, string> = {};
    if (!formData.name.trim() || formData.name.trim().length < 2) {
      errs.name = 'Full customer name is required (at least 2 characters).';
    }
    if (!formData.phone.trim() || formData.phone.trim().length < 7) {
      errs.phone = 'Valid phone number is required (at least 7 digits).';
    }
    if (!formData.address.trim() || formData.address.trim().length < 5) {
      errs.address = 'Service address is required (at least 5 characters).';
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
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setServerError(data.error?.message || 'Failed to save customer');
        setSubmitting(false);
        return;
      }

      // Navigate to customer detail page
      router.push(`/customers/${data.data.id}`);
      router.refresh();
    } catch (err: any) {
      setServerError(err.message || 'An unexpected error occurred');
      setSubmitting(false);
    }
  }

  if (loadingUser || !currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Loading...
      </div>
    );
  }

  return (
    <AppLayout user={currentUser}>
      <div className="max-w-2xl mx-auto">
        <div className="mb-6">
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Customers Directory
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <UserPlus className="w-6 h-6 text-brand-600" />
            Add New Customer
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Record customer contact details and service address for repair tracking.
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

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="name" className="form-label">
                Customer Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="name"
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Ramesh Chandra"
                className="form-input"
              />
              {errors.name && <p className="form-error">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="phone" className="form-label">
                Primary Phone Number <span className="text-rose-500">*</span>
              </label>
              <input
                id="phone"
                type="tel"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="e.g. +91 98765 43210 or 9876543210"
                className="form-input font-mono"
              />
              {errors.phone && <p className="form-error">{errors.phone}</p>}
              <p className="text-[11px] text-slate-500 mt-1">
                Used by dispatch and technicians to coordinate on-site visits.
              </p>
            </div>

            <div>
              <label htmlFor="address" className="form-label">
                Service Address / Location <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="address"
                rows={3}
                required
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Flat / House number, Apartment or Building name, Street, Landmark, Area..."
                className="form-input"
              />
              {errors.address && <p className="form-error">{errors.address}</p>}
            </div>

            <div>
              <label htmlFor="notes" className="form-label">
                Customer Notes & Preferences (Optional)
              </label>
              <textarea
                id="notes"
                rows={2}
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="e.g. Call 15 mins before arrival, preferred time slot, gate code..."
                className="form-input"
              />
            </div>

            <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
              <Link href="/customers" className="btn-secondary">
                Cancel
              </Link>
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? 'Saving Customer...' : 'Save & Continue'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}
