import { defaultDueDateISO, todayISO } from '../lib/formatters';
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

const STORAGE_KEY = 'rentease_local_db_v1';

interface LocalUserCredential {
  email: string;
  passwordHash: string;
  profileId: string;
}

interface LocalDatabase {
  apartments: Apartment[];
  profiles: Profile[];
  tenants: Tenant[];
  rent_payments: RentPayment[];
  maintenance_requests: MaintenanceRequest[];
  credentials: LocalUserCredential[];
}

function createInitialDatabase(): LocalDatabase {
  const aptGreen: Apartment = {
    id: 'apt-green-101',
    name: 'Green Nest Apartments',
    apartment_code: 'GREEN-101',
    address: '12th Main, Indiranagar',
    city: 'Bengaluru',
    owner_name: 'Suresh Nair',
    owner_email: 'suresh@greennest.in',
    owner_phone: '+91 98450 11223',
  };

  const aptCauvery: Apartment = {
    id: 'apt-cauvery-102',
    name: 'Cauvery Residency',
    apartment_code: 'CAUVERY-102',
    address: '4th Block, Jayanagar',
    city: 'Bengaluru',
    owner_name: 'Anitha Raman',
    owner_email: 'anitha@cauveryresidency.in',
    owner_phone: '+91 98450 44556',
  };

  const aptLotus: Apartment = {
    id: 'apt-lotus-103',
    name: 'Lotus Enclave',
    apartment_code: 'LOTUS-103',
    address: '2nd Avenue, Adyar',
    city: 'Chennai',
    owner_name: 'Vikramaditya Rao',
    owner_email: 'vikram@lotusenclave.in',
    owner_phone: '+91 98400 77889',
  };

  const profiles: Profile[] = [
    {
      id: 'prof-owner-green',
      full_name: aptGreen.owner_name,
      email: aptGreen.owner_email,
      phone: aptGreen.owner_phone,
      role: 'owner',
      apartment_id: aptGreen.id,
      flat_number: null,
    },
    {
      id: 'prof-owner-cauvery',
      full_name: aptCauvery.owner_name,
      email: aptCauvery.owner_email,
      phone: aptCauvery.owner_phone,
      role: 'owner',
      apartment_id: aptCauvery.id,
      flat_number: null,
    },
    {
      id: 'prof-owner-lotus',
      full_name: aptLotus.owner_name,
      email: aptLotus.owner_email,
      phone: aptLotus.owner_phone,
      role: 'owner',
      apartment_id: aptLotus.id,
      flat_number: null,
    },
    {
      id: 'prof-tenant-lavanya',
      full_name: 'Lavanya',
      email: 'lavanya@rentease.in',
      phone: '+91 99001 22334',
      role: 'tenant',
      apartment_id: aptGreen.id,
      flat_number: 'A-101',
    },
    {
      id: 'prof-tenant-karthik',
      full_name: 'Karthik',
      email: 'karthik@rentease.in',
      phone: '+91 99001 55667',
      role: 'tenant',
      apartment_id: aptGreen.id,
      flat_number: 'A-102',
    },
    {
      id: 'prof-tenant-keerthana',
      full_name: 'Keerthana',
      email: 'keerthana@rentease.in',
      phone: '+91 99002 33445',
      role: 'tenant',
      apartment_id: aptCauvery.id,
      flat_number: 'B-201',
    },
    {
      id: 'prof-tenant-meera',
      full_name: 'Meera',
      email: 'meera@rentease.in',
      phone: '+91 99003 44556',
      role: 'tenant',
      apartment_id: aptLotus.id,
      flat_number: 'C-301',
    },
  ];

  const tenants: Tenant[] = [
    {
      id: 'ten-lavanya',
      apartment_id: aptGreen.id,
      profile_id: 'prof-tenant-lavanya',
      tenant_name: 'Lavanya',
      tenant_email: 'lavanya@rentease.in',
      tenant_phone: '+91 99001 22334',
      flat_number: 'A-101',
      monthly_rent: 12000,
      lease_start_date: '2025-06-01',
      is_active: true,
    },
    {
      id: 'ten-karthik',
      apartment_id: aptGreen.id,
      profile_id: 'prof-tenant-karthik',
      tenant_name: 'Karthik',
      tenant_email: 'karthik@rentease.in',
      tenant_phone: '+91 99001 55667',
      flat_number: 'A-102',
      monthly_rent: 14500,
      lease_start_date: '2025-09-01',
      is_active: true,
    },
    {
      id: 'ten-keerthana',
      apartment_id: aptCauvery.id,
      profile_id: 'prof-tenant-keerthana',
      tenant_name: 'Keerthana',
      tenant_email: 'keerthana@rentease.in',
      tenant_phone: '+91 99002 33445',
      flat_number: 'B-201',
      monthly_rent: 18000,
      lease_start_date: '2025-04-15',
      is_active: true,
    },
    {
      id: 'ten-meera',
      apartment_id: aptLotus.id,
      profile_id: 'prof-tenant-meera',
      tenant_name: 'Meera',
      tenant_email: 'meera@rentease.in',
      tenant_phone: '+91 99003 44556',
      flat_number: 'C-301',
      monthly_rent: 16500,
      lease_start_date: '2026-01-10',
      is_active: true,
    },
  ];

  const rent_payments: RentPayment[] = [
    {
      id: 'pay-lavanya-nov',
      apartment_id: aptGreen.id,
      tenant_id: 'ten-lavanya',
      rent_month: 'November 2026',
      amount: 12000,
      due_date: '2026-11-05',
      payment_date: null,
      status: 'Overdue',
      payment_method: null,
      razorpay_order_id: null,
      razorpay_payment_id: null,
      notes: 'Overdue rent invoice for Flat A-101',
    },
    {
      id: 'pay-lavanya-dec',
      apartment_id: aptGreen.id,
      tenant_id: 'ten-lavanya',
      rent_month: 'December 2026',
      amount: 12000,
      due_date: '2026-12-05',
      payment_date: null,
      status: 'Pending',
      payment_method: null,
      razorpay_order_id: null,
      razorpay_payment_id: null,
      notes: 'Monthly rent invoice for Flat A-101',
    },
    {
      id: 'pay-lavanya-oct',
      apartment_id: aptGreen.id,
      tenant_id: 'ten-lavanya',
      rent_month: 'October 2026',
      amount: 12000,
      due_date: '2026-10-05',
      payment_date: '2026-10-04',
      status: 'Paid',
      payment_method: 'GPay / UPI',
      razorpay_order_id: 'order_gpay_oct_101',
      razorpay_payment_id: 'pay_GPAY882104A',
      notes: 'Paid via GPay UPI (lavanya@okicici)',
    },
    {
      id: 'pay-karthik-dec',
      apartment_id: aptGreen.id,
      tenant_id: 'ten-karthik',
      rent_month: 'December 2026',
      amount: 14500,
      due_date: '2026-12-05',
      payment_date: '2026-12-03',
      status: 'Paid',
      payment_method: 'Bank Transfer / NEFT',
      razorpay_order_id: null,
      razorpay_payment_id: 'NEFT-20261203-991',
      notes: 'NEFT transfer verified',
    },
    {
      id: 'pay-karthik-nov',
      apartment_id: aptGreen.id,
      tenant_id: 'ten-karthik',
      rent_month: 'November 2026',
      amount: 14500,
      due_date: '2026-11-05',
      payment_date: '2026-11-04',
      status: 'Paid',
      payment_method: 'GPay / UPI',
      razorpay_order_id: 'order_gpay_nov_102',
      razorpay_payment_id: 'pay_GPAY771022B',
      notes: 'Paid via GPay / UPI',
    },
    {
      id: 'pay-keerthana-dec',
      apartment_id: aptCauvery.id,
      tenant_id: 'ten-keerthana',
      rent_month: 'December 2026',
      amount: 18000,
      due_date: '2026-12-05',
      payment_date: null,
      status: 'Pending',
      payment_method: null,
      razorpay_order_id: null,
      razorpay_payment_id: null,
      notes: 'Monthly rent invoice for Flat B-201',
    },
    {
      id: 'pay-keerthana-nov',
      apartment_id: aptCauvery.id,
      tenant_id: 'ten-keerthana',
      rent_month: 'November 2026',
      amount: 18000,
      due_date: '2026-11-05',
      payment_date: '2026-11-03',
      status: 'Paid',
      payment_method: 'GPay / UPI',
      razorpay_order_id: 'order_gpay_nov_201',
      razorpay_payment_id: 'pay_GPAY660199C',
      notes: 'Paid via GPay / UPI',
    },
    {
      id: 'pay-meera-dec',
      apartment_id: aptLotus.id,
      tenant_id: 'ten-meera',
      rent_month: 'December 2026',
      amount: 16500,
      due_date: '2026-12-05',
      payment_date: null,
      status: 'Overdue',
      payment_method: null,
      razorpay_order_id: null,
      razorpay_payment_id: null,
      notes: 'Monthly rent invoice for Flat C-301',
    },
    {
      id: 'pay-meera-nov',
      apartment_id: aptLotus.id,
      tenant_id: 'ten-meera',
      rent_month: 'November 2026',
      amount: 16500,
      due_date: '2026-11-05',
      payment_date: '2026-11-05',
      status: 'Paid',
      payment_method: 'GPay / UPI',
      razorpay_order_id: 'order_gpay_nov_301',
      razorpay_payment_id: 'pay_GPAY559011D',
      notes: 'Paid via GPay / UPI',
    },
  ];

  const maintenance_requests: MaintenanceRequest[] = [
    {
      id: 'mnt-lavanya-1',
      apartment_id: aptGreen.id,
      tenant_id: 'ten-lavanya',
      title: 'Kitchen sink pipe leakage',
      description: 'Slow drip from the PVC elbow joint under the kitchen sink.',
      category: 'Plumbing',
      priority: 'High',
      status: 'Open',
      resolution_notes: null,
      request_date: '2026-12-04',
    },
    {
      id: 'mnt-karthik-1',
      apartment_id: aptGreen.id,
      tenant_id: 'ten-karthik',
      title: 'Bedroom AC servicing',
      description: 'Split AC filter cleaning and cooling pressure check requested.',
      category: 'Appliance',
      priority: 'Medium',
      status: 'In Progress',
      resolution_notes: 'Technician scheduled for Saturday morning.',
      request_date: '2026-12-02',
    },
    {
      id: 'mnt-lavanya-2',
      apartment_id: aptGreen.id,
      tenant_id: 'ten-lavanya',
      title: 'Balcony light fixture replacement',
      description: 'Outdoor LED bulkhead flickering during rain.',
      category: 'Electrical',
      priority: 'Low',
      status: 'Resolved',
      resolution_notes: 'Replaced fixture with weatherproof 12W LED unit.',
      request_date: '2026-11-18',
    },
    {
      id: 'mnt-keerthana-1',
      apartment_id: aptCauvery.id,
      tenant_id: 'ten-keerthana',
      title: 'Main door smart lock battery alert',
      description: 'Door latch beeping intermittently when unlocking with PIN.',
      category: 'Security / Access',
      priority: 'Medium',
      status: 'Open',
      resolution_notes: null,
      request_date: '2026-12-05',
    },
    {
      id: 'mnt-meera-1',
      apartment_id: aptLotus.id,
      tenant_id: 'ten-meera',
      title: 'Bathroom exhaust fan vibration',
      description: 'Exhaust fan rattles loudly after 2 minutes of operation.',
      category: 'Electrical',
      priority: 'Low',
      status: 'In Progress',
      resolution_notes: 'Electrician ordered replacement mounting grommet.',
      request_date: '2026-12-03',
    },
  ];

  return {
    apartments: [aptGreen, aptCauvery, aptLotus],
    profiles,
    tenants,
    rent_payments,
    maintenance_requests,
    credentials: [],
  };
}

