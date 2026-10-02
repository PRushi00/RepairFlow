import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { NewCustomerForm } from './NewCustomerForm';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function NewCustomerPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  // Technicians must NOT be able to access /customers/new
  if (user.role === 'TECHNICIAN') {
    redirect('/customers');
  }

  return <NewCustomerForm user={user} />;
}
