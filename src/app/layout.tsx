import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'RepairFlow - Appliance Repair Operations',
  description: 'Internal operations management application for local home appliance repair businesses.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </head>
      <body className="bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
