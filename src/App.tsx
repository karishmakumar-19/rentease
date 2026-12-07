import { useCallback, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { OwnerDashboard } from './components/OwnerDashboard';
import { TenantPortal } from './components/TenantPortal';
import { ToastContainer } from './components/ToastContainer';
import type { Apartment, AppSession, ToastMessage } from './types/database';

export default function App() {
  const [session, setSession] = useState<AppSession | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [razorpayKeyId, setRazorpayKeyId] = useState<string>('');

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: 'success' | 'error' | 'info', title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  function handleSwitchApartment(apartment: Apartment) {
    setSession((prev) => (prev ? { ...prev, apartment } : prev));
  }

  return (
    <>
      {!session ? (
        <AuthScreen onAuthenticated={setSession} onNotify={notify} />
      ) : session.role === 'owner' ? (
        <OwnerDashboard
          session={session}
          razorpayKeyId={razorpayKeyId}
          onUpdateRazorpayKeyId={setRazorpayKeyId}
          onSwitchApartment={handleSwitchApartment}
          onLogout={() => setSession(null)}
          onNotify={notify}
        />
      ) : (
        <TenantPortal
          session={session}
          razorpayKeyId={razorpayKeyId}
          onLogout={() => setSession(null)}
          onNotify={notify}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
