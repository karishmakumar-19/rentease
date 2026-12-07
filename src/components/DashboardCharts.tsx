import { formatINR } from '../lib/formatters';
import type { MaintenanceRequest, RentPayment } from '../types/database';

interface DashboardChartsProps {
  payments: RentPayment[];
  maintenance: MaintenanceRequest[];
}

export function DashboardCharts({ payments, maintenance }: DashboardChartsProps) {
  const paidPayments = payments.filter((p) => p.status === 'Paid');
  const pendingPayments = payments.filter((p) => p.status === 'Pending');
  const overduePayments = payments.filter((p) => p.status === 'Overdue');

  const paidAmount = paidPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const pendingAmount = pendingPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const overdueAmount = overduePayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalAmount = paidAmount + pendingAmount + overdueAmount;

  const paidPct = totalAmount > 0 ? Math.round((paidAmount / totalAmount) * 100) : 0;
  const pendingPct = totalAmount > 0 ? Math.round((pendingAmount / totalAmount) * 100) : 0;
  const overduePct = totalAmount > 0 ? Math.max(0, 100 - paidPct - pendingPct) : 0;

  // SVG donut circumference = 2 * PI * 42 ≈ 263.89
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const paidArc = totalAmount > 0 ? (paidAmount / totalAmount) * circumference : 0;
  const pendingArc = totalAmount > 0 ? (pendingAmount / totalAmount) * circumference : 0;
  const overdueArc = totalAmount > 0 ? (overdueAmount / totalAmount) * circumference : 0;

  const openCount = maintenance.filter((m) => m.status === 'Open').length;
  const inProgressCount = maintenance.filter((m) => m.status === 'In Progress').length;
  const resolvedCount = maintenance.filter((m) => m.status === 'Resolved').length;
  const totalMaint = maintenance.length;

  const highCount = maintenance.filter((m) => m.priority === 'High' && m.status !== 'Resolved').length;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Rent Status Breakdown */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Rent Status Breakdown</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Collection distribution across {payments.length} ledger invoices
            </p>
          </div>
          <span className="font-mono text-xs font-medium tabular-nums text-slate-700">
            Total {formatINR(totalAmount)}
          </span>
        </div>

        <div className="flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative h-36 w-36 shrink-0">
            <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90" aria-label="Rent collection donut chart">
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="#F1F5F9"
                strokeWidth="14"
              />
              {totalAmount > 0 && (
                <>
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke="#16A34A"
                    strokeWidth="14"
                    strokeDasharray={`${paidArc} ${circumference}`}
                    strokeDashoffset={0}
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke="#D97706"
                    strokeWidth="14"
                    strokeDasharray={`${pendingArc} ${circumference}`}
                    strokeDashoffset={-paidArc}
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke="#DC2626"
                    strokeWidth="14"
                    strokeDasharray={`${overdueArc} ${circumference}`}
                    strokeDashoffset={-(paidArc + pendingArc)}
                  />
                </>
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-lg font-bold tabular-nums text-slate-900">
                {paidPct}%
              </span>
              <span className="text-[11px] text-slate-500">Collected</span>
            </div>
          </div>

          <div className="w-full flex-1 divide-y divide-slate-100">
            <div className="flex items-center justify-between py-2.5 text-sm">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-xs bg-emerald-600" />
                <span className="font-medium text-slate-800">Paid</span>
                <span className="text-xs text-slate-400 tabular-nums">({paidPayments.length})</span>
              </div>
              <div className="text-right font-mono tabular-nums">
                <span className="font-medium text-slate-900">{formatINR(paidAmount)}</span>
                <span className="ml-2 text-xs text-slate-400">{paidPct}%</span>
              </div>
            </div>

            <div className="flex items-center justify-between py-2.5 text-sm">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-xs bg-amber-600" />
                <span className="font-medium text-slate-800">Pending</span>
                <span className="text-xs text-slate-400 tabular-nums">({pendingPayments.length})</span>
              </div>
              <div className="text-right font-mono tabular-nums">
                <span className="font-medium text-slate-900">{formatINR(pendingAmount)}</span>
                <span className="ml-2 text-xs text-slate-400">{pendingPct}%</span>
              </div>
            </div>

            <div className="flex items-center justify-between py-2.5 text-sm">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-xs bg-rose-600" />
                <span className="font-medium text-slate-800">Overdue</span>
                <span className="text-xs text-slate-400 tabular-nums">({overduePayments.length})</span>
              </div>
              <div className="text-right font-mono tabular-nums">
                <span className="font-medium text-slate-900">{formatINR(overdueAmount)}</span>
                <span className="ml-2 text-xs text-slate-400">{overduePct}%</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Maintenance Request Status */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Maintenance Request Status</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Resolution pipeline across {totalMaint} tenant requests
            </p>
          </div>
          {highCount > 0 && (
            <span className="text-xs font-medium text-rose-700 tabular-nums">
              {highCount} high-priority active
            </span>
          )}
        </div>

        {/* Stacked proportional bar */}
        <div className="mb-6">
          <div className="flex h-3 w-full overflow-hidden rounded-md bg-slate-100">
            {totalMaint > 0 && (
              <>
                <div
                  style={{ width: `${(openCount / totalMaint) * 100}%` }}
                  className="bg-rose-600 transition-all duration-300"
                  title={`Open: ${openCount}`}
                />
                <div
                  style={{ width: `${(inProgressCount / totalMaint) * 100}%` }}
                  className="bg-amber-600 transition-all duration-300"
                  title={`In Progress: ${inProgressCount}`}
                />
                <div
                  style={{ width: `${(resolvedCount / totalMaint) * 100}%` }}
                  className="bg-emerald-600 transition-all duration-300"
                  title={`Resolved: ${resolvedCount}`}
                />
              </>
            )}
          </div>
        </div>

        <div className="space-y-3.5">
          {[
            { label: 'Open', count: openCount, color: 'bg-rose-600', textColor: 'text-rose-700' },
            {
              label: 'In Progress',
              count: inProgressCount,
              color: 'bg-amber-600',
              textColor: 'text-amber-700',
            },
            {
              label: 'Resolved',
              count: resolvedCount,
              color: 'bg-emerald-600',
              textColor: 'text-emerald-700',
            },
          ].map((item) => {
            const pct = totalMaint > 0 ? Math.round((item.count / totalMaint) * 100) : 0;
            return (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-800">{item.label}</span>
                  <span className="font-mono text-xs tabular-nums text-slate-600">
                    <strong className={item.textColor}>{item.count}</strong> ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-sm bg-slate-100">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full ${item.color} transition-all duration-300`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
