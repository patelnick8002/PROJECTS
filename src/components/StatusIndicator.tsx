import React from 'react';
import { CheckCircle2, Clock, Edit3, XCircle } from 'lucide-react';
import type { PayrollStatus, RecordStatus } from '../types';

interface StatusIndicatorProps {
  status: RecordStatus | PayrollStatus;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ status }) => {
  const config: Record<
    RecordStatus | PayrollStatus,
    { textClass: string; icon: React.ReactNode }
  > = {
    Draft: {
      textClass: 'text-slate-600',
      icon: <Edit3 className="w-3.5 h-3.5 shrink-0" />,
    },
    'Pending Review': {
      textClass: 'text-amber-700',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    Approved: {
      textClass: 'text-emerald-700',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    Rejected: {
      textClass: 'text-rose-700',
      icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
    },
    Paid: {
      textClass: 'text-emerald-700',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    Pending: {
      textClass: 'text-amber-700',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
  };

  const current = config[status] || config.Draft;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${current.textClass}`}>
      {current.icon}
      <span>{status}</span>
    </span>
  );
};