function readDb(): LocalDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createInitialDatabase();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    if (!parsed.apartments || !parsed.tenants || !parsed.rent_payments) {
      const seeded = createInitialDatabase();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return {
      apartments: parsed.apartments ?? [],
      profiles: parsed.profiles ?? [],
      tenants: parsed.tenants ?? [],
      rent_payments: parsed.rent_payments ?? [],
      maintenance_requests: parsed.maintenance_requests ?? [],
      credentials: parsed.credentials ?? [],
    };
  } catch {
    return createInitialDatabase();
  }
}

function writeDb(db: LocalDatabase): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors in constrained environments
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

async function hashPassword(password: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(password);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `fallback-${password.length}`;
}

export function localFetchApartments(): Apartment[] {
  const db = readDb();
  return [...db.apartments].sort((a, b) => a.name.localeCompare(b.name));
}

export function localCreateApartment(input: {
  name: string;
  apartment_code: string;
  address: string;
  city: string;
  owner_name: string;
  owner_email: string;
  owner_phone: string;
}): Apartment {
  const db = readDb();
  const code = input.apartment_code.trim().toUpperCase();
  if (db.apartments.some((a) => a.apartment_code.toUpperCase() === code)) {
    throw new Error(`Apartment with code "${code}" already exists.`);
  }
  const apt: Apartment = {
    id: makeId('apt'),
    name: input.name.trim(),
    apartment_code: code,
    address: input.address.trim(),
    city: input.city.trim(),
    owner_name: input.owner_name.trim(),
    owner_email: input.owner_email.trim().toLowerCase(),
    owner_phone: input.owner_phone.trim(),
  };
  db.apartments.push(apt);
  writeDb(db);
  return apt;
}

