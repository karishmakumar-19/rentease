import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  FilePlus2,
  Home,
  LayoutDashboard,
  LogOut,
  Pencil,
  Plus,
  ReceiptIndianRupee,
  RefreshCw,
  Search,
  Settings,
  Wrench,
  X,
} from 'lucide-react';
import {
  currentRentMonthLabel,
  defaultDueDateISO,
  formatDate,
  formatINR,
  todayISO,
} from '../lib/formatters';
import {
  fetchOwnerWorkspace,
  generateMonthlyInvoices,
  markRentPaymentPaid,
  saveTenantHouse,
  setTenantActiveStatus,
  signOutSession,
  updateMaintenanceRequest,
} from '../services/renteaseService';
import type {
  Apartment,
  AppSession,
  MaintenanceRequest,
  MaintenanceStatus,
  PaymentStatus,
  RentPayment,
  Tenant,
} from '../types/database';
import { AddApartmentModal } from './AddApartmentModal';
import { DashboardCharts } from './DashboardCharts';
import {
  MaintenanceStatusLabel,
  PaymentStatusLabel,
  PriorityLabel,
} from './StatusIndicator';

type OwnerTab = 'overview' | 'tenants' | 'ledger' | 'maintenance' | 'settings';

interface OwnerDashboardProps {
  session: AppSession;
  razorpayKeyId: string;
  onUpdateRazorpayKeyId: (keyId: string) => void;
  onSwitchApartment: (apartment: Apartment) => void;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function OwnerDashboard({
  session,
  razorpayKeyId,
  onUpdateRazorpayKeyId,
  onSwitchApartment,
  onLogout,
  onNotify,
}: OwnerDashboardProps) {
  const [activeTab, setActiveTab] = useState<OwnerTab>('overview');
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [payments, setPayments] = useState<RentPayment[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [tenantSearch, setTenantSearch] = useState('');
  const [ledgerFilter, setLedgerFilter] = useState<'All' | PaymentStatus>('All');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [maintFilter, setMaintFilter] = useState<'All' | MaintenanceStatus>('All');

  // Modals
  const [showAddApartment, setShowAddApartment] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Partial<Tenant> | null>(null);
  const [savingTenant, setSavingTenant] = useState(false);

  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [invoiceMonth, setInvoiceMonth] = useState(currentRentMonthLabel());
  const [invoiceDueDate, setInvoiceDueDate] = useState(defaultDueDateISO());
  const [generatingInvoices, setGeneratingInvoices] = useState(false);

  const [markingPaidPayment, setMarkingPaidPayment] = useState<RentPayment | null>(null);
  const [manualPayMethod, setManualPayMethod] = useState('Bank Transfer / NEFT');
  const [manualPayNotes, setManualPayNotes] = useState('');
  const [savingPaid, setSavingPaid] = useState(false);

  const [editingMaint, setEditingMaint] = useState<MaintenanceRequest | null>(null);
  const [maintStatusDraft, setMaintStatusDraft] = useState<MaintenanceStatus>('Open');
  const [maintNotesDraft, setMaintNotesDraft] = useState('');
  const [savingMaint, setSavingMaint] = useState(false);

  const [razorpayInput, setRazorpayInput] = useState(razorpayKeyId);
  const [queryError, setQueryError] = useState<string | null>(null);

  async function loadWorkspace() {
    setLoading(true);
    setQueryError(null);
    try {
      const data = await fetchOwnerWorkspace(session.apartment.id);
      setTenants(data.tenants);
      setPayments(data.payments);
      setMaintenance(data.maintenance);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Please check your Supabase connection.';
      setQueryError(msg);
      onNotify('error', 'Failed to load apartment data', msg);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadWorkspace();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.apartment.id]);

  // KPIs
  const kpis = useMemo(() => {
    const activeTenants = tenants.filter((t) => t.is_active);
    const collectedRent = payments
      .filter((p) => p.status === 'Paid')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const unpaidPayments = payments.filter((p) => p.status === 'Pending' || p.status === 'Overdue');
    const pendingOverdueRent = unpaidPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const openRequests = maintenance.filter((m) => m.status !== 'Resolved').length;

    return {
      totalFlats: tenants.length,
      activeFlats: activeTenants.length,
      collectedRent,
      pendingOverdueRent,
      unpaidCount: unpaidPayments.length,
      openRequests,
    };
  }, [tenants, payments, maintenance]);

  const filteredTenants = useMemo(() => {
    const q = tenantSearch.trim().toLowerCase();
    if (!q) return tenants;
    return tenants.filter(
      (t) =>
        t.flat_number.toLowerCase().includes(q) ||
        t.tenant_name.toLowerCase().includes(q) ||
        t.tenant_email.toLowerCase().includes(q)
    );
  }, [tenants, tenantSearch]);

  const filteredPayments = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return payments.filter((p) => {
      if (ledgerFilter !== 'All' && p.status !== ledgerFilter) return false;
      if (!q) return true;
      return (
        p.rent_month.toLowerCase().includes(q) ||
        (p.tenant?.flat_number ?? '').toLowerCase().includes(q) ||
        (p.tenant?.tenant_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [payments, ledgerFilter, ledgerSearch]);

  const filteredMaint = useMemo(() => {
    if (maintFilter === 'All') return maintenance;
    return maintenance.filter((m) => m.status === maintFilter);
  }, [maintenance, maintFilter]);

  async function handleSaveTenant(e: FormEvent) {
    e.preventDefault();
    if (!editingTenant) return;
    setSavingTenant(true);
    try {
      const saved = await saveTenantHouse(session.apartment.id, {
        id: editingTenant.id,
        flat_number: editingTenant.flat_number || '',
        tenant_name: editingTenant.tenant_name || '',
        tenant_email: editingTenant.tenant_email || '',
        tenant_phone: editingTenant.tenant_phone || '',
        monthly_rent: Number(editingTenant.monthly_rent || 0),
        lease_start_date: editingTenant.lease_start_date || todayISO(),
        is_active: editingTenant.is_active ?? true,
      });

      setTenants((prev) => {
        const exists = prev.some((t) => t.id === saved.id);
        const next = exists ? prev.map((t) => (t.id === saved.id ? saved : t)) : [...prev, saved];
        return next.sort((a, b) => a.flat_number.localeCompare(b.flat_number));
      });
      onNotify(
        'success',
        editingTenant.id ? 'Unit updated' : 'Unit & tenant added',
        `Flat ${saved.flat_number} (${formatINR(saved.monthly_rent)}/mo)`
      );
      setEditingTenant(null);
    } catch (err) {
      onNotify(
        'error',
        'Could not save unit',
        err instanceof Error ? err.message : 'Please verify your inputs.'
      );
    } finally {
      setSavingTenant(false);
    }
  }

  async function handleToggleTenantActive(tenant: Tenant) {
    try {
      const nextStatus = !tenant.is_active;
      await setTenantActiveStatus(tenant.id, session.apartment.id, nextStatus);
      setTenants((prev) =>
        prev.map((t) => (t.id === tenant.id ? { ...t, is_active: nextStatus } : t))
      );
      onNotify(
        'info',
        nextStatus ? 'Unit activated' : 'Unit deactivated',
        `Flat ${tenant.flat_number} is now ${nextStatus ? 'active' : 'inactive'}.`
      );
    } catch (err) {
      onNotify(
        'error',
        'Status update failed',
        err instanceof Error ? err.message : 'Unable to update tenant status.'
      );
    }
  }

  async function handleGenerateInvoices(e: FormEvent) {
    e.preventDefault();
    setGeneratingInvoices(true);
    try {
      const res = await generateMonthlyInvoices(
        session.apartment.id,
        invoiceMonth,
        invoiceDueDate
      );
      await loadWorkspace();
      setShowInvoiceModal(false);
      if (res.createdCount === 0) {
        onNotify(
          'info',
          'No new invoices created',
          `All active tenants already have an invoice for ${invoiceMonth}.`
        );
      } else {
        onNotify(
          'success',
          `Generated ${res.createdCount} invoice${res.createdCount > 1 ? 's' : ''}`,
          res.skippedCount > 0
            ? `${res.skippedCount} already existed for ${invoiceMonth}.`
            : `Ready for ${invoiceMonth}.`
        );
      }
    } catch (err) {
      onNotify(
        'error',
        'Invoice generation failed',
        err instanceof Error ? err.message : 'Check Supabase permissions.'
      );
    } finally {
      setGeneratingInvoices(false);
    }
  }

  async function handleConfirmManualPaid(e: FormEvent) {
    e.preventDefault();
    if (!markingPaidPayment) return;
    setSavingPaid(true);
    try {
      const updated = await markRentPaymentPaid({
        paymentId: markingPaidPayment.id,
        apartmentId: session.apartment.id,
        paymentMethod: manualPayMethod,
        notes: manualPayNotes.trim() || `Marked paid manually (${manualPayMethod})`,
      });
      setPayments((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      onNotify(
        'success',
        'Payment marked as Paid',
        `Flat ${updated.tenant?.flat_number ?? ''} · ${formatINR(updated.amount)}`
      );
      setMarkingPaidPayment(null);
      setManualPayNotes('');
    } catch (err) {
      onNotify(
        'error',
        'Could not update payment',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setSavingPaid(false);
    }
  }

  async function handleSaveMaintenance(e: FormEvent) {
    e.preventDefault();
    if (!editingMaint) return;
    setSavingMaint(true);
    try {
      const updated = await updateMaintenanceRequest({
        requestId: editingMaint.id,
        apartmentId: session.apartment.id,
        status: maintStatusDraft,
        resolutionNotes: maintNotesDraft,
      });
      setMaintenance((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      onNotify('success', 'Maintenance request updated', `Status set to ${updated.status}.`);
      setEditingMaint(null);
    } catch (err) {
      onNotify(
        'error',
        'Update failed',
        err instanceof Error ? err.message : 'Could not update maintenance status.'
      );
    } finally {
      setSavingMaint(false);
    }
  }

  async function handleSignOut() {
    if (!session.isDemo) {
      await signOutSession().catch(() => undefined);
    }
    onLogout();
  }

  const navItems: { id: OwnerTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'tenants', label: 'Houses & Tenants', icon: Home },
    { id: 'ledger', label: 'Rent Ledger', icon: ReceiptIndianRupee },
    { id: 'maintenance', label: 'Maintenance', icon: Wrench },
    { id: 'settings', label: 'Payment Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white lg:flex">
        <div>
          <div className="border-b border-slate-200 px-6 py-5">
            <span className="font-display text-xl font-bold tracking-tight text-slate-900">
              RentEase
            </span>
            <p className="mt-1 truncate text-xs font-medium text-slate-700">
              {session.apartment.name}
            </p>
            <p className="font-mono text-[11px] text-slate-500">
              {session.apartment.apartment_code} · {session.apartment.city}
            </p>
          </div>

          <nav className="space-y-1 p-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`} />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mx-3 mt-4 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setShowAddApartment(true)}
              className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5 text-teal-700" />
              <span>Add New Apartment</span>
            </button>
          </div>
        </div>

        <div className="border-t border-slate-200 p-4">
          <div className="mb-3">
            <p className="truncate text-sm font-medium text-slate-900">{session.profile.full_name}</p>
            <p className="truncate text-xs text-slate-500">{session.profile.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="border-b border-slate-200 bg-white px-4 py-3.5 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-slate-700">{session.apartment.name}</span>
                <span aria-hidden="true">/</span>
                <span className="font-mono">{session.apartment.apartment_code}</span>
                {session.isDemo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-teal-700 font-medium">Demo Workspace</span>
                  </>
                )}
              </div>
              <h1 className="mt-0.5 text-lg font-semibold text-slate-900 sm:text-xl">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h1>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void loadWorkspace()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              <button
                type="button"
                onClick={() => setShowInvoiceModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>Generate Monthly Invoices</span>
              </button>

              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 lg:hidden"
                aria-label="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Mobile Tab Bar */}
          <div className="mt-3 flex items-center gap-1 overflow-x-auto pb-1 lg:hidden">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowAddApartment(true)}
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
            >
              + Building
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-8">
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

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <>
              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Total Houses / Tenants</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
                    {loading ? '—' : kpis.activeFlats}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {kpis.totalFlats} total flats registered
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Collected Rent</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700">
                    {loading ? '—' : formatINR(kpis.collectedRent)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Verified paid rent invoices</p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Pending & Overdue Rent</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-rose-700">
                    {loading ? '—' : formatINR(kpis.pendingOverdueRent)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {kpis.unpaidCount} unpaid invoice{kpis.unpaidCount === 1 ? '' : 's'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Open Maintenance Requests</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-700">
                    {loading ? '—' : kpis.openRequests}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Open or in-progress tickets</p>
                </div>
              </div>

              {/* Charts */}
              <DashboardCharts payments={payments} maintenance={maintenance} />

              {/* Recent Rent Activity & Maintenance Preview */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <section className="rounded-xl border border-slate-200 bg-white">
                  <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                    <h2 className="text-sm font-semibold text-slate-900">Recent Rent Invoices</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('ledger')}
                      className="text-xs font-medium text-teal-700 hover:text-teal-800"
                    >
                      Open full ledger
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {payments.slice(0, 5).map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-4 px-6 py-3.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            Flat {p.tenant?.flat_number ?? '—'} · {p.tenant?.tenant_name ?? 'Tenant'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {p.rent_month} · Due {formatDate(p.due_date)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                            {formatINR(p.amount)}
                          </p>
                          <PaymentStatusLabel status={p.status} />
                        </div>
                      </div>
                    ))}
                    {!loading && payments.length === 0 && (
                      <p className="px-6 py-8 text-center text-sm text-slate-500">
                        No rent invoices yet. Click “Generate Monthly Invoices” to bill active tenants.
                      </p>
                    )}
                  </div>
                </section>

                <section className="rounded-xl border border-slate-200 bg-white">
                  <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                    <h2 className="text-sm font-semibold text-slate-900">Latest Maintenance Tickets</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('maintenance')}
                      className="text-xs font-medium text-teal-700 hover:text-teal-800"
                    >
                      Manage tickets
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {maintenance.slice(0, 5).map((m) => (
                      <div key={m.id} className="flex items-center justify-between gap-4 px-6 py-3.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">{m.title}</p>
                          <p className="text-xs text-slate-500">
                            Flat {m.tenant?.flat_number ?? '—'} · {m.category} ·{' '}
                            {formatDate(m.request_date)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <MaintenanceStatusLabel status={m.status} />
                          <div className="mt-0.5">
                            <PriorityLabel priority={m.priority} />
                          </div>
                        </div>
                      </div>
                    ))}
                    {!loading && maintenance.length === 0 && (
                      <p className="px-6 py-8 text-center text-sm text-slate-500">
                        No maintenance complaints reported for {session.apartment.name}.
                      </p>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}

          {/* HOUSES & TENANTS TAB */}
          {activeTab === 'tenants' && (
            <section className="rounded-xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
                <div className="relative w-full max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search flat, tenant, or email..."
                    value={tenantSearch}
                    onChange={(e) => setTenantSearch(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setEditingTenant({
                      flat_number: '',
                      tenant_name: '',
                      tenant_email: '',
                      tenant_phone: '',
                      monthly_rent: 15000,
                      lease_start_date: todayISO(),
                      is_active: true,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Flat / Tenant</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="px-6 py-3">Flat No.</th>
                      <th className="px-6 py-3">Tenant</th>
                      <th className="px-6 py-3">Contact</th>
                      <th className="px-6 py-3 text-right">Monthly Rent</th>
                      <th className="px-6 py-3">Lease Start</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTenants.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3.5 font-mono text-sm font-semibold text-slate-900">
                          {t.flat_number}
                        </td>
                        <td className="px-6 py-3.5 font-medium text-slate-900">{t.tenant_name}</td>
                        <td className="px-6 py-3.5 text-xs text-slate-600">
                          <div>{t.tenant_email}</div>
                          <div className="mt-0.5 font-mono text-slate-500">{t.tenant_phone}</div>
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {formatINR(t.monthly_rent)}
                        </td>
                        <td className="px-6 py-3.5 text-xs tabular-nums text-slate-600">
                          {formatDate(t.lease_start_date)}
                        </td>
                        <td className="px-6 py-3.5 text-xs font-medium">
                          {t.is_active ? (
                            <span className="text-emerald-700">Active</span>
                          ) : (
                            <span className="text-slate-400">Inactive</span>
                          )}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingTenant(t)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleTenantActive(t)}
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              {t.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!loading && filteredTenants.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-6 py-10 text-center text-sm text-slate-500">
                          No matching flats or tenants found in {session.apartment.name}.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* RENT LEDGER TAB */}
          {activeTab === 'ledger' && (
            <section className="rounded-xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                    {(['All', 'Pending', 'Overdue', 'Paid'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setLedgerFilter(status)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          ledgerFilter === status
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Filter flat, tenant, month..."
                      value={ledgerSearch}
                      onChange={(e) => setLedgerSearch(e.target.value)}
                      className="rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowInvoiceModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  <span>Generate Monthly Invoices</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="px-6 py-3">Month</th>
                      <th className="px-6 py-3">Flat / Tenant</th>
                      <th className="px-6 py-3 text-right">Amount</th>
                      <th className="px-6 py-3">Due Date</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3">Method & Reference</th>
                      <th className="px-6 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3.5 font-medium text-slate-900">{p.rent_month}</td>
                        <td className="px-6 py-3.5">
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {p.tenant?.flat_number ?? '—'}
                          </span>
                          <span className="mx-1.5 text-slate-300">·</span>
                          <span className="text-slate-700">{p.tenant?.tenant_name ?? 'Tenant'}</span>
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {formatINR(p.amount)}
                        </td>
                        <td className="px-6 py-3.5 text-xs tabular-nums text-slate-600">
                          {formatDate(p.due_date)}
                        </td>
                        <td className="px-6 py-3.5">
                          <PaymentStatusLabel status={p.status} />
                        </td>
                        <td className="px-6 py-3.5 text-xs text-slate-600">
                          {p.status === 'Paid' ? (
                            <div>
                              <span className="font-medium text-slate-800">
                                {p.payment_method || 'Paid'}
                              </span>
                              {p.payment_date && (
                                <span className="text-slate-500"> · {formatDate(p.payment_date)}</span>
                              )}
                              {p.razorpay_payment_id && (
                                <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                                  {p.razorpay_payment_id}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">Awaiting payment</span>
                          )}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          {p.status !== 'Paid' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setMarkingPaidPayment(p);
                                setManualPayMethod('Bank Transfer / NEFT');
                                setManualPayNotes('');
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-teal-700/30 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 transition-colors hover:bg-teal-100 whitespace-nowrap"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Mark Paid</span>
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">Settled</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!loading && filteredPayments.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-6 py-10 text-center text-sm text-slate-500">
                          No rent payments match this filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* MAINTENANCE TAB */}
          {activeTab === 'maintenance' && (
            <section className="rounded-xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                  {(['All', 'Open', 'In Progress', 'Resolved'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setMaintFilter(status)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        maintFilter === status
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-slate-500 tabular-nums">
                  {filteredMaint.length} request{filteredMaint.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {filteredMaint.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col justify-between gap-4 px-6 py-5 sm:flex-row sm:items-start"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-900">
                          Flat {req.tenant?.flat_number ?? '—'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{req.tenant?.tenant_name ?? 'Tenant'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{req.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDate(req.request_date)}</span>
                      </div>

                      <h3 className="text-base font-semibold text-slate-900">{req.title}</h3>
                      <p className="text-sm text-slate-600">{req.description}</p>

                      {req.resolution_notes && (
                        <p className="pt-1 text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">Resolution Note:</span>{' '}
                          {req.resolution_notes}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                      <MaintenanceStatusLabel status={req.status} />
                      <PriorityLabel priority={req.priority} />
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMaint(req);
                          setMaintStatusDraft(req.status);
                          setMaintNotesDraft(req.resolution_notes ?? '');
                        }}
                        className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                      >
                        Update Status
                      </button>
                    </div>
                  </div>
                ))}
                {!loading && filteredMaint.length === 0 && (
                  <p className="px-6 py-10 text-center text-sm text-slate-500">
                    No maintenance requests match this filter.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* PAYMENT SETTINGS TAB */}
          {activeTab === 'settings' && (
            <section className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">
                UPI & Razorpay Test Mode Settings
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Tenants can always pay rent out-of-the-box using the simulated GPay UPI Test
                Checkout. Optionally enter your publishable Razorpay Test Key ID (
                <code className="font-mono text-xs">rzp_test_...</code>) to enable Razorpay Test
                Checkout alongside GPay UPI.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateRazorpayKeyId(razorpayInput.trim());
                  onNotify(
                    'success',
                    razorpayInput.trim() ? 'Razorpay Test Key saved' : 'Razorpay Test Key cleared',
                    razorpayInput.trim()
                      ? 'Tenants will see the Razorpay Test Checkout option.'
                      : 'Using simulated GPay UPI Test Checkout.'
                  );
                }}
                className="mt-5 space-y-4"
              >
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Razorpay Publishable Key ID (Test Mode)
                  </label>
                  <input
                    type="text"
                    placeholder="rzp_test_xxxxxxxxxxxxxx"
                    value={razorpayInput}
                    onChange={(e) => setRazorpayInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800"
                  >
                    Save Payment Settings
                  </button>
                  {razorpayInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setRazorpayInput('');
                        onUpdateRazorpayKeyId('');
                        onNotify('info', 'Cleared Razorpay Key ID');
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </form>
            </section>
          )}
        </main>
      </div>

      {/* Add / Edit Flat & Tenant Modal */}
      {editingTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {editingTenant.id ? `Edit Flat ${editingTenant.flat_number}` : 'Add Flat & Tenant'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingTenant(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTenant} className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Flat Number</label>
                  <input
                    type="text"
                    required
                    placeholder="A-102"
                    value={editingTenant.flat_number ?? ''}
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, flat_number: e.target.value.toUpperCase() })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Monthly Rent (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min={500}
                    step={100}
                    value={editingTenant.monthly_rent ?? 15000}
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, monthly_rent: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Tenant Name</label>
                <input
                  type="text"
                  required
                  placeholder="Priya Nair"
                  value={editingTenant.tenant_name ?? ''}
                  onChange={(e) =>
                    setEditingTenant({ ...editingTenant, tenant_name: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
                  <input
                    type="email"
                    required
                    value={editingTenant.tenant_email ?? ''}
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, tenant_email: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Phone</label>
                  <input
                    type="tel"
                    required
                    value={editingTenant.tenant_phone ?? ''}
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, tenant_phone: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Lease Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={editingTenant.lease_start_date ?? todayISO()}
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, lease_start_date: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={editingTenant.is_active ?? true}
                      onChange={(e) =>
                        setEditingTenant({ ...editingTenant, is_active: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                    />
                    <span>Active lease</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingTenant(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTenant}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {savingTenant ? 'Saving...' : 'Save Unit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Generate Monthly Invoices Modal */}
      {showInvoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Generate Monthly Rent Invoices</h2>
              <button
                type="button"
                onClick={() => setShowInvoiceModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleGenerateInvoices} className="space-y-4 p-6">
              <p className="text-xs text-slate-600">
                Creates Pending rent records for all active tenants in{' '}
                <strong>{session.apartment.name}</strong> who do not already have an invoice for the
                selected month.
              </p>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Rent Month</label>
                <input
                  type="text"
                  required
                  placeholder="December 2026"
                  value={invoiceMonth}
                  onChange={(e) => setInvoiceMonth(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Due Date</label>
                <input
                  type="date"
                  required
                  value={invoiceDueDate}
                  onChange={(e) => setInvoiceDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowInvoiceModal(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={generatingInvoices}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {generatingInvoices ? 'Generating...' : 'Generate Invoices'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Mark Paid Modal */}
      {markingPaidPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Record Manual Rent Payment</h2>
              <button
                type="button"
                onClick={() => setMarkingPaidPayment(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmManualPaid} className="space-y-4 p-6">
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">
                  Flat {markingPaidPayment.tenant?.flat_number} ·{' '}
                  {markingPaidPayment.tenant?.tenant_name}
                </p>
                <p className="mt-1 font-mono tabular-nums">
                  {markingPaidPayment.rent_month} · {formatINR(markingPaidPayment.amount)}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Payment Method
                </label>
                <select
                  value={manualPayMethod}
                  onChange={(e) => setManualPayMethod(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  <option value="Bank Transfer / NEFT">Bank Transfer / NEFT</option>
                  <option value="Cash">Cash</option>
                  <option value="GPay / UPI">GPay / UPI</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Reference / Notes (optional)
                </label>
                <input
                  type="text"
                  placeholder="UTR or receipt reference..."
                  value={manualPayNotes}
                  onChange={(e) => setManualPayNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setMarkingPaidPayment(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPaid}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {savingPaid ? 'Updating...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Maintenance Request Modal */}
      {editingMaint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Update Maintenance Ticket</h2>
              <button
                type="button"
                onClick={() => setEditingMaint(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveMaintenance} className="space-y-4 p-6">
              <div>
                <p className="text-sm font-semibold text-slate-900">{editingMaint.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Flat {editingMaint.tenant?.flat_number} · {editingMaint.category}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Status</label>
                <select
                  value={maintStatusDraft}
                  onChange={(e) => setMaintStatusDraft(e.target.value as MaintenanceStatus)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Resolution Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Describe technician visit or resolution details..."
                  value={maintNotesDraft}
                  onChange={(e) => setMaintNotesDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingMaint(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMaint}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {savingMaint ? 'Saving...' : 'Save Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AddApartmentModal
        isOpen={showAddApartment}
        onClose={() => setShowAddApartment(false)}
        onCreated={(apt) => onSwitchApartment(apt)}
        onNotify={onNotify}
        defaultOwner={{
          name: session.profile.full_name,
          email: session.profile.email,
          phone: session.profile.phone,
        }}
      />
    </div>
  );
}
