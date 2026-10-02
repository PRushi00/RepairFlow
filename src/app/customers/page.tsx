import React from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessionUser } from '@/lib/auth';
import { listCustomers } from '@/services/customer-service';
import { AppLayout } from '@/components/AppLayout';
import { Pagination } from '@/components/Pagination';
import { Users, UserPlus, Search, Phone, MapPin, Wrench } from 'lucide-react';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface CustomersPageProps {
  searchParams: Promise<{
    search?: string;
    page?: string;
  }>;
}

export default async function CustomersPage({ searchParams }: CustomersPageProps) {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  const resolvedParams = await searchParams;
  const search = resolvedParams.search || '';
  const page = parseInt(resolvedParams.page || '1', 10);
  const limit = 10;

  const { customers, pagination } = await listCustomers({ search, page, limit });
  const isStaffOrOwner = user.role === 'OWNER' || user.role === 'STAFF';

  return (
    <AppLayout user={user}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Customers</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-slate-200 text-slate-700">
              {pagination.total} Total
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Directory of customers and their repair history.
          </p>
        </div>

        {isStaffOrOwner && (
          <Link
            href="/customers/new"
            prefetch={false}
            className="btn-primary shrink-0 self-start sm:self-auto"
            data-testid="add-customer-btn"
          >
            <UserPlus className="w-4 h-4" />
            Add Customer
          </Link>
        )}
      </div>

      {/* Search Bar */}
      <div className="card p-4 mb-6 bg-white">
        <form method="GET" action="/customers" className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              name="search"
              defaultValue={search}
              placeholder="Search by customer name, phone number, or address..."
              className="form-input pl-10"
            />
          </div>
          <button type="submit" className="btn-secondary">
            Search
          </button>
          {search && (
            <Link href="/customers" className="text-xs text-slate-500 hover:text-slate-700 px-2">
              Clear
            </Link>
          )}
        </form>
      </div>

      {/* Customers List Table / Cards */}
      <div className="card">
        {customers.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">No customers found</h3>
            <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
              {search
                ? `No customers matched the search query "${search}". Try searching with a different name or phone number.`
                : 'No customer records have been created in the system yet.'}
            </p>
            {isStaffOrOwner && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/customers/new"
                  prefetch={false}
                  className="btn-primary"
                  data-testid="empty-add-customer-btn"
                >
                  <UserPlus className="w-4 h-4" />
                  {search ? 'Add Customer' : 'Create First Customer'}
                </Link>
                {search && (
                  <Link
                    href="/customers"
                    prefetch={false}
                    className="btn-secondary"
                    data-testid="clear-search-btn"
                  >
                    Clear Search
                  </Link>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3.5">Customer Name</th>
                  <th className="px-6 py-3.5">Phone Number</th>
                  <th className="px-6 py-3.5">Address</th>
                  <th className="px-6 py-3.5 text-center">Repair Jobs</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4">
                      <Link
                        href={`/customers/${c.id}`}
                        className="font-bold text-slate-900 hover:text-brand-600 transition-colors block"
                      >
                        {c.name}
                      </Link>
                      {c.notes && (
                        <span className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          {c.notes}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-mono text-xs">{c.phone}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      <div className="flex items-start gap-1.5 max-w-xs">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
                        <span className="text-xs line-clamp-2">{c.address}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        <Wrench className="w-3 h-3 text-slate-500" />
                        {c._count.repairJobs}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        href={`/customers/${c.id}`}
                        className="btn-secondary py-1 px-3 text-xs"
                      >
                        View History &rarr;
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Server Pagination */}
        {customers.length > 0 && (
          <div className="border-t border-slate-200">
            <div className="flex items-center justify-between p-4">
              <div className="text-xs text-slate-500">
                Page <span className="font-semibold text-slate-800">{pagination.page}</span> of{' '}
                <span className="font-semibold text-slate-800">{pagination.totalPages}</span> ({pagination.total} records)
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/customers?search=${encodeURIComponent(search)}&page=${pagination.page - 1}`}
                  className={`btn-secondary py-1 px-3 text-xs ${pagination.page <= 1 ? 'pointer-events-none opacity-40' : ''}`}
                >
                  Previous
                </Link>
                <Link
                  href={`/customers?search=${encodeURIComponent(search)}&page=${pagination.page + 1}`}
                  className={`btn-secondary py-1 px-3 text-xs ${pagination.page >= pagination.totalPages ? 'pointer-events-none opacity-40' : ''}`}
                >
                  Next
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
