import { defaultDueDateISO, todayISO } from '../lib/formatters';
import { formatSupabaseError, getSupabaseClient } from '../lib/supabase';
import type {
  Apartment,
  AppSession,
  MaintenancePriority,
  MaintenanceRequest,
  MaintenanceStatus,
  Profile,
  RentPayment,
  Tenant,
} from '../types/database';
import {
  localCreateApartment,
  localCreateMaintenanceRequest,
  localDemoLoginOwner,
  localDemoLoginTenant,
  localFetchApartments,
  localFetchOwnerWorkspace,
  localFetchTenantWorkspace,
  localGenerateMonthlyInvoices,
  localMarkRentPaymentPaid,
  localOwnerSignIn,
  localOwnerSignUp,
  localSaveTenantHouse,
  localSetTenantActiveStatus,
  localSubmitTenantUpiPayment,
  localTenantSignIn,
  localTenantSignUp,
  localUpdateMaintenanceRequest,
} from './localFallbackDb';

function isNetworkFetchError(err: unknown): boolean {
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message?: unknown }).message ?? '')
        : String(err ?? '');
  const lower = message.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('fetch failed')
  );
}

async function withLocalFallback<T>(
  remoteCall: () => Promise<T>,
  fallbackCall: () => T | Promise<T>
): Promise<T> {
  try {
    return await remoteCall();
  } catch (err) {
    if (isNetworkFetchError(err)) {
      return await fallbackCall();
    }
    throw err;
  }
}

export async function fetchApartments(): Promise<Apartment[]> {
  return withLocalFallback(
    async () => {
      const client = getSupabaseClient();
      const { data, error, status, statusText } = await client
        .from('apartments')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw formatSupabaseError(error, status, statusText);
      return (data ?? []) as Apartment[];
    },
    () => localFetchApartments()
  );
}

export async function createApartment(input: {
  name: string;
  apartment_code: string;
  address: string;
  city: string;
  owner_name: string;
  owner_email: string;
  owner_phone: string;
}): Promise<Apartment> {
  return withLocalFallback(
    async () => {
      const client = getSupabaseClient();
      const payload = {
        name: input.name.trim(),
        apartment_code: input.apartment_code.trim().toUpperCase(),
        address: input.address.trim(),
        city: input.city.trim(),
        owner_name: input.owner_name.trim(),
        owner_email: input.owner_email.trim().toLowerCase(),
        owner_phone: input.owner_phone.trim(),
      };

      const { data, error, status, statusText } = await client
        .from('apartments')
        .insert(payload)
        .select('*')
        .single();

      if (error) throw formatSupabaseError(error, status, statusText);
      return data as Apartment;
    },
    () => localCreateApartment(input)
  );
}

export async function demoLoginOwner(apartmentCode: string): Promise<AppSession> {
  return withLocalFallback<AppSession>(
    async () => {
      const client = getSupabaseClient();
      const {
        data: apartment,
        error: aptError,
        status: aptStatus,
        statusText: aptStatusText,
      } = await client
        .from('apartments')
        .select('*')
        .ilike('apartment_code', apartmentCode.trim())
        .maybeSingle();

      if (aptError) throw formatSupabaseError(aptError, aptStatus, aptStatusText);
      if (!apartment) {
        throw new Error(`Apartment with code "${apartmentCode}" was not found in Supabase.`);
      }

      const apt = apartment as Apartment;
      const {
        data: profileData,
        error: profileError,
        status: profileStatus,
        statusText: profileStatusText,
      } = await client
        .from('profiles')
        .select('*')
        .eq('apartment_id', apt.id)
        .eq('role', 'owner')
        .limit(1)
        .maybeSingle();

      if (profileError) throw formatSupabaseError(profileError, profileStatus, profileStatusText);

      const profile: Profile = (profileData as Profile | null) ?? {
        id: `demo-owner-${apt.id}`,
        full_name: apt.owner_name,
        email: apt.owner_email,
        phone: apt.owner_phone,
        role: 'owner',
        apartment_id: apt.id,
        flat_number: null,
      };

      return {
        role: 'owner',
        isDemo: true,
        apartment: apt,
        profile,
      };
    },
    () => localDemoLoginOwner(apartmentCode)
  );
}

