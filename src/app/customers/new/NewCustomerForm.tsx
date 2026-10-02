'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/AppLayout';
import { UserPlus, ArrowLeft, AlertCircle, AlertTriangle } from 'lucide-react';
import { AuthenticatedUser } from '@/lib/auth';

interface NewCustomerFormProps {
  user: AuthenticatedUser;
}

export function NewCustomerForm({ user }: NewCustomerFormProps) {
  const router = useRouter();

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: '',
    notes: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Duplicate phone warning state
  const [duplicateMatches, setDuplicateMatches] = useState<Array<{
    id: string;
    name: string;
    phone: string;
    address: string;
  }>>([]);
  const [checkingPhone, setCheckingPhone] = useState(false);

  useEffect(() => {
    const raw = formData.phone.trim();
    if (raw.length < 4) {
      setDuplicateMatches([]);
      return;
    }

    const timer = setTimeout(async () => {
      setCheckingPhone(true);
      try {
        const res = await fetch(`/api/customers/check-phone?phone=${encodeURIComponent(raw)}`);
        const json = await res.json();
        if (json.success && Array.isArray(json.data?.matches)) {
          setDuplicateMatches(json.data.matches);
        }
      } catch (e) {
        // Ignore background check failure
      } finally {
        setCheckingPhone(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [formData.phone]);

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

  return (
    <AppLayout user={user}>
      <div className="max-w-2xl mx-auto">
        <div className="mb-6">
          <Link
            href="/customers"
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-2 transition-colors"
            data-testid="back-to-customers-link"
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

              {checkingPhone && (
                <p className="text-[11px] text-slate-400 mt-1 italic">Checking for existing customer match...</p>
              )}

              {duplicateMatches.length > 0 && (
                <div className="mt-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-amber-800">
                    <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    Existing Customer Match ({duplicateMatches.length})
                  </div>
                  <p className="text-amber-700 text-[11px]">
                    An existing customer already matches this phone number. Verify to avoid creating an accidental duplicate:
                  </p>
                  <div className="space-y-1.5 pt-0.5">
                    {duplicateMatches.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between p-2 rounded-lg bg-white/90 border border-amber-200"
                      >
                        <div className="truncate">
                          <span className="font-bold text-slate-900">{m.name}</span>
                          <span className="text-slate-500 font-mono ml-2">({m.phone})</span>
                          <div className="text-[11px] text-slate-500 truncate max-w-xs">{m.address}</div>
                        </div>
                        <Link
                          href={`/customers/${m.id}`}
                          target="_blank"
                          className="text-xs font-semibold text-brand-600 hover:underline flex-shrink-0 ml-2"
                        >
                          View Profile &rarr;
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              )}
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
              <Link
                href="/customers"
                prefetch={false}
                className="btn-secondary"
                data-testid="cancel-customer-btn"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary"
                data-testid="submit-customer-btn"
              >
                {submitting ? 'Saving Customer...' : 'Save & Continue'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}