export function localDemoLoginOwner(apartmentCode: string): AppSession {
  const db = readDb();
  const apt = db.apartments.find(
    (a) => a.apartment_code.toLowerCase() === apartmentCode.trim().toLowerCase()
  );
  if (!apt) {
    throw new Error(`Apartment with code "${apartmentCode}" was not found.`);
  }
  const profile: Profile = db.profiles.find(
    (p) => p.apartment_id === apt.id && p.role === 'owner'
  ) ?? {
    id: `demo-owner-${apt.id}`,
    full_name: apt.owner_name,
    email: apt.owner_email,
    phone: apt.owner_phone,
    role: 'owner',
    apartment_id: apt.id,
    flat_number: null,
  };
  return { role: 'owner', isDemo: true, apartment: apt, profile };
}

export function localDemoLoginTenant(
  apartmentCode: string,
  flatNumber: string,
  tenantNameHint?: string
): AppSession {
  const db = readDb();
  const apt = db.apartments.find(
    (a) => a.apartment_code.toLowerCase() === apartmentCode.trim().toLowerCase()
  );
  if (!apt) {
    throw new Error(`Apartment "${apartmentCode}" was not found.`);
  }
  let tenant = db.tenants.find(
    (t) =>
      t.apartment_id === apt.id &&
      t.flat_number.toLowerCase() === flatNumber.trim().toLowerCase()
  );
  if (!tenant && tenantNameHint) {
    tenant = db.tenants.find(
      (t) =>
        t.apartment_id === apt.id &&
        t.tenant_name.toLowerCase().includes(tenantNameHint.toLowerCase())
    );
  }
  if (!tenant) {
    throw new Error(`Tenant record for Flat ${flatNumber} in ${apt.name} was not found.`);
  }
  const profile: Profile = (tenant.profile_id
    ? db.profiles.find((p) => p.id === tenant.profile_id)
    : undefined) ?? {
    id: tenant.profile_id ?? `demo-tenant-${tenant.id}`,
    full_name: tenant.tenant_name,
    email: tenant.tenant_email,
    phone: tenant.tenant_phone,
    role: 'tenant',
    apartment_id: apt.id,
    flat_number: tenant.flat_number,
  };
  return { role: 'tenant', isDemo: true, apartment: apt, profile, tenant };
}