export async function demoLoginTenant(
  apartmentCode: string,
  flatNumber: string,
  tenantNameHint?: string
): Promise<AppSession> {
  return withLocalFallback<AppSession>(
    async () => {
      const client = getSupabaseClient();
      const {
        data: apartment,
        error: aptError,
        status: aptStatus,
        statusText: aptStatusText,
      } = await client
        .from('apartments')
        .select('*')
        .ilike('apartment_code', apartmentCode.trim())
        .maybeSingle();

      if (aptError) throw formatSupabaseError(aptError, aptStatus, aptStatusText);
      if (!apartment) {
        throw new Error(`Apartment "${apartmentCode}" was not found in Supabase.`);
      }

      const apt = apartment as Apartment;

      let {
        data: tenantData,
        error: tenantError,
        status: tenantStatus,
        statusText: tenantStatusText,
      } = await client
        .from('tenants')
        .select('*')
        .eq('apartment_id', apt.id)
        .ilike('flat_number', flatNumber.trim())
        .limit(1)
        .maybeSingle();

      if (tenantError) throw formatSupabaseError(tenantError, tenantStatus, tenantStatusText);

      if (!tenantData && tenantNameHint) {
        const fallbackRes = await client
          .from('tenants')
          .select('*')
          .eq('apartment_id', apt.id)
          .ilike('tenant_name', `%${tenantNameHint}%`)
          .limit(1)
          .maybeSingle();
        if (fallbackRes.error) {
          throw formatSupabaseError(fallbackRes.error, fallbackRes.status, fallbackRes.statusText);
        }
        tenantData = fallbackRes.data;
      }

      if (!tenantData) {
        throw new Error(`Tenant record for Flat ${flatNumber} in ${apt.name} was not found.`);
      }

      const tenant = tenantData as Tenant;

      let profileData: Profile | null = null;
      if (tenant.profile_id) {
        const {
          data,
          error: profileErr,
          status: profileStatus,
          statusText: profileStatusText,
        } = await client.from('profiles').select('*').eq('id', tenant.profile_id).maybeSingle();
        if (profileErr) throw formatSupabaseError(profileErr, profileStatus, profileStatusText);
        profileData = data as Profile | null;
      }

      const profile: Profile = profileData ?? {
        id: tenant.profile_id ?? `demo-tenant-${tenant.id}`,
        full_name: tenant.tenant_name,
        email: tenant.tenant_email,
        phone: tenant.tenant_phone,
        role: 'tenant',
        apartment_id: apt.id,
        flat_number: tenant.flat_number,
      };

      return {
        role: 'tenant',
        isDemo: true,
        apartment: apt,
        profile,
        tenant,
      };
    },
    () => localDemoLoginTenant(apartmentCode, flatNumber, tenantNameHint)
  );
}

export async function ownerSignIn(params: {
  email: string;
  password: string;
  apartmentCode?: string;
}): Promise<AppSession> {
  return withLocalFallback<AppSession>(
    async () => {
      const client = getSupabaseClient();
      const cleanEmail = params.email.trim().toLowerCase();

      const { data: authData, error: authError } = await client.auth.signInWithPassword({
        email: cleanEmail,
        password: params.password,
      });

      if (authError) throw formatSupabaseError(authError);
      if (!authData.user) throw new Error('Unable to authenticate owner account.');

      const {
        data: profileData,
        error: profileError,
        status: profileStatus,
        statusText: profileStatusText,
      } = await client.from('profiles').select('*').eq('id', authData.user.id).maybeSingle();

      if (profileError) throw formatSupabaseError(profileError, profileStatus, profileStatusText);

      const profile = profileData as Profile | null;
      if (profile && profile.role !== 'owner') {
        throw new Error('This account is registered as a Tenant. Please switch to the Tenant tab.');
      }

      let apartment: Apartment | null = null;
      if (params.apartmentCode?.trim()) {
        const { data, error, status, statusText } = await client
          .from('apartments')
          .select('*')
          .ilike('apartment_code', params.apartmentCode.trim())
          .maybeSingle();
        if (error) throw formatSupabaseError(error, status, statusText);
        apartment = data as Apartment | null;
      } else if (profile?.apartment_id) {
        const { data, error, status, statusText } = await client
          .from('apartments')
          .select('*')
          .eq('id', profile.apartment_id)
          .maybeSingle();
        if (error) throw formatSupabaseError(error, status, statusText);
        apartment = data as Apartment | null;
      } else {
        const { data, error, status, statusText } = await client
          .from('apartments')
          .select('*')
          .ilike('owner_email', cleanEmail)
          .limit(1)
          .maybeSingle();
        if (error) throw formatSupabaseError(error, status, statusText);
        apartment = data as Apartment | null;
      }

      if (!apartment) {
        throw new Error('No matching apartment found for this owner. Check your Apartment Code.');
      }

      const resolvedProfile: Profile = profile ?? {
        id: authData.user.id,
        full_name:
          (authData.user.user_metadata?.full_name as string | undefined) || apartment.owner_name,
        email: cleanEmail,
        phone: apartment.owner_phone,
        role: 'owner',
        apartment_id: apartment.id,
        flat_number: null,
      };

      return {
        role: 'owner',
        isDemo: false,
        apartment,
        profile: resolvedProfile,
      };
    },
    () => localOwnerSignIn(params)
  );
}

