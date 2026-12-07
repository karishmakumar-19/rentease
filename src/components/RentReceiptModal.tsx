import { Download, Printer, X } from 'lucide-react';
import { formatDate, formatINR } from '../lib/formatters';
import type { Apartment, RentPayment, Tenant } from '../types/database';

interface RentReceiptModalProps {
  payment: RentPayment | null;
  apartment: Apartment;
  tenant: Tenant;
  onClose: () => void;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function RentReceiptModal({
  payment,
  apartment,
  tenant,
  onClose,
}: RentReceiptModalProps) {
  if (!payment) return null;

  const receiptNumber =
    payment.razorpay_payment_id || `RE-${payment.id.slice(0, 8).toUpperCase()}`;

  function handleDownloadReceipt() {
    if (!payment) return;
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Rent Receipt - ${escapeHtml(receiptNumber)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; padding: 40px; max-width: 720px; margin: 0 auto; }
  .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px; }
  .title { font-size: 22px; font-weight: 700; margin: 0; }
  .meta { font-size: 13px; color: #475569; margin-top: 4px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 24px; }
  .label { font-size: 11px; text-transform: uppercase; color: #64748b; letter-spacing: 0.05em; }
  .val { font-size: 14px; font-weight: 600; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th, td { border: 1px solid #cbd5e1; padding: 12px; text-align: left; font-size: 14px; }
  th { background: #f8fafc; font-weight: 600; }
  .right { text-align: right; font-variant-numeric: tabular-nums; }
  .footer { margin-top: 32px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 16px; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="title">RentEase Payment Receipt</h1>
      <p class="meta">${escapeHtml(apartment.name)} (${escapeHtml(apartment.apartment_code)})</p>
      <p class="meta">${escapeHtml(apartment.address)}, ${escapeHtml(apartment.city)}</p>
    </div>
    <div style="text-align:right">
      <div class="label">Receipt Reference</div>
      <div class="val">${escapeHtml(receiptNumber)}</div>
      <div class="meta">Paid on ${escapeHtml(formatDate(payment.payment_date))}</div>
    </div>
  </div>
  <div class="grid">
    <div>
      <div class="label">Received From (Tenant)</div>
      <div class="val">${escapeHtml(tenant.tenant_name)}</div>
      <div class="meta">Flat ${escapeHtml(tenant.flat_number)}</div>
      <div class="meta">${escapeHtml(tenant.tenant_email)} · ${escapeHtml(tenant.tenant_phone)}</div>
    </div>
    <div>
      <div class="label">Received By (Owner)</div>
      <div class="val">${escapeHtml(apartment.owner_name)}</div>
      <div class="meta">${escapeHtml(apartment.owner_email)}</div>
      <div class="meta">${escapeHtml(apartment.owner_phone)}</div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Rent Period</th>
        <th>Payment Method</th>
        <th>Transaction ID</th>
        <th class="right">Amount Paid</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>${escapeHtml(payment.rent_month)}</td>
        <td>${escapeHtml(payment.payment_method || 'GPay / UPI')}</td>
        <td>${escapeHtml(payment.razorpay_payment_id || receiptNumber)}</td>
        <td class="right"><strong>${escapeHtml(formatINR(payment.amount))}</strong></td>
      </tr>
    </tbody>
  </table>
  <div class="footer">
    Generated electronically by RentEase for ${escapeHtml(apartment.name)}. Status: ${escapeHtml(payment.status)}.
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `RentEase_Receipt_${tenant.flat_number}_${payment.rent_month.replace(/\s+/g, '_')}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Rent Payment Receipt</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadReceipt}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close receipt"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div id="printable-receipt" className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <p className="font-display text-lg font-bold text-slate-900">RentEase Receipt</p>
              <p className="mt-0.5 text-sm font-medium text-slate-800">{apartment.name}</p>
              <p className="text-xs text-slate-500">
                {apartment.address}, {apartment.city}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-slate-500">Receipt Reference</p>
              <p className="font-mono text-sm font-semibold text-slate-900">{receiptNumber}</p>
              <p className="mt-1 text-xs text-emerald-700 font-medium">
                Paid on {formatDate(payment.payment_date)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Received From</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{tenant.tenant_name}</p>
              <p className="font-mono text-xs text-slate-700">Flat {tenant.flat_number}</p>
              <p className="mt-0.5 text-xs text-slate-500">{tenant.tenant_email}</p>
              <p className="font-mono text-xs text-slate-500">{tenant.tenant_phone}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Landlord / Property Owner</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{apartment.owner_name}</p>
              <p className="text-xs text-slate-500">{apartment.owner_email}</p>
              <p className="font-mono text-xs text-slate-500">{apartment.owner_phone}</p>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-4 py-2.5">Rent Month</th>
                  <th className="px-4 py-2.5">Payment Method</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-900">{payment.rent_month}</td>
                  <td className="px-4 py-3 text-slate-700">
                    {payment.payment_method || 'GPay / UPI'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                    {formatINR(payment.amount)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span>
              Order ID: <code className="font-mono">{payment.razorpay_order_id || '—'}</code>
            </span>
            <span>
              Transaction ID: <code className="font-mono">{receiptNumber}</code>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