export async function localOwnerSignIn(params: {
  email: string;
  password: string;
  apartmentCode?: string;
}): Promise<AppSession> {
  const db = readDb();
  const cleanEmail = params.email.trim().toLowerCase();
  const cred = db.credentials.find((c) => c.email === cleanEmail);
  if (cred) {
    const hash = await hashPassword(params.password);
    if (cred.passwordHash !== hash) {
      throw new Error('Invalid email or password.');
    }
  } else {
    const knownOwner =
      db.profiles.some((p) => p.email.toLowerCase() === cleanEmail && p.role === 'owner') ||
      db.apartments.some((a) => a.owner_email.toLowerCase() === cleanEmail);
    if (!knownOwner) {
      throw new Error('No owner account found for this email. Please sign up first.');
    }
  }

  const profile = db.profiles.find(
    (p) => p.email.toLowerCase() === cleanEmail && p.role === 'owner'
  );
  let apartment: Apartment | undefined;
  if (params.apartmentCode?.trim()) {
    apartment = db.apartments.find(
      (a) => a.apartment_code.toLowerCase() === params.apartmentCode!.trim().toLowerCase()
    );
  } else if (profile?.apartment_id) {
    apartment = db.apartments.find((a) => a.id === profile.apartment_id);
  } else {
    apartment = db.apartments.find((a) => a.owner_email.toLowerCase() === cleanEmail);
  }

  if (!apartment) {
    throw new Error('No matching apartment found for this owner.');
  }

  const resolvedProfile: Profile = profile ?? {
    id: makeId('prof-owner'),
    full_name: apartment.owner_name,
    email: cleanEmail,
    phone: apartment.owner_phone,
    role: 'owner',
    apartment_id: apartment.id,
    flat_number: null,
  };

  return { role: 'owner', isDemo: false, apartment, profile: resolvedProfile };
}

