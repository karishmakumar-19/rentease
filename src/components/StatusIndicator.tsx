import { AlertTriangle, CheckCircle2, Clock, Wrench } from 'lucide-react';
import type { MaintenancePriority, MaintenanceStatus, PaymentStatus } from '../types/database';

export function PaymentStatusLabel({ status }: { status: PaymentStatus }) {
  if (status === 'Paid') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>Paid</span>
      </span>
    );
  }
  if (status === 'Overdue') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>Overdue</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span>Pending</span>
    </span>
  );
}

export function MaintenanceStatusLabel({ status }: { status: MaintenanceStatus }) {
  if (status === 'Resolved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>Resolved</span>
      </span>
    );
  }
  if (status === 'In Progress') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
        <Wrench className="h-3.5 w-3.5 shrink-0" />
        <span>In Progress</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
      <span>Open</span>
    </span>
  );
}

export function PriorityLabel({ priority }: { priority: MaintenancePriority }) {
  const color =
    priority === 'High'
      ? 'text-rose-700'
      : priority === 'Medium'
        ? 'text-amber-700'
        : 'text-slate-600';

  return <span className={`text-xs font-medium ${color}`}>{priority} Priority</span>;
}
