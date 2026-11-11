import React from 'react';
import { InvoiceStatus, PaymentStatus, QuotationStatus } from '../../types';

interface StatusBadgeProps {
  status: InvoiceStatus | PaymentStatus | QuotationStatus | 'overdue' | 'voided' | 'active';
}

const statusConfig: Record<string, { label: string; classes: string; dot: string }> = {
  paid: {
    label: 'Paid',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  partially_paid: {
    label: 'Partially Paid',
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-500',
  },
  unpaid: {
    label: 'Unpaid',
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  pending: {
    label: 'Pending',
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  overdue: {
    label: 'Overdue',
    classes: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
  },
  draft: {
    label: 'Draft',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-400',
  },
  voided: {
    label: 'Voided',
    classes: 'bg-slate-100 text-slate-500 border-slate-200 line-through',
    dot: 'bg-slate-400',
  },
  void: {
    label: 'Void',
    classes: 'bg-slate-100 text-slate-500 border-slate-200 line-through',
    dot: 'bg-slate-400',
  },
  cancelled: {
    label: 'Cancelled',
    classes: 'bg-slate-100 text-slate-500 border-slate-200 line-through',
    dot: 'bg-slate-400',
  },
  active: {
    label: 'Active',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  DRAFT: {
    label: 'Draft',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-400',
  },
  SENT: {
    label: 'Sent',
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-500',
  },
  ACCEPTED: {
    label: 'Accepted',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  REJECTED: {
    label: 'Rejected',
    classes: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
  },
  EXPIRED: {
    label: 'Expired',
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  CONVERTED: {
    label: 'Converted',
    classes: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dot: 'bg-indigo-500',
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const config = statusConfig[status] || statusConfig.pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${config.classes}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
};
