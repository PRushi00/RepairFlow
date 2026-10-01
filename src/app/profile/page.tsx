import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { AppLayout } from '@/components/AppLayout';
import { User, Shield, Phone, Mail, CheckCircle2 } from 'lucide-react';

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  const roleDescriptions = {
    OWNER: 'Full administrative access, dashboard operational KPIs, full customer/job/visit CRUD, and technician management.',
    STAFF: 'Customer intake, repair job dispatch, technician assignment, status transition oversight, and customer history review.',
    TECHNICIAN: 'Field repair execution, assigned jobs access, on-site visit recording (diagnosis, work performed, components replaced), and allowed job status updates.',
  };

  return (
    <AppLayout user={user}>
      <div className="max-w-2xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <User className="w-6 h-6 text-brand-600" />
            User Profile & Authorization
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Authoritative session credentials and role-based permissions.
          </p>
        </div>

        <div className="card p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-brand-600 text-white flex items-center justify-center font-extrabold text-xl shadow-md">
              {user.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{user.name}</h2>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-slate-100 text-slate-800 border border-slate-200 uppercase tracking-wider">
                  {user.role}
                </span>
                <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Active Account
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-6 space-y-4 text-sm">
            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                Email Address (Login Identifier)
              </span>
              <div className="flex items-center gap-2 mt-1 text-slate-800 font-medium">
                <Mail className="w-4 h-4 text-slate-400" />
                <span>{user.email}</span>
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                Phone Number
              </span>
              <div className="flex items-center gap-2 mt-1 text-slate-800 font-medium">
                <Phone className="w-4 h-4 text-slate-400" />
                <span>{user.phone || 'No direct phone registered'}</span>
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                System Identifier
              </span>
              <div className="font-mono text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200 mt-1">
                {user.id}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-brand-600" />
              Role Permissions: {user.role}
            </div>
            <p className="text-slate-600 leading-relaxed">
              {roleDescriptions[user.role]}
            </p>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