export async function localOwnerSignUp(params: {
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
}): Promise<{ session: AppSession; needsEmailConfirmation: false }> {
  const cleanEmail = params.email.trim().toLowerCase();
  let apartment: Apartment | undefined;

  if (params.apartmentMode === 'existing') {
    const db = readDb();
    const code = params.existingApartmentCode?.trim() || '';
    apartment = db.apartments.find(
      (a) => a.apartment_code.toLowerCase() === code.toLowerCase()
    );
    if (!apartment) throw new Error(`No apartment found with code "${code}".`);
  } else if (params.newApartment) {
    apartment = localCreateApartment({
      name: params.newApartment.name,
      apartment_code: params.newApartment.apartment_code,
      address: params.newApartment.address,
      city: params.newApartment.city,
      owner_name: params.fullName,
      owner_email: cleanEmail,
      owner_phone: params.phone,
    });
  }

  if (!apartment) throw new Error('Please select or create an apartment.');

  const db = readDb();
  const newProfile: Profile = {
    id: makeId('prof-owner'),
    full_name: params.fullName.trim(),
    email: cleanEmail,
    phone: params.phone.trim(),
    role: 'owner',
    apartment_id: apartment.id,
    flat_number: null,
  };
  const passwordHash = await hashPassword(params.password);
  db.profiles = db.profiles.filter((p) => p.email.toLowerCase() !== cleanEmail);
  db.profiles.push(newProfile);
  db.credentials = db.credentials.filter((c) => c.email !== cleanEmail);
  db.credentials.push({ email: cleanEmail, passwordHash, profileId: newProfile.id });
  writeDb(db);

  return {
    session: { role: 'owner', isDemo: false, apartment, profile: newProfile },
    needsEmailConfirmation: false,
  };
}