export async function ownerSignUp(params: {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  apartmentMode: 'existing' | 'create';
  existingApartmentCode?: string;
  newApartment?: {
    name: string;
    apartment_code: string;
    address: string;
    city: string;
  };
}): Promise<{ session: AppSession | null; needsEmailConfirmation: boolean }> {
  return withLocalFallback<{ session: AppSession | null; needsEmailConfirmation: boolean }>(
    async () => {
      const client = getSupabaseClient();
      const cleanEmail = params.email.trim().toLowerCase();

      let apartment: Apartment | null = null;
      if (params.apartmentMode === 'existing') {
        const code = params.existingApartmentCode?.trim() || '';
        const { data, error, status, statusText } = await client
          .from('apartments')
          .select('*')
          .ilike('apartment_code', code)
          .maybeSingle();
        if (error) throw formatSupabaseError(error, status, statusText);
        if (!data) {
          throw new Error(`No apartment found with code "${code}".`);
        }
        apartment = data as Apartment;
      } else if (params.newApartment) {
        apartment = await createApartment({
          name: params.newApartment.name,
          apartment_code: params.newApartment.apartment_code,
          address: params.newApartment.address,
          city: params.newApartment.city,
          owner_name: params.fullName,
          owner_email: cleanEmail,
          owner_phone: params.phone,
        });
      }

      if (!apartment) {
        throw new Error('Please select or create an apartment.');
      }

      const { data: authData, error: authError } = await client.auth.signUp({
        email: cleanEmail,
        password: params.password,
        options: {
          data: {
            full_name: params.fullName.trim(),
            role: 'owner',
            apartment_id: apartment.id,
          },
        },
      });

      if (authError) throw formatSupabaseError(authError);
      if (!authData.user) throw new Error('Could not create owner account.');

      const newProfile: Profile = {
        id: authData.user.id,
        full_name: params.fullName.trim(),
        email: cleanEmail,
        phone: params.phone.trim(),
        role: 'owner',
        apartment_id: apartment.id,
        flat_number: null,
      };

      if (authData.session) {
        const { error: upsertErr, status: upsertStatus, statusText: upsertStatusText } =
          await client.from('profiles').upsert(newProfile);
        if (upsertErr) throw formatSupabaseError(upsertErr, upsertStatus, upsertStatusText);
        return {
          session: {
            role: 'owner',
            isDemo: false,
            apartment,
            profile: newProfile,
          },
          needsEmailConfirmation: false,
        };
      }

      return {
        session: null,
        needsEmailConfirmation: true,
      };
    },
    () => localOwnerSignUp(params)
  );
}

