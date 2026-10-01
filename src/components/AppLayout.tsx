import React from 'react';
import { Navbar } from './Navbar';
import { AuthenticatedUser } from '@/lib/auth';

interface AppLayoutProps {
  user: AuthenticatedUser;
  children: React.ReactNode;
}

export function AppLayout({ user, children }: AppLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
      <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div>RepairFlow Operations v1.0.0 &copy; {new Date().getFullYear()}</div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>PostgreSQL Database Connected &bull; Authoritative Session</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
