import { useState } from 'react';
import { CheckCircle2, CreditCard, ShieldCheck, Smartphone, X } from 'lucide-react';
import { formatDate, formatINR } from '../lib/formatters';
import { submitTenantUpiPayment } from '../services/renteaseService';
import type { Apartment, RentPayment, Tenant } from '../types/database';

interface UpiCheckoutModalProps {
  payment: RentPayment | null;
  apartment: Apartment;
  tenant: Tenant;
  razorpayKeyId: string;
  onClose: () => void;
  onPaymentCompleted: (updatedPayment: RentPayment) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function UpiCheckoutModal({
  payment,
  apartment,
  tenant,
  razorpayKeyId,
  onClose,
  onPaymentCompleted,
  onNotify,
}: UpiCheckoutModalProps) {
  const [upiId, setUpiId] = useState('resident@okicici');
  const [processing, setProcessing] = useState(false);

  if (!payment) return null;

  const activePayment = payment;

  async function finalizePaymentInSupabase(orderId: string, paymentId: string, note: string) {
    setProcessing(true);
    try {
      const updated = await submitTenantUpiPayment({
        paymentId: activePayment.id,
        tenantId: tenant.id,
        apartmentId: apartment.id,
        paymentMethod: 'GPay / UPI',
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        notes: note,
      });
      onNotify(
        'success',
        'Rent payment successful',
        `${formatINR(updated.amount)} paid via GPay / UPI (${paymentId}).`
      );
      onPaymentCompleted(updated);
    } catch (err) {
      onNotify(
        'error',
        'Could not record payment',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setProcessing(false);
    }
  }

  async function handleSimulatedGpayCheckout() {
    const cleanUpi = upiId.trim() || 'resident@okicici';
    const orderId = `order_gpay_${Date.now()}`;
    const txnId = `pay_gpay_${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
    await finalizePaymentInSupabase(orderId, txnId, `Paid via GPay UPI (${cleanUpi})`);
  }

  async function handleRazorpayTestCheckout() {
    if (!razorpayKeyId) {
      onNotify('info', 'No Razorpay Key ID configured', 'Using GPay UPI Test Checkout instead.');
      return;
    }
    setProcessing(true);
    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      setProcessing(false);
      onNotify(
        'error',
        'Razorpay checkout script unavailable',
        'Use the GPay UPI Test Checkout button below.'
      );
      return;
    }

    const orderId = `order_rzp_${Date.now()}`;
    const rzp = new window.Razorpay({
      key: razorpayKeyId,
      amount: Math.round(Number(activePayment.amount) * 100),
      currency: 'INR',
      name: apartment.name,
      description: `Rent for ${activePayment.rent_month} (Flat ${tenant.flat_number})`,
      prefill: {
        name: tenant.tenant_name,
        email: tenant.tenant_email,
        contact: tenant.tenant_phone,
      },
      theme: { color: '#0F766E' },
      handler: (response: { razorpay_payment_id?: string; razorpay_order_id?: string }) => {
        const paymentId =
          response.razorpay_payment_id ||
          `pay_rzp_${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
        void finalizePaymentInSupabase(
          response.razorpay_order_id || orderId,
          paymentId,
          'Paid via Razorpay UPI Test Mode'
        );
      },
      modal: {
        ondismiss: () => setProcessing(false),
      },
    });
    rzp.open();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upi-checkout-title"
        className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-teal-400" />
            <div>
              <h2 id="upi-checkout-title" className="text-sm font-semibold">
                GPay / UPI Rent Checkout
              </h2>
              <p className="text-xs text-slate-300">
                {apartment.name} · Flat {tenant.flat_number}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={processing}
            className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="Close checkout"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {/* Amount & Invoice Summary */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-slate-500">Payable Rent</span>
              <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                {formatINR(activePayment.amount)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-slate-200/80 pt-2 text-xs text-slate-600">
              <span>{activePayment.rent_month}</span>
              <span>Due {formatDate(activePayment.due_date)}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
              <span>Payee: {apartment.owner_name}</span>
              <span className="font-mono">{apartment.apartment_code}</span>
            </div>
          </div>

          {/* UPI ID Input */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Your Google Pay / UPI ID (VPA)
            </label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="yourname@okaxis"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
            />
            <p className="mt-1.5 text-[11px] text-slate-500">
              Instant UPI settlement updates your Supabase ledger and generates a rent receipt.
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleSimulatedGpayCheckout()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {processing
                  ? 'Confirming UPI Payment...'
                  : `Pay ${formatINR(activePayment.amount)} via GPay UPI (Test Checkout)`}
              </span>
            </button>

            {razorpayKeyId && (
              <button
                type="button"
                disabled={processing}
                onClick={() => void handleRazorpayTestCheckout()}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                <CreditCard className="h-4 w-4 text-slate-600" />
                <span>Open Razorpay Test Mode Checkout</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>Direct Supabase ledger confirmation & instant receipt</span>
          </div>
        </div>
      </div>
    </div>
  );
}