export async function tenantSignIn(params: {
  apartmentId: string;
  flatNumber: string;
  email: string;
  password: string;
}): Promise<AppSession> {
  return withLocalFallback<AppSession>(
    async () => {
      const client = getSupabaseClient();
      const cleanEmail = params.email.trim().toLowerCase();
      const cleanFlat = params.flatNumber.trim();

      const { data: authData, error: authError } = await client.auth.signInWithPassword({
        email: cleanEmail,
        password: params.password,
      });

      if (authError) throw formatSupabaseError(authError);
      if (!authData.user) throw new Error('Unable to sign in tenant.');

      const {
        data: apartmentData,
        error: aptError,
        status: aptStatus,
        statusText: aptStatusText,
      } = await client.from('apartments').select('*').eq('id', params.apartmentId).single();
      if (aptError) throw formatSupabaseError(aptError, aptStatus, aptStatusText);

      const {
        data: tenantData,
        error: tenantError,
        status: tenantStatus,
        statusText: tenantStatusText,
      } = await client
        .from('tenants')
        .select('*')
        .eq('apartment_id', params.apartmentId)
        .ilike('flat_number', cleanFlat)
        .maybeSingle();

      if (tenantError) throw formatSupabaseError(tenantError, tenantStatus, tenantStatusText);
      if (!tenantData) {
        throw new Error(`No tenant found for Flat ${cleanFlat} in this apartment.`);
      }

      const tenant = tenantData as Tenant;
      const {
        data: profileData,
        error: profileErr,
        status: profileStatus,
        statusText: profileStatusText,
      } = await client.from('profiles').select('*').eq('id', authData.user.id).maybeSingle();
      if (profileErr) throw formatSupabaseError(profileErr, profileStatus, profileStatusText);

      const profile: Profile = (profileData as Profile | null) ?? {
        id: authData.user.id,
        full_name: tenant.tenant_name,
        email: cleanEmail,
        phone: tenant.tenant_phone,
        role: 'tenant',
        apartment_id: params.apartmentId,
        flat_number: tenant.flat_number,
      };

      return {
        role: 'tenant',
        isDemo: false,
        apartment: apartmentData as Apartment,
        profile,
        tenant,
      };
    },
    () => localTenantSignIn(params)
  );
}

export async function tenantSignUp(params: {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  apartmentId: string;
  flatNumber: string;
}): Promise<{ session: AppSession | null; needsEmailConfirmation: boolean }> {
  return withLocalFallback<{ session: AppSession | null; needsEmailConfirmation: boolean }>(
    async () => {
      const client = getSupabaseClient();
      const cleanEmail = params.email.trim().toLowerCase();
      const cleanFlat = params.flatNumber.trim().toUpperCase();

      const {
        data: apartmentData,
        error: aptError,
        status: aptStatus,
        statusText: aptStatusText,
      } = await client.from('apartments').select('*').eq('id', params.apartmentId).single();
      if (aptError) throw formatSupabaseError(aptError, aptStatus, aptStatusText);
      const apartment = apartmentData as Apartment;

      const { data: authData, error: authError } = await client.auth.signUp({
        email: cleanEmail,
        password: params.password,
        options: {
          data: {
            full_name: params.fullName.trim(),
            role: 'tenant',
            apartment_id: params.apartmentId,
            flat_number: cleanFlat,
          },
        },
      });

      if (authError) throw formatSupabaseError(authError);
      if (!authData.user) throw new Error('Unable to register tenant account.');

      if (!authData.session) {
        return {
          session: null,
          needsEmailConfirmation: true,
        };
      }

      const profile: Profile = {
        id: authData.user.id,
        full_name: params.fullName.trim(),
        email: cleanEmail,
        phone: params.phone.trim(),
        role: 'tenant',
        apartment_id: params.apartmentId,
        flat_number: cleanFlat,
      };

      const {
        error: profileUpsertErr,
        status: profileUpsertStatus,
        statusText: profileUpsertText,
      } = await client.from('profiles').upsert(profile);
      if (profileUpsertErr) {
        throw formatSupabaseError(profileUpsertErr, profileUpsertStatus, profileUpsertText);
      }

      const {
        data: existingTenant,
        error: existingErr,
        status: existingStatus,
        statusText: existingStatusText,
      } = await client
        .from('tenants')
        .select('*')
        .eq('apartment_id', params.apartmentId)
        .ilike('flat_number', cleanFlat)
        .maybeSingle();

      if (existingErr) throw formatSupabaseError(existingErr, existingStatus, existingStatusText);

      let tenant: Tenant;
      if (existingTenant) {
        const {
          data: updatedTenant,
          error: updateErr,
          status: updateStatus,
          statusText: updateStatusText,
        } = await client
          .from('tenants')
          .update({
            profile_id: authData.user.id,
            tenant_email: cleanEmail,
            tenant_phone: params.phone.trim() || (existingTenant as Tenant).tenant_phone,
          })
          .eq('id', (existingTenant as Tenant).id)
          .select('*')
          .single();
        if (updateErr) throw formatSupabaseError(updateErr, updateStatus, updateStatusText);
        tenant = updatedTenant as Tenant;
      } else {
        const {
          data: insertedTenant,
          error: insertErr,
          status: insertStatus,
          statusText: insertStatusText,
        } = await client
          .from('tenants')
          .insert({
            apartment_id: params.apartmentId,
            profile_id: authData.user.id,
            tenant_name: params.fullName.trim(),
            tenant_email: cleanEmail,
            tenant_phone: params.phone.trim(),
            flat_number: cleanFlat,
            monthly_rent: 15000,
            lease_start_date: todayISO(),
            is_active: true,
          })
          .select('*')
          .single();
        if (insertErr) throw formatSupabaseError(insertErr, insertStatus, insertStatusText);
        tenant = insertedTenant as Tenant;
      }

      return {
        session: {
          role: 'tenant',
          isDemo: false,
          apartment,
          profile,
          tenant,
        },
        needsEmailConfirmation: false,
      };
    },
    () => localTenantSignUp(params)
  );
}