export async function localTenantSignIn(params: {
  apartmentId: string;
  flatNumber: string;
  email: string;
  password: string;
}): Promise<AppSession> {
  const db = readDb();
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanFlat = params.flatNumber.trim().toLowerCase();

  const cred = db.credentials.find((c) => c.email === cleanEmail);
  if (cred) {
    const hash = await hashPassword(params.password);
    if (cred.passwordHash !== hash) {
      throw new Error('Invalid email or password.');
    }
  }

  const apartment = db.apartments.find((a) => a.id === params.apartmentId);
  if (!apartment) throw new Error('Selected apartment was not found.');

  const tenant = db.tenants.find(
    (t) => t.apartment_id === params.apartmentId && t.flat_number.toLowerCase() === cleanFlat
  );
  if (!tenant) {
    throw new Error(`No tenant found for Flat ${params.flatNumber} in this apartment.`);
  }
  if (!cred && tenant.tenant_email.toLowerCase() !== cleanEmail) {
    throw new Error('No tenant account found for this email and flat. Please sign up first.');
  }

  const profile: Profile = db.profiles.find((p) => p.email.toLowerCase() === cleanEmail) ?? {
    id: tenant.profile_id ?? makeId('prof-ten'),
    full_name: tenant.tenant_name,
    email: cleanEmail,
    phone: tenant.tenant_phone,
    role: 'tenant',
    apartment_id: apartment.id,
    flat_number: tenant.flat_number,
  };

  return { role: 'tenant', isDemo: false, apartment, profile, tenant };
}

export async function localTenantSignUp(params: {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  apartmentId: string;
  flatNumber: string;
}): Promise<{ session: AppSession; needsEmailConfirmation: false }> {
  const db = readDb();
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanFlat = params.flatNumber.trim().toUpperCase();

  const apartment = db.apartments.find((a) => a.id === params.apartmentId);
  if (!apartment) throw new Error('Selected apartment was not found.');

  const profileId = makeId('prof-ten');
  const profile: Profile = {
    id: profileId,
    full_name: params.fullName.trim(),
    email: cleanEmail,
    phone: params.phone.trim(),
    role: 'tenant',
    apartment_id: params.apartmentId,
    flat_number: cleanFlat,
  };
  const passwordHash = await hashPassword(params.password);
  db.profiles = db.profiles.filter((p) => p.email.toLowerCase() !== cleanEmail);
  db.profiles.push(profile);
  db.credentials = db.credentials.filter((c) => c.email !== cleanEmail);
  db.credentials.push({ email: cleanEmail, passwordHash, profileId });

  let tenant = db.tenants.find(
    (t) => t.apartment_id === params.apartmentId && t.flat_number.toUpperCase() === cleanFlat
  );
  if (tenant) {
    tenant.profile_id = profileId;
    tenant.tenant_email = cleanEmail;
    tenant.tenant_phone = params.phone.trim() || tenant.tenant_phone;
  } else {
    tenant = {
      id: makeId('ten'),
      apartment_id: params.apartmentId,
      profile_id: profileId,
      tenant_name: params.fullName.trim(),
      tenant_email: cleanEmail,
      tenant_phone: params.phone.trim(),
      flat_number: cleanFlat,
      monthly_rent: 15000,
      lease_start_date: todayISO(),
      is_active: true,
    };
    db.tenants.push(tenant);
  }

  writeDb(db);
  return {
    session: { role: 'tenant', isDemo: false, apartment, profile, tenant },
    needsEmailConfirmation: false,
  };
}

