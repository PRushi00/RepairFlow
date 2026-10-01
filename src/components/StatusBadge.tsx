import React from 'react';
import { JobStatus } from '@prisma/client';
import { STATUS_METADATA } from '@/lib/status-machine';
import { Clock, Calendar, Wrench, Package, CheckCircle2, XCircle } from 'lucide-react';

interface StatusBadgeProps {
  status: JobStatus;
  showIcon?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const STATUS_ICONS: Record<JobStatus, React.ComponentType<{ className?: string }>> = {
  PENDING: Clock,
  SCHEDULED: Calendar,
  IN_PROGRESS: Wrench,
  WAITING_FOR_PARTS: Package,
  COMPLETED: CheckCircle2,
  CANCELLED: XCircle,
};

export function StatusBadge({ status, showIcon = true, size = 'md' }: StatusBadgeProps) {
  const meta = STATUS_METADATA[status] || {
    label: status,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const IconComponent = STATUS_ICONS[status];

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
    lg: 'text-sm px-3 py-1.5',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-full border ${meta.badgeClass} ${sizeClasses[size]}`}
      role="status"
      aria-label={`Status: ${meta.label}`}
    >
      {showIcon && IconComponent && <IconComponent className="w-3.5 h-3.5 flex-shrink-0" />}
      <span>{meta.label}</span>
    </span>
  );
}
