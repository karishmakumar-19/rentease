import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  FileText,
  Home,
  LogOut,
  Plus,
  ReceiptIndianRupee,
  RefreshCw,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { formatDate, formatINR } from '../lib/formatters';
import {
  createMaintenanceRequest,
  fetchTenantWorkspace,
  signOutSession,
} from '../services/renteaseService';
import type {
  AppSession,
  MaintenancePriority,
  MaintenanceRequest,
  RentPayment,
  Tenant,
} from '../types/database';
import { RentReceiptModal } from './RentReceiptModal';
import {
  MaintenanceStatusLabel,
  PaymentStatusLabel,
  PriorityLabel,
} from './StatusIndicator';
import { UpiCheckoutModal } from './UpiCheckoutModal';

type TenantTab = 'rent' | 'complaints';

interface TenantPortalProps {
  session: AppSession;
  razorpayKeyId: string;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function TenantPortal({
  session,
  razorpayKeyId,
  onLogout,
  onNotify,
}: TenantPortalProps) {
  const [activeTab, setActiveTab] = useState<TenantTab>('rent');
  const [tenant, setTenant] = useState<Tenant | null>(session.tenant ?? null);
  const [payments, setPayments] = useState<RentPayment[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const [checkoutPayment, setCheckoutPayment] = useState<RentPayment | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<RentPayment | null>(null);

  // Complaint Form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Plumbing');
  const [priority, setPriority] = useState<MaintenancePriority>('Medium');
  const [description, setDescription] = useState('');
  const [submittingComplaint, setSubmittingComplaint] = useState(false);

  const [queryError, setQueryError] = useState<string | null>(null);

  const tenantId = session.tenant?.id;

  async function loadTenantData() {
    if (!tenantId) return;
    setLoading(true);
    setQueryError(null);
    try {
      const data = await fetchTenantWorkspace(tenantId, session.apartment.id);
      setTenant(data.tenant);
      setPayments(data.payments);
      setMaintenance(data.maintenance);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Check your Supabase connection.';
      setQueryError(msg);
      onNotify('error', 'Could not load tenant records', msg);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTenantData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, session.apartment.id]);

  const summary = useMemo(() => {
    const unpaid = payments.filter((p) => p.status === 'Pending' || p.status === 'Overdue');
    const dueTotal = unpaid.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const paidTotal = payments
      .filter((p) => p.status === 'Paid')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const openTickets = maintenance.filter((m) => m.status !== 'Resolved').length;
    return {
      dueTotal,
      unpaidCount: unpaid.length,
      paidTotal,
      openTickets,
      nextPayable: unpaid[0] ?? null,
    };
  }, [payments, maintenance]);

  async function handleSubmitComplaint(e: FormEvent) {
    e.preventDefault();
    if (!tenant) return;
    if (!title.trim() || !description.trim()) {
      onNotify('error', 'Missing complaint details', 'Enter a title and description.');
      return;
    }

    setSubmittingComplaint(true);
    try {
      const created = await createMaintenanceRequest({
        apartmentId: session.apartment.id,
        tenantId: tenant.id,
        title,
        category,
        priority,
        description,
      });
      setMaintenance((prev) => [created, ...prev]);
      setTitle('');
      setDescription('');
      onNotify(
        'success',
        'Maintenance request submitted',
        `${created.title} has been sent to ${session.apartment.owner_name}.`
      );
    } catch (err) {
      onNotify(
        'error',
        'Could not submit complaint',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setSubmittingComplaint(false);
    }
  }

  async function handleSignOut() {
    if (!session.isDemo) {
      await signOutSession().catch(() => undefined);
    }
    onLogout();
  }

  if (!tenant) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center">
          <p className="text-sm font-medium text-slate-900">Tenant profile unavailable</p>
          <button
            type="button"
            onClick={onLogout}
            className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white"
          >
            Back to Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navigation */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-4 min-w-0">
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              RentEase
            </span>
            <span className="hidden text-slate-300 sm:inline">/</span>
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-sm font-medium text-slate-800">{session.apartment.name}</p>
              <p className="font-mono text-[11px] text-slate-500">
                Flat {tenant.flat_number} · {tenant.tenant_name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadTenantData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {queryError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <p className="font-mono text-xs leading-relaxed">{queryError}</p>
            </div>
            <button
              type="button"
              onClick={() => setQueryError(null)}
              className="text-xs font-medium text-rose-700 hover:text-rose-900 shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Flat & Lease Overview Header */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 font-medium text-teal-800">
                  <Home className="h-3.5 w-3.5" />
                  <span>Flat {tenant.flat_number}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{session.apartment.name}</span>
                <span aria-hidden="true">·</span>
                <span>{session.apartment.city}</span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900">
                Welcome, {tenant.tenant_name}
              </h1>
              <p className="text-xs text-slate-500">
                Lease started {formatDate(tenant.lease_start_date)} · Owner:{' '}
                {session.apartment.owner_name} ({session.apartment.owner_phone})
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:flex sm:items-center sm:gap-8">
              <div>
                <p className="text-xs text-slate-500">Monthly Rent</p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-900">
                  {formatINR(tenant.monthly_rent)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Outstanding Dues</p>
                <p
                  className={`mt-0.5 font-mono text-xl font-bold tabular-nums ${
                    summary.dueTotal > 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {formatINR(summary.dueTotal)}
                </p>
              </div>
              {summary.nextPayable && (
                <div className="col-span-2 sm:col-span-1">
                  <button
                    type="button"
                    onClick={() => setCheckoutPayment(summary.nextPayable)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
                  >
                    <Smartphone className="h-4 w-4" />
                    <span>Pay via GPay / UPI</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('rent')}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'rent'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ReceiptIndianRupee className="h-4 w-4" />
            <span>Rent & Receipts</span>
            {summary.unpaidCount > 0 && (
              <span className="font-mono text-xs text-rose-700 tabular-nums">
                ({summary.unpaidCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('complaints')}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'complaints'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wrench className="h-4 w-4" />
            <span>Complaints & Maintenance</span>
            {summary.openTickets > 0 && (
              <span className="font-mono text-xs text-amber-700 tabular-nums">
                ({summary.openTickets})
              </span>
            )}
          </button>
        </div>

        {/* RENT & PAYMENT HISTORY TAB */}
        {activeTab === 'rent' && (
          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Rent Payment History</h2>
                <p className="text-xs text-slate-500">
                  Total paid to date:{' '}
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatINR(summary.paidTotal)}
                  </span>
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="px-6 py-3">Rent Month</th>
                    <th className="px-6 py-3 text-right">Amount</th>
                    <th className="px-6 py-3">Due Date</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Payment Details</th>
                    <th className="px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4 font-medium text-slate-900">{p.rent_month}</td>
                      <td className="px-6 py-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatINR(p.amount)}
                      </td>
                      <td className="px-6 py-4 text-xs tabular-nums text-slate-600">
                        {formatDate(p.due_date)}
                      </td>
                      <td className="px-6 py-4">
                        <PaymentStatusLabel status={p.status} />
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600">
                        {p.status === 'Paid' ? (
                          <div>
                            <span className="font-medium text-slate-800">
                              {p.payment_method || 'Paid'}
                            </span>
                            {p.payment_date && <span> · {formatDate(p.payment_date)}</span>}
                            {p.razorpay_payment_id && (
                              <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                                {p.razorpay_payment_id}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Payment pending</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {p.status === 'Pending' || p.status === 'Overdue' ? (
                          <button
                            type="button"
                            onClick={() => setCheckoutPayment(p)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
                          >
                            <Smartphone className="h-3.5 w-3.5" />
                            <span>Pay via GPay / UPI</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setReceiptPayment(p)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>View Receipt</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!loading && payments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                        No rent invoices have been generated for Flat {tenant.flat_number} yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* COMPLAINTS TAB */}
        {activeTab === 'complaints' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Submit New Complaint */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
              <div className="mb-4 flex items-center gap-2">
                <Plus className="h-4 w-4 text-teal-700" />
                <h2 className="text-base font-semibold text-slate-900">
                  Submit Maintenance Request
                </h2>
              </div>

              <form onSubmit={handleSubmitComplaint} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Issue Title
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Kitchen sink pipe leakage"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    >
                      <option value="Plumbing">Plumbing</option>
                      <option value="Electrical">Electrical</option>
                      <option value="Appliance">Appliance</option>
                      <option value="Carpentry">Carpentry</option>
                      <option value="Painting">Painting</option>
                      <option value="Security / Access">Security / Access</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Priority
                    </label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as MaintenancePriority)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Description
                  </label>
                  <textarea
                    rows={4}
                    required
                    placeholder="Describe the issue and convenient hours for technician visit..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingComplaint}
                  className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
                >
                  {submittingComplaint ? 'Submitting Request...' : 'Submit Complaint'}
                </button>
              </form>
            </section>

            {/* Maintenance History */}
            <section className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
              <div className="border-b border-slate-200 px-6 py-4">
                <h2 className="text-base font-semibold text-slate-900">Your Maintenance Tickets</h2>
                <p className="text-xs text-slate-500">
                  Live updates from {session.apartment.owner_name}
                </p>
              </div>

              <div className="divide-y divide-slate-100">
                {maintenance.map((m) => (
                  <div key={m.id} className="space-y-2 px-6 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>{m.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDate(m.request_date)}</span>
                        <span aria-hidden="true">·</span>
                        <PriorityLabel priority={m.priority} />
                      </div>
                      <MaintenanceStatusLabel status={m.status} />
                    </div>

                    <h3 className="text-sm font-semibold text-slate-900">{m.title}</h3>
                    <p className="text-sm text-slate-600">{m.description}</p>

                    {m.resolution_notes && (
                      <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                        <span className="font-semibold text-slate-900">Owner Update: </span>
                        {m.resolution_notes}
                      </div>
                    )}
                  </div>
                ))}
                {!loading && maintenance.length === 0 && (
                  <p className="px-6 py-10 text-center text-sm text-slate-500">
                    No maintenance requests submitted yet.
                  </p>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      <UpiCheckoutModal
        payment={checkoutPayment}
        apartment={session.apartment}
        tenant={tenant}
        razorpayKeyId={razorpayKeyId}
        onClose={() => setCheckoutPayment(null)}
        onPaymentCompleted={(updated) => {
          setPayments((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
          setCheckoutPayment(null);
          setReceiptPayment(updated);
        }}
        onNotify={onNotify}
      />

      <RentReceiptModal
        payment={receiptPayment}
        apartment={session.apartment}
        tenant={tenant}
        onClose={() => setReceiptPayment(null)}
      />
    </div>
  );
}