export async function signOutSession(): Promise<void> {
  try {
    const client = getSupabaseClient();
    const { error } = await client.auth.signOut();
    if (error && !isNetworkFetchError(error)) {
      throw formatSupabaseError(error);
    }
  } catch (err) {
    if (!isNetworkFetchError(err)) {
      throw err;
    }
  }
}

export async function fetchOwnerWorkspace(apartmentId: string): Promise<{
  tenants: Tenant[];
  payments: RentPayment[];
  maintenance: MaintenanceRequest[];
}> {
  return withLocalFallback(
    async () => {
      const client = getSupabaseClient();

      const [tenantsRes, paymentsRes, maintRes] = await Promise.all([
        client
          .from('tenants')
          .select('*')
          .eq('apartment_id', apartmentId)
          .order('flat_number', { ascending: true }),
        client
          .from('rent_payments')
          .select('*, tenant:tenants(id, tenant_name, flat_number, tenant_email, tenant_phone)')
          .eq('apartment_id', apartmentId)
          .order('due_date', { ascending: false }),
        client
          .from('maintenance_requests')
          .select('*, tenant:tenants(id, tenant_name, flat_number, tenant_phone)')
          .eq('apartment_id', apartmentId)
          .order('request_date', { ascending: false }),
      ]);

      if (tenantsRes.error) {
        throw formatSupabaseError(tenantsRes.error, tenantsRes.status, tenantsRes.statusText);
      }
      if (paymentsRes.error) {
        throw formatSupabaseError(paymentsRes.error, paymentsRes.status, paymentsRes.statusText);
      }
      if (maintRes.error) {
        throw formatSupabaseError(maintRes.error, maintRes.status, maintRes.statusText);
      }

      return {
        tenants: (tenantsRes.data ?? []) as Tenant[],
        payments: (paymentsRes.data ?? []) as RentPayment[],
        maintenance: (maintRes.data ?? []) as MaintenanceRequest[],
      };
    },
    () => localFetchOwnerWorkspace(apartmentId)
  );
}

export async function saveTenantHouse(
  apartmentId: string,
  input: {
    id?: string;
    flat_number: string;
    tenant_name: string;
    tenant_email: string;
    tenant_phone: string;
    monthly_rent: number;
    lease_start_date: string;
    is_active: boolean;
  }
): Promise<Tenant> {
  return withLocalFallback(
    async () => {
      const client = getSupabaseClient();
      const payload = {
        apartment_id: apartmentId,
        flat_number: input.flat_number.trim().toUpperCase(),
        tenant_name: input.tenant_name.trim(),
        tenant_email: input.tenant_email.trim().toLowerCase(),
        tenant_phone: input.tenant_phone.trim(),
        monthly_rent: Number(input.monthly_rent),
        lease_start_date: input.lease_start_date || todayISO(),
        is_active: input.is_active,
      };

      if (input.id) {
        const { data, error, status, statusText } = await client
          .from('tenants')
          .update(payload)
          .eq('id', input.id)
          .eq('apartment_id', apartmentId)
          .select('*')
          .single();
        if (error) throw formatSupabaseError(error, status, statusText);
        return data as Tenant;
      }

      const { data, error, status, statusText } = await client
        .from('tenants')
        .insert(payload)
        .select('*')
        .single();
      if (error) throw formatSupabaseError(error, status, statusText);
      return data as Tenant;
    },
    () => localSaveTenantHouse(apartmentId, input)
  );
}