export function localFetchOwnerWorkspace(apartmentId: string): {
  tenants: Tenant[];
  payments: RentPayment[];
  maintenance: MaintenanceRequest[];
} {
  const db = readDb();
  const tenants = db.tenants
    .filter((t) => t.apartment_id === apartmentId)
    .sort((a, b) => a.flat_number.localeCompare(b.flat_number));
  const tenantMap = new Map(tenants.map((t) => [t.id, t]));

  const payments = db.rent_payments
    .filter((p) => p.apartment_id === apartmentId)
    .sort((a, b) => b.due_date.localeCompare(a.due_date))
    .map((p) => {
      const t = tenantMap.get(p.tenant_id);
      return {
        ...p,
        tenant: t
          ? {
              id: t.id,
              tenant_name: t.tenant_name,
              flat_number: t.flat_number,
              tenant_email: t.tenant_email,
              tenant_phone: t.tenant_phone,
            }
          : undefined,
      };
    });

  const maintenance = db.maintenance_requests
    .filter((m) => m.apartment_id === apartmentId)
    .sort((a, b) => b.request_date.localeCompare(a.request_date))
    .map((m) => {
      const t = tenantMap.get(m.tenant_id);
      return {
        ...m,
        tenant: t
          ? {
              id: t.id,
              tenant_name: t.tenant_name,
              flat_number: t.flat_number,
              tenant_phone: t.tenant_phone,
            }
          : undefined,
      };
    });

  return { tenants, payments, maintenance };
}

export function localSaveTenantHouse(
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
): Tenant {
  const db = readDb();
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
    const idx = db.tenants.findIndex((t) => t.id === input.id && t.apartment_id === apartmentId);
    if (idx === -1) throw new Error('Tenant record not found.');
    db.tenants[idx] = { ...db.tenants[idx], ...payload };
    writeDb(db);
    return db.tenants[idx];
  }

  const created: Tenant = {
    id: makeId('ten'),
    profile_id: null,
    ...payload,
  };
  db.tenants.push(created);
  writeDb(db);
  return created;
}

export function localSetTenantActiveStatus(
  tenantId: string,
  apartmentId: string,
  isActive: boolean
): void {
  const db = readDb();
  const target = db.tenants.find((t) => t.id === tenantId && t.apartment_id === apartmentId);
  if (target) {
    target.is_active = isActive;
    writeDb(db);
  }
}

export function localGenerateMonthlyInvoices(
  apartmentId: string,
  rentMonth: string,
  dueDate?: string
): { createdCount: number; skippedCount: number } {
  const db = readDb();
  const activeTenants = db.tenants.filter((t) => t.apartment_id === apartmentId && t.is_active);
  if (activeTenants.length === 0) return { createdCount: 0, skippedCount: 0 };

  const cleanMonth = rentMonth.trim();
  const existingIds = new Set(
    db.rent_payments
      .filter((p) => p.apartment_id === apartmentId && p.rent_month === cleanMonth)
      .map((p) => p.tenant_id)
  );

  const resolvedDueDate = dueDate || defaultDueDateISO();
  let createdCount = 0;

  for (const t of activeTenants) {
    if (existingIds.has(t.id)) continue;
    db.rent_payments.push({
      id: makeId('pay'),
      apartment_id: apartmentId,
      tenant_id: t.id,
      rent_month: cleanMonth,
      amount: t.monthly_rent,
      due_date: resolvedDueDate,
      payment_date: null,
      status: 'Pending',
      payment_method: null,
      razorpay_order_id: null,
      razorpay_payment_id: null,
      notes: `Monthly rent invoice for Flat ${t.flat_number}`,
    });
    createdCount += 1;
  }

  writeDb(db);
  return { createdCount, skippedCount: activeTenants.length - createdCount };
}

export function localMarkRentPaymentPaid(params: {
  paymentId: string;
  apartmentId: string;
  paymentMethod: string;
  notes?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
}): RentPayment {
  const db = readDb();
  const idx = db.rent_payments.findIndex(
    (p) => p.id === params.paymentId && p.apartment_id === params.apartmentId
  );
  if (idx === -1) throw new Error('Rent payment record not found.');

  db.rent_payments[idx] = {
    ...db.rent_payments[idx],
    status: 'Paid',
    payment_date: todayISO(),
    payment_method: params.paymentMethod,
    razorpay_order_id: params.razorpayOrderId ?? null,
    razorpay_payment_id: params.razorpayPaymentId ?? null,
    notes: params.notes ?? null,
  };
  writeDb(db);

  const t = db.tenants.find((ten) => ten.id === db.rent_payments[idx].tenant_id);
  return {
    ...db.rent_payments[idx],
    tenant: t
      ? {
          id: t.id,
          tenant_name: t.tenant_name,
          flat_number: t.flat_number,
          tenant_email: t.tenant_email,
          tenant_phone: t.tenant_phone,
        }
      : undefined,
  };
}

