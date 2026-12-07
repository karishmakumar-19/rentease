import { useState, type FormEvent } from 'react';
import { Building2, X } from 'lucide-react';
import { createApartment } from '../services/renteaseService';
import type { Apartment } from '../types/database';

interface AddApartmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (apartment: Apartment) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
  defaultOwner?: {
    name?: string;
    email?: string;
    phone?: string;
  };
}

export function AddApartmentModal({
  isOpen,
  onClose,
  onCreated,
  onNotify,
  defaultOwner,
}: AddApartmentModalProps) {
  const [name, setName] = useState('');
  const [apartmentCode, setApartmentCode] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [ownerName, setOwnerName] = useState(defaultOwner?.name ?? '');
  const [ownerEmail, setOwnerEmail] = useState(defaultOwner?.email ?? '');
  const [ownerPhone, setOwnerPhone] = useState(defaultOwner?.phone ?? '');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !apartmentCode.trim() || !ownerName.trim() || !ownerEmail.trim()) {
      onNotify('error', 'Missing required fields', 'Please fill out all building and owner fields.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createApartment({
        name,
        apartment_code: apartmentCode,
        address,
        city,
        owner_name: ownerName,
        owner_email: ownerEmail,
        owner_phone: ownerPhone,
      });
      onNotify(
        'success',
        'Apartment onboarded',
        `${created.name} (${created.apartment_code}) is now live in Supabase.`
      );
      setName('');
      setApartmentCode('');
      setAddress('');
      setCity('');
      onCreated(created);
      onClose();
    } catch (err) {
      onNotify(
        'error',
        'Could not create apartment',
        err instanceof Error ? err.message : 'Please verify your Supabase permissions and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-apartment-title"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-lg"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 text-teal-700" />
            <h2 id="add-apartment-title" className="text-base font-semibold text-slate-900">
              Add New Apartment Building
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Apartment Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Banyan Courtyard"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Apartment Code
              </label>
              <input
                type="text"
                required
                placeholder="e.g. BANYAN-103"
                value={apartmentCode}
                onChange={(e) => setApartmentCode(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Street Address
              </label>
              <input
                type="text"
                required
                placeholder="14th Cross, Indiranagar"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">City</label>
              <input
                type="text"
                required
                placeholder="Bengaluru"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <p className="mb-3 text-xs font-medium text-slate-500">Primary Owner Contact</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Owner Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Raghavendra Rao"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Owner Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="owner@domain.in"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Owner Phone
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98450 00000"
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Saving Building...' : 'Create Apartment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
