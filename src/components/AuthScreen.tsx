import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Home,
  KeyRound,
  Plus,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { isSupabaseConfigured, SUPABASE_URL } from '../lib/supabase';
import {
  demoLoginOwner,
  demoLoginTenant,
  fetchApartments,
  ownerSignIn,
  ownerSignUp,
  tenantSignIn,
  tenantSignUp,
} from '../services/renteaseService';
import type { Apartment, AppSession, UserRole } from '../types/database';
import { AddApartmentModal } from './AddApartmentModal';

interface AuthScreenProps {
  onAuthenticated: (session: AppSession) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function AuthScreen({ onAuthenticated, onNotify }: AuthScreenProps) {
  const [role, setRole] = useState<UserRole>('owner');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [loadingApartments, setLoadingApartments] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [showAddApartment, setShowAddApartment] = useState(false);

  // Shared credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  // Owner-specific fields
  const [ownerAptCode, setOwnerAptCode] = useState('');
  const [ownerAptMode, setOwnerAptMode] = useState<'existing' | 'create'>('existing');
  const [newAptName, setNewAptName] = useState('');
  const [newAptCode, setNewAptCode] = useState('');
  const [newAptAddress, setNewAptAddress] = useState('');
  const [newAptCity, setNewAptCity] = useState('');

  // Tenant-specific fields
  const [selectedApartmentId, setSelectedApartmentId] = useState('');
  const [flatNumber, setFlatNumber] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [demoLoadingKey, setDemoLoadingKey] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [queryError, setQueryError] = useState<string | null>(null);

  async function loadApartmentsList() {
    if (!isSupabaseConfigured) return;
    setLoadingApartments(true);
    setQueryError(null);
    try {
      const list = await fetchApartments();
      setApartments(list);
      if (list.length > 0 && !selectedApartmentId) {
        setSelectedApartmentId(list[0].id);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Check Supabase connection and RLS policies.';
      setQueryError(msg);
      onNotify('error', 'Could not load apartments', msg);
    } finally {
      setLoadingApartments(false);
    }
  }

  useEffect(() => {
    void loadApartmentsList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    setInfoNotice(null);

    if (!isSupabaseConfigured) {
      onNotify(
        'error',
        'Supabase key required',
        'Set VITE_SUPABASE_ANON_KEY in your environment variables before signing in.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (role === 'owner') {
        if (authMode === 'login') {
          const session = await ownerSignIn({
            email,
            password,
            apartmentCode: ownerAptCode || undefined,
          });
          onNotify('success', `Signed in to ${session.apartment.name}`);
          onAuthenticated(session);
        } else {
          const res = await ownerSignUp({
            fullName,
            email,
            password,
            phone,
            apartmentMode: ownerAptMode,
            existingApartmentCode: ownerAptCode,
            newApartment:
              ownerAptMode === 'create'
                ? {
                    name: newAptName,
                    apartment_code: newAptCode,
                    address: newAptAddress,
                    city: newAptCity,
                  }
                : undefined,
          });
          if (res.needsEmailConfirmation) {
            setInfoNotice(
              'Account created. Please verify your email via the link sent by Supabase, then sign in.'
            );
            setAuthMode('login');
          } else if (res.session) {
            onNotify('success', 'Owner account created', `Connected to ${res.session.apartment.name}`);
            onAuthenticated(res.session);
          }
        }
      } else {
        if (!selectedApartmentId) {
          throw new Error('Please select your Apartment Name from the list.');
        }
        if (authMode === 'login') {
          const session = await tenantSignIn({
            apartmentId: selectedApartmentId,
            flatNumber,
            email,
            password,
          });
          onNotify('success', `Welcome back, ${session.profile.full_name}`);
          onAuthenticated(session);
        } else {
          const res = await tenantSignUp({
            fullName,
            phone,
            email,
            password,
            apartmentId: selectedApartmentId,
            flatNumber,
          });
          if (res.needsEmailConfirmation) {
            setInfoNotice(
              'Tenant account created. Confirm your email via the Supabase link, then sign in.'
            );
            setAuthMode('login');
          } else if (res.session) {
            onNotify('success', 'Tenant profile linked', `Flat ${res.session.tenant?.flat_number}`);
            onAuthenticated(res.session);
          }
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Please check your credentials and try again.';
      setQueryError(msg);
      onNotify(
        'error',
        authMode === 'login' ? 'Sign in failed' : 'Registration failed',
        msg
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoOwner(code: string, label: string) {
    setDemoLoadingKey(code);
    setQueryError(null);
    try {
      const session = await demoLoginOwner(code);
      onNotify('success', `Owner demo opened`, `${label} (${session.apartment.apartment_code})`);
      onAuthenticated(session);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Verify your Supabase apartments table.';
      setQueryError(msg);
      onNotify('error', `Unable to open ${label}`, msg);
    } finally {
      setDemoLoadingKey(null);
    }
  }

  async function handleDemoTenant(code: string, flat: string, nameHint: string) {
    const key = `${code}-${flat}`;
    setDemoLoadingKey(key);
    setQueryError(null);
    try {
      const session = await demoLoginTenant(code, flat, nameHint);
      onNotify(
        'success',
        `Tenant portal opened`,
        `${session.tenant?.tenant_name} · Flat ${session.tenant?.flat_number}`
      );
      onAuthenticated(session);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Verify your Supabase tenants table.';
      setQueryError(msg);
      onNotify('error', `Unable to load ${nameHint}`, msg);
    } finally {
      setDemoLoadingKey(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            RentEase
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#quick-demo" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Quick Demo
            </a>
            <a href="#auth-panel" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Owner Portal
            </a>
            <a href="#auth-panel" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Tenant Portal
            </a>
          </nav>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowAddApartment(true)}
              disabled={!isSupabaseConfigured}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add New Apartment</span>
            </button>
          </div>
        </div>
      </header>

      {!isSupabaseConfigured && (
        <div className="border-b border-amber-200 bg-amber-50 px-6 py-3">
          <div className="mx-auto flex max-w-7xl items-start gap-3 text-sm text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <span className="font-semibold">Supabase Anon Key required:</span> Configure{' '}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                VITE_SUPABASE_ANON_KEY
              </code>{' '}
              in your environment secrets to connect live to{' '}
              <code className="font-mono text-xs">{SUPABASE_URL}</code>.
            </div>
          </div>
        </div>
      )}

      {queryError && (
        <div role="alert" className="border-b border-rose-200 bg-rose-50 px-6 py-3">
          <div className="mx-auto flex max-w-7xl items-start justify-between gap-4 text-sm text-rose-900">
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
        </div>
      )}

      <main className="mx-auto max-w-7xl px-6 py-10">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
          {/* Left Hero + Quick Demo Panel */}
          <div className="flex flex-col justify-between gap-8 lg:col-span-6">
            <div className="space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-medium tracking-wide text-teal-700">
                  Multi-Apartment Property & Rent Operations
                </p>
                <h1 className="text-balance text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                  Manage rent ledgers, UPI collections, and maintenance in one workspace.
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-slate-600">
                  Isolated portals for apartment owners and flat residents—connected directly to your
                  live Supabase database with Indian Rupee (₹) accounting, instant UPI checkout, and
                  printable rent receipts.
                </p>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                {!imageError ? (
                  <img
                    src="/src/assets/images/rentease_apartment_exterior_1796642992069.jpg"
                    alt="Contemporary residential apartment building managed with RentEase"
                    referrerPolicy="no-referrer"
                    onError={() => setImageError(true)}
                    className="h-64 w-full object-cover sm:h-72"
                  />
                ) : (
                  <div className="flex h-64 w-full flex-col items-center justify-center bg-slate-100 px-6 text-center sm:h-72">
                    <Building2 className="h-10 w-10 text-teal-700" />
                    <p className="mt-3 text-sm font-medium text-slate-700">
                      Multi-Apartment Residence Management
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Demo Access Bar */}
            <section
              id="quick-demo"
              aria-label="Quick Demo Access"
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Quick Demo Access</h2>
                  <p className="text-xs text-slate-500">
                    Query pre-loaded sample apartments and tenants directly from Supabase
                  </p>
                </div>
                <KeyRound className="h-4 w-4 shrink-0 text-teal-700" />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={!isSupabaseConfigured || demoLoadingKey !== null}
                  onClick={() => handleDemoOwner('GREEN-101', 'Green Nest Apartments')}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-teal-700/40 hover:bg-teal-50/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      Owner · Green Nest Apartments
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">GREEN-101</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>

                <button
                  type="button"
                  disabled={!isSupabaseConfigured || demoLoadingKey !== null}
                  onClick={() => handleDemoOwner('CAUVERY-102', 'Cauvery Residency')}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-teal-700/40 hover:bg-teal-50/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      Owner · Cauvery Residency
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">CAUVERY-102</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>

                <button
                  type="button"
                  disabled={!isSupabaseConfigured || demoLoadingKey !== null}
                  onClick={() => handleDemoTenant('GREEN-101', 'A-101', 'Lavanya')}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-teal-700/40 hover:bg-teal-50/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      Tenant · Lavanya
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Green Nest · Flat A-101
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>

                <button
                  type="button"
                  disabled={!isSupabaseConfigured || demoLoadingKey !== null}
                  onClick={() => handleDemoTenant('CAUVERY-102', 'B-201', 'Keerthana')}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-teal-700/40 hover:bg-teal-50/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      Tenant · Keerthana
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Cauvery Residency · Flat B-201
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              </div>
            </section>
          </div>

          {/* Right Auth Form Card */}
          <div id="auth-panel" className="lg:col-span-6">
            <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
              <div>
                {/* Role Switcher */}
                <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRole('owner');
                      setInfoNotice(null);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                      role === 'owner'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Building2 className="h-4 w-4" />
                    <span className="whitespace-nowrap">Apartment Owner</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRole('tenant');
                      setInfoNotice(null);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                      role === 'tenant'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Home className="h-4 w-4" />
                    <span className="whitespace-nowrap">Tenant</span>
                  </button>
                </div>

                {/* Sign In vs Sign Up header */}
                <div className="mb-6 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-semibold text-slate-900">
                      {authMode === 'login'
                        ? role === 'owner'
                          ? 'Owner Sign In'
                          : 'Tenant Portal Sign In'
                        : role === 'owner'
                          ? 'Register Apartment Owner'
                          : 'Create Tenant Account'}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      {role === 'owner'
                        ? 'Manage your building units, rent ledger, and maintenance requests.'
                        : 'Select your apartment building and flat number to access rent & receipts.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setAuthMode('login')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        authMode === 'login'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode('signup')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        authMode === 'signup'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Sign Up
                    </button>
                  </div>
                </div>

                {infoNotice && (
                  <div className="mb-5 rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs text-teal-900">
                    {infoNotice}
                  </div>
                )}

                <form onSubmit={handleFormSubmit} className="space-y-4">
                  {authMode === 'signup' && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Full Name
                        </label>
                        <input
                          type="text"
                          required
                          placeholder={role === 'owner' ? 'Anand Krishnan' : 'Lavanya S'}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          required
                          placeholder="+91 98765 43210"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                        />
                      </div>
                    </div>
                  )}

                  {role === 'tenant' && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <div className="mb-1 flex items-center justify-between">
                          <label className="text-xs font-medium text-slate-700">
                            Apartment Name
                          </label>
                          <button
                            type="button"
                            onClick={() => void loadApartmentsList()}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:text-teal-800"
                          >
                            <RefreshCw
                              className={`h-3 w-3 ${loadingApartments ? 'animate-spin' : ''}`}
                            />
                            <span>Refresh</span>
                          </button>
                        </div>
                        <select
                          required
                          value={selectedApartmentId}
                          onChange={(e) => setSelectedApartmentId(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                        >
                          {apartments.length === 0 ? (
                            <option value="">
                              {loadingApartments ? 'Loading apartments...' : 'No apartments found'}
                            </option>
                          ) : (
                            apartments.map((apt) => (
                              <option key={apt.id} value={apt.id}>
                                {apt.name} ({apt.apartment_code})
                              </option>
                            ))
                          )}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Flat Number
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="A-101"
                          value={flatNumber}
                          onChange={(e) => setFlatNumber(e.target.value.toUpperCase())}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                        />
                      </div>
                    </div>
                  )}

                  {role === 'owner' && authMode === 'login' && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Apartment Code <span className="text-slate-400">(optional if linked)</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. GREEN-101 or CAUVERY-102"
                        value={ownerAptCode}
                        onChange={(e) => setOwnerAptCode(e.target.value.toUpperCase())}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                      />
                    </div>
                  )}

                  {role === 'owner' && authMode === 'signup' && (
                    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-800">
                          Apartment Association
                        </span>
                        <div className="flex items-center gap-1 rounded-md bg-slate-200/70 p-0.5">
                          <button
                            type="button"
                            onClick={() => setOwnerAptMode('existing')}
                            className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                              ownerAptMode === 'existing'
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600'
                            }`}
                          >
                            Existing Code
                          </button>
                          <button
                            type="button"
                            onClick={() => setOwnerAptMode('create')}
                            className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                              ownerAptMode === 'create'
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600'
                            }`}
                          >
                            New Apartment
                          </button>
                        </div>
                      </div>

                      {ownerAptMode === 'existing' ? (
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Existing Apartment Code
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="GREEN-101"
                            value={ownerAptCode}
                            onChange={(e) => setOwnerAptCode(e.target.value.toUpperCase())}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                          />
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                              Building Name
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="Lotus Enclave"
                              value={newAptName}
                              onChange={(e) => setNewAptName(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                              Apartment Code
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="LOTUS-104"
                              value={newAptCode}
                              onChange={(e) => setNewAptCode(e.target.value.toUpperCase())}
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                              Address
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="42 Anna Salai"
                              value={newAptAddress}
                              onChange={(e) => setNewAptAddress(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                              City
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="Chennai"
                              value={newAptCity}
                              onChange={(e) => setNewAptCity(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      placeholder={role === 'owner' ? 'owner@apartment.in' : 'tenant@email.com'}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !isSupabaseConfigured}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <UserCheck className="h-4 w-4" />
                    <span>
                      {submitting
                        ? 'Authenticating...'
                        : authMode === 'login'
                          ? `Sign In as ${role === 'owner' ? 'Apartment Owner' : 'Tenant'}`
                          : `Create ${role === 'owner' ? 'Owner' : 'Tenant'} Account`}
                    </span>
                  </button>
                </form>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <span>Direct Supabase PostgreSQL persistence</span>
                <button
                  type="button"
                  onClick={() => setShowAddApartment(true)}
                  disabled={!isSupabaseConfigured}
                  className="font-medium text-teal-700 hover:text-teal-800 disabled:opacity-50"
                >
                  Onboard a new apartment building
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      <AddApartmentModal
        isOpen={showAddApartment}
        onClose={() => setShowAddApartment(false)}
        onCreated={(apt) => {
          setApartments((prev) => [...prev, apt].sort((a, b) => a.name.localeCompare(b.name)));
          setSelectedApartmentId(apt.id);
          setOwnerAptCode(apt.apartment_code);
        }}
        onNotify={onNotify}
      />
    </div>
  );
}
