'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Wrench, Shield, CheckCircle2, ArrowRight } from 'lucide-react';

const DEMO_USERS = [
  {
    role: 'OWNER',
    name: 'Rajesh Gupta',
    title: 'Business Owner',
    email: 'owner@repairflow.local',
    badge: 'bg-rose-100 text-rose-800 border-rose-200',
    desc: 'Full visibility, technician workload, operational oversight',
  },
  {
    role: 'STAFF',
    name: 'Sunita Patel',
    title: 'Dispatcher / Staff',
    email: 'staff@repairflow.local',
    badge: 'bg-blue-100 text-blue-800 border-blue-200',
    desc: 'Customer intake, job dispatch, technician assignment',
  },
  {
    role: 'TECHNICIAN',
    name: 'Ravi Kumar',
    title: 'Field Technician',
    email: 'ravi@repairflow.local',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    desc: 'Assigned jobs, on-site visit logs, status updates',
  },
  {
    role: 'TECHNICIAN',
    name: 'Anita Sharma',
    title: 'Field Technician',
    email: 'anita@repairflow.local',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    desc: 'Assigned jobs, diagnostics, component records',
  },
  {
    role: 'TECHNICIAN',
    name: 'Vikram Singh',
    title: 'Field Technician',
    email: 'vikram@repairflow.local',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    desc: 'HVAC & cooling repairs, visit logs',
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e?: React.FormEvent, customEmail?: string, customPassword?: string) {
    if (e) e.preventDefault();
    setError(null);
    setLoading(true);

    const loginEmail = customEmail || email;
    const loginPassword = customPassword || password;

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error?.message || 'Login failed. Please check your credentials.');
        setLoading(false);
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.');
      setLoading(false);
    }
  }

  function handleQuickLogin(userEmail: string) {
    setEmail(userEmail);
    setPassword('Password123!');
    handleLogin(undefined, userEmail, 'Password123!');
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="w-14 h-14 rounded-2xl bg-brand-600 text-white flex items-center justify-center shadow-md">
            <Wrench className="w-8 h-8" />
          </div>
        </div>
        <h1 className="mt-4 text-center text-3xl font-extrabold text-slate-900 tracking-tight">
          Repair<span className="text-brand-600">Flow</span>
        </h1>
        <p className="mt-1 text-center text-sm text-slate-600">
          Internal Repair Operations Management
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-xl px-4">
        <div className="bg-white py-8 px-6 sm:px-10 shadow-lg rounded-2xl border border-slate-200/80">
          {error && (
            <div
              className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-3"
              role="alert"
            >
              <div className="w-2 h-2 rounded-full bg-rose-500 mt-1.5 flex-shrink-0" />
              <div>{error}</div>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="email" className="form-label">
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@repairflow.local"
                className="form-input"
              />
            </div>

            <div>
              <label htmlFor="password" className="form-label">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="form-input"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary py-3 text-base font-semibold shadow"
            >
              {loading ? 'Authenticating...' : 'Sign In to Operations'}
            </button>
          </form>

          {/* Quick Demo Logins Section */}
          <div className="mt-8 pt-6 border-t border-slate-200">
            <div className="flex items-center gap-2 mb-3">
              <Shield className="w-4 h-4 text-brand-600" />
              <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Instant Demo Access (One-Click Sign In)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Select a role below to sign in immediately and test authoritative workflows:
            </p>

            <div className="space-y-2">
              {DEMO_USERS.map((demo) => (
                <button
                  key={demo.email}
                  type="button"
                  onClick={() => handleQuickLogin(demo.email)}
                  disabled={loading}
                  className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-brand-300 hover:bg-brand-50/50 transition-all flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-700 group-hover:bg-brand-100 group-hover:text-brand-700 transition-colors">
                      {demo.name[0]}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{demo.name}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${demo.badge}`}>
                          {demo.role}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{demo.desc}</div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-brand-600 group-hover:translate-x-0.5 transition-all" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>PostgreSQL backend &bull; Role-based server authorization &bull; Audited state machine</span>
        </div>
      </div>
    </div>
  );
}
