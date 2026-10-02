'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AuthenticatedUser } from '@/lib/auth';
import {
  Wrench,
  LayoutDashboard,
  Users,
  ClipboardList,
  UserCheck,
  LogOut,
  User,
  Menu,
  X,
} from 'lucide-react';

interface NavbarProps {
  user: AuthenticatedUser;
}

export function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isStaffOrOwner = user.role === 'OWNER' || user.role === 'STAFF';

  const navLinks = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/jobs', label: isStaffOrOwner ? 'Repair Jobs' : 'My Jobs', icon: ClipboardList },
    { href: '/customers', label: 'Customers', icon: Users },
    ...(isStaffOrOwner
      ? [{ href: '/technicians', label: 'Technicians', icon: UserCheck }]
      : []),
  ];

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } catch (err) {
      console.error('Logout error:', err);
      router.push('/login');
    }
  }

  const roleBadgeColor = {
    OWNER: 'bg-rose-100 text-rose-800 border-rose-200',
    STAFF: 'bg-blue-100 text-blue-800 border-blue-200',
    TECHNICIAN: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  }[user.role];

  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          {/* Logo and Nav links */}
          <div className="flex items-center">
            <Link href="/dashboard" className="flex items-center gap-2.5 font-bold text-slate-900 group">
              <div className="w-9 h-9 rounded-lg bg-brand-600 text-white flex items-center justify-center shadow-sm group-hover:bg-brand-700 transition-colors">
                <Wrench className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="text-lg leading-tight tracking-tight font-extrabold text-slate-900">
                  Repair<span className="text-brand-600">Flow</span>
                </span>
                <span className="text-[10px] text-slate-400 font-medium tracking-wider uppercase">
                  Appliance Operations
                </span>
              </div>
            </Link>

            <div className="hidden md:ml-8 md:flex md:space-x-1">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    prefetch={false}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-brand-50 text-brand-700 font-semibold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-brand-600' : 'text-slate-400'}`} />
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* User profile & logout */}
          <div className="hidden md:flex md:items-center md:gap-3">
            <Link
              href="/profile"
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-semibold text-xs border border-slate-200">
                {user.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="text-left text-xs">
                <div className="font-semibold text-slate-900">{user.name}</div>
                <div className="text-[10px] text-slate-500">{user.email}</div>
              </div>
              <span
                className={`ml-1 px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${roleBadgeColor}`}
              >
                {user.role}
              </span>
            </Link>

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              aria-label="Sign out"
              title="Sign out"
              className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-rose-100"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile menu button */}
          <div className="flex items-center md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-2 pb-4 space-y-1">
          <div className="py-2 px-3 border-b border-slate-100 mb-2">
            <div className="font-semibold text-slate-900 text-sm">{user.name}</div>
            <div className="text-xs text-slate-500">{user.email}</div>
            <span
              className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${roleBadgeColor}`}
            >
              {user.role}
            </span>
          </div>

          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                prefetch={false}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium ${
                  isActive
                    ? 'bg-brand-50 text-brand-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-5 h-5 text-slate-400" />
                {link.label}
              </Link>
            );
          })}

          <Link
            href="/profile"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-slate-600 hover:bg-slate-100"
          >
            <User className="w-5 h-5 text-slate-400" />
            My Profile
          </Link>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="w-5 h-5" />
            Sign Out
          </button>
        </div>
      )}
    </nav>
  );
}