export function localUpdateMaintenanceRequest(params: {
  requestId: string;
  apartmentId: string;
  status: MaintenanceStatus;
  resolutionNotes: string;
}): MaintenanceRequest {
  const db = readDb();
  const idx = db.maintenance_requests.findIndex(
    (m) => m.id === params.requestId && m.apartment_id === params.apartmentId
  );
  if (idx === -1) throw new Error('Maintenance request not found.');

  db.maintenance_requests[idx] = {
    ...db.maintenance_requests[idx],
    status: params.status,
    resolution_notes: params.resolutionNotes.trim() || null,
  };
  writeDb(db);

  const t = db.tenants.find((ten) => ten.id === db.maintenance_requests[idx].tenant_id);
  return {
    ...db.maintenance_requests[idx],
    tenant: t
      ? {
          id: t.id,
          tenant_name: t.tenant_name,
          flat_number: t.flat_number,
          tenant_phone: t.tenant_phone,
        }
      : undefined,
  };
}

export function localFetchTenantWorkspace(
  tenantId: string,
  apartmentId: string
): {
  tenant: Tenant;
  payments: RentPayment[];
  maintenance: MaintenanceRequest[];
} {
  const db = readDb();
  const tenant = db.tenants.find((t) => t.id === tenantId && t.apartment_id === apartmentId);
  if (!tenant) throw new Error('Tenant record not found.');

  const payments = db.rent_payments
    .filter((p) => p.tenant_id === tenantId && p.apartment_id === apartmentId)
    .sort((a, b) => b.due_date.localeCompare(a.due_date));

  const maintenance = db.maintenance_requests
    .filter((m) => m.tenant_id === tenantId && m.apartment_id === apartmentId)
    .sort((a, b) => b.request_date.localeCompare(a.request_date));

  return { tenant, payments, maintenance };
}

export function localSubmitTenantUpiPayment(params: {
  paymentId: string;
  tenantId: string;
  apartmentId: string;
  paymentMethod: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  notes?: string;
}): RentPayment {
  const db = readDb();
  const idx = db.rent_payments.findIndex(
    (p) =>
      p.id === params.paymentId &&
      p.tenant_id === params.tenantId &&
      p.apartment_id === params.apartmentId
  );
  if (idx === -1) throw new Error('Rent invoice not found.');

  db.rent_payments[idx] = {
    ...db.rent_payments[idx],
    status: 'Paid',
    payment_date: todayISO(),
    payment_method: params.paymentMethod,
    razorpay_order_id: params.razorpayOrderId,
    razorpay_payment_id: params.razorpayPaymentId,
    notes: params.notes || 'Paid via GPay / UPI',
  };
  writeDb(db);
  return db.rent_payments[idx];
}

export function localCreateMaintenanceRequest(params: {
  apartmentId: string;
  tenantId: string;
  title: string;
  category: string;
  priority: MaintenancePriority;
  description: string;
}): MaintenanceRequest {
  const db = readDb();
  const created: MaintenanceRequest = {
    id: makeId('mnt'),
    apartment_id: params.apartmentId,
    tenant_id: params.tenantId,
    title: params.title.trim(),
    category: params.category.trim(),
    priority: params.priority,
    description: params.description.trim(),
    status: 'Open',
    resolution_notes: null,
    request_date: todayISO(),
  };
  db.maintenance_requests.push(created);
  writeDb(db);
  return created;
}