export async function setTenantActiveStatus(
  tenantId: string,
  apartmentId: string,
  isActive: boolean
): Promise<void> {
  return withLocalFallback(
    async () => {
      const client = getSupabaseClient();
      const { error, status, statusText } = await client
        .from('tenants')
        .update({ is_active: isActive })
        .eq('id', tenantId)
        .eq('apartment_id', apartmentId);
      if (error) throw formatSupabaseError(error, status, statusText);
    },
    () => localSetTenantActiveStatus(tenantId, apartmentId, isActive)
  );
}

export async function generateMonthlyInvoices(
  apartmentId: string,
  rentMonth: string,
  dueDate?: string
): Promise<{ createdCount: number; skippedCount: number }> {
  return withLocalFallback(
    async () => {
      const client = getSupabaseClient();

      const {
        data: activeTenants,
        error: tenantsErr,
        status: tenantsStatus,
        statusText: tenantsStatusText,
      } = await client
        .from('tenants')
        .select('*')
        .eq('apartment_id', apartmentId)
        .eq('is_active', true);

      if (tenantsErr) throw formatSupabaseError(tenantsErr, tenantsStatus, tenantsStatusText);
      const tenants = (activeTenants ?? []) as Tenant[];
      if (tenants.length === 0) {
        return { createdCount: 0, skippedCount: 0 };
      }

      const {
        data: existingPayments,
        error: existingErr,
        status: existingStatus,
        statusText: existingStatusText,
      } = await client
        .from('rent_payments')
        .select('tenant_id')
        .eq('apartment_id', apartmentId)
        .eq('rent_month', rentMonth.trim());

      if (existingErr) throw formatSupabaseError(existingErr, existingStatus, existingStatusText);

      const existingTenantIds = new Set(
        (existingPayments ?? []).map((p: { tenant_id: string }) => p.tenant_id)
      );

      const resolvedDueDate = dueDate || defaultDueDateISO();
      const rowsToInsert = tenants
        .filter((t) => !existingTenantIds.has(t.id))
        .map((t) => ({
          apartment_id: apartmentId,
          tenant_id: t.id,
          rent_month: rentMonth.trim(),
          amount: t.monthly_rent,
          due_date: resolvedDueDate,
          payment_date: null,
          status: 'Pending' as const,
          payment_method: null,
          razorpay_order_id: null,
          razorpay_payment_id: null,
          notes: `Monthly rent invoice for Flat ${t.flat_number}`,
        }));

      if (rowsToInsert.length > 0) {
        const {
          error: insertErr,
          status: insertStatus,
          statusText: insertStatusText,
        } = await client.from('rent_payments').insert(rowsToInsert);
        if (insertErr) throw formatSupabaseError(insertErr, insertStatus, insertStatusText);
      }

      return {
        createdCount: rowsToInsert.length,
        skippedCount: tenants.length - rowsToInsert.length,
      };
    },
    () => localGenerateMonthlyInvoices(apartmentId, rentMonth, dueDate)
  );
}

export async function markRentPaymentPaid(params: {
  paymentId: string;
  apartmentId: string;
  paymentMethod: string;
  notes?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
}): Promise<RentPayment> {
  return withLocalFallback(
    async () => {
      const client = getSupabaseClient();
      const { data, error, status, statusText } = await client
        .from('rent_payments')
        .update({
          status: 'Paid',
          payment_date: todayISO(),
          payment_method: params.paymentMethod,
          razorpay_order_id: params.razorpayOrderId ?? null,
          razorpay_payment_id: params.razorpayPaymentId ?? null,
          notes: params.notes ?? null,
        })
        .eq('id', params.paymentId)
        .eq('apartment_id', params.apartmentId)
        .select('*, tenant:tenants(id, tenant_name, flat_number, tenant_email, tenant_phone)')
        .single();

      if (error) throw formatSupabaseError(error, status, statusText);
      return data as RentPayment;
    },
    () => localMarkRentPaymentPaid(params)
  );
}

