export type UserRole = 'owner' | 'tenant';

export type PaymentStatus = 'Pending' | 'Overdue' | 'Paid';

export type MaintenancePriority = 'Low' | 'Medium' | 'High';

export type MaintenanceStatus = 'Open' | 'In Progress' | 'Resolved';

export interface Apartment {
  id: string;
  name: string;
  apartment_code: string;
  address: string;
  city: string;
  owner_name: string;
  owner_email: string;
  owner_phone: string;
  created_at?: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  apartment_id: string;
  flat_number: string | null;
  created_at?: string;
}

export interface Tenant {
  id: string;
  apartment_id: string;
  profile_id: string | null;
  tenant_name: string;
  tenant_email: string;
  tenant_phone: string;
  flat_number: string;
  monthly_rent: number;
  lease_start_date: string;
  is_active: boolean;
  created_at?: string;
}

export interface RentPayment {
  id: string;
  apartment_id: string;
  tenant_id: string;
  rent_month: string;
  amount: number;
  due_date: string;
  payment_date: string | null;
  status: PaymentStatus;
  payment_method: string | null;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  notes: string | null;
  created_at?: string;
  tenant?: Pick<Tenant, 'id' | 'tenant_name' | 'flat_number' | 'tenant_email' | 'tenant_phone'>;
}

export interface MaintenanceRequest {
  id: string;
  apartment_id: string;
  tenant_id: string;
  title: string;
  description: string;
  category: string;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  resolution_notes: string | null;
  request_date: string;
  created_at?: string;
  tenant?: Pick<Tenant, 'id' | 'tenant_name' | 'flat_number' | 'tenant_phone'>;
}

export interface AppSession {
  role: UserRole;
  isDemo: boolean;
  apartment: Apartment;
  profile: Profile;
  tenant?: Tenant;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