export async function updateMaintenanceRequest(params: {
  requestId: string;
  apartmentId: string;
  status: MaintenanceStatus;
  resolutionNotes: string;
}): Promise<MaintenanceRequest> {
  return withLocalFallback(
    async () => {
      const client = getSupabaseClient();
      const { data, error, status, statusText } = await client
        .from('maintenance_requests')
        .update({
          status: params.status,
          resolution_notes: params.resolutionNotes.trim() || null,
        })
        .eq('id', params.requestId)
        .eq('apartment_id', params.apartmentId)
        .select('*, tenant:tenants(id, tenant_name, flat_number, tenant_phone)')
        .single();

      if (error) throw formatSupabaseError(error, status, statusText);
      return data as MaintenanceRequest;
    },
    () => localUpdateMaintenanceRequest(params)
  );
}

export async function fetchTenantWorkspace(
  tenantId: string,
  apartmentId: string
): Promise<{
  tenant: Tenant;
  payments: RentPayment[];
  maintenance: MaintenanceRequest[];
}> {
  return withLocalFallback(
    async () => {
      const client = getSupabaseClient();

      const [tenantRes, paymentsRes, maintRes] = await Promise.all([
        client
          .from('tenants')
          .select('*')
          .eq('id', tenantId)
          .eq('apartment_id', apartmentId)
          .single(),
        client
          .from('rent_payments')
          .select('*')
          .eq('tenant_id', tenantId)
          .eq('apartment_id', apartmentId)
          .order('due_date', { ascending: false }),
        client
          .from('maintenance_requests')
          .select('*')
          .eq('tenant_id', tenantId)
          .eq('apartment_id', apartmentId)
          .order('request_date', { ascending: false }),
      ]);

      if (tenantRes.error) {
        throw formatSupabaseError(tenantRes.error, tenantRes.status, tenantRes.statusText);
      }
      if (paymentsRes.error) {
        throw formatSupabaseError(paymentsRes.error, paymentsRes.status, paymentsRes.statusText);
      }
      if (maintRes.error) {
        throw formatSupabaseError(maintRes.error, maintRes.status, maintRes.statusText);
      }

      return {
        tenant: tenantRes.data as Tenant,
        payments: (paymentsRes.data ?? []) as RentPayment[],
        maintenance: (maintRes.data ?? []) as MaintenanceRequest[],
      };
    },
    () => localFetchTenantWorkspace(tenantId, apartmentId)
  );
}

export async function submitTenantUpiPayment(params: {
  paymentId: string;
  tenantId: string;
  apartmentId: string;
  paymentMethod: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  notes?: string;
}): Promise<RentPayment> {
  return withLocalFallback(
    async () => {
      const client = getSupabaseClient();
      const { data, error, status, statusText } = await client
        .from('rent_payments')
        .update({
          status: 'Paid',
          payment_date: todayISO(),
          payment_method: params.paymentMethod,
          razorpay_order_id: params.razorpayOrderId,
          razorpay_payment_id: params.razorpayPaymentId,
          notes: params.notes || 'Paid via GPay / UPI',
        })
        .eq('id', params.paymentId)
        .eq('tenant_id', params.tenantId)
        .eq('apartment_id', params.apartmentId)
        .select('*')
        .single();

      if (error) throw formatSupabaseError(error, status, statusText);
      return data as RentPayment;
    },
    () => localSubmitTenantUpiPayment(params)
  );
}

export async function createMaintenanceRequest(params: {
  apartmentId: string;
  tenantId: string;
  title: string;
  category: string;
  priority: MaintenancePriority;
  description: string;
}): Promise<MaintenanceRequest> {
  return withLocalFallback(
    async () => {
      const client = getSupabaseClient();
      const { data, error, status, statusText } = await client
        .from('maintenance_requests')
        .insert({
          apartment_id: params.apartmentId,
          tenant_id: params.tenantId,
          title: params.title.trim(),
          category: params.category.trim(),
          priority: params.priority,
          description: params.description.trim(),
          status: 'Open',
          resolution_notes: null,
          request_date: todayISO(),
        })
        .select('*')
        .single();

      if (error) throw formatSupabaseError(error, status, statusText);
      return data as MaintenanceRequest;
    },
    () => localCreateMaintenanceRequest(params)
  );
}
