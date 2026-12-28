export interface ApiResponse<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T | null;
  errors: unknown;
}

export interface UserProfile {
  id: string;
  email: string | null;
  phone: string | null;
  status: string;
  full_name: string | null;
  avatar_key: string | null;
}

export interface Membership {
  tenant_id: string;
  is_owner: boolean;
  status: string;
}

export interface PlatformUser {
  id: string;
  is_root: boolean;
  status: string;
}

export interface MeResponse {
  user: UserProfile | null;
  memberships: Membership[];
  platformUser: PlatformUser | null;
}

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string | null;
    phone: string | null;
    isPlatformUser: boolean;
    isRoot: boolean;
  };
}

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  phone?: string;
  fullName: string;
  password: string;
}

// Platform types
export interface PlatformDashboard {
  total_tenants: number;
  active_tenants: number;
  total_properties: number;
  total_beds: number;
  total_residents: number;
}

export type TenantStatus = 'CREATED' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
export type PlanCode = 'STARTER' | 'GROWTH' | 'BUSINESS' | 'ENTERPRISE';

export interface PlatformTenant {
  id: string;
  name: string;
  slug: string;
  status: TenantStatus;
  created_at: string;
  plan_code: PlanCode | string | null;
  subscription_status: string | null;
  property_count: number;
}

export interface CreateTenantPayload {
  name: string;
  slug: string;
  ownerEmail: string;
  ownerFullName: string;
  ownerPhone?: string;
  ownerPassword: string;
  planCode: PlanCode;
  subscriptionStatus: 'TRIAL' | 'ACTIVE';
  reason: string;
}

export interface UpdateTenantStatusPayload {
  status: TenantStatus;
  reason: string;
}

export interface PlanFeature {
  featureKey: string;
  enabled: boolean;
  limitValue: string | number | null;
}

export interface SubscriptionPlan {
  id: string;
  code: PlanCode | string;
  name: string;
  monthly_price: string | number | null;
  currency: string | null;
  is_active: boolean;
  features: PlanFeature[];
}

export interface PlatformAuditLog {
  id: string;
  platform_user_id: string;
  tenant_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  reason: string | null;
  request_id: string | null;
  ip: string | null;
  created_at: string;
}

// Tenant / Organization types
export interface TenantProfile {
  id: string;
  name: string;
  slug: string;
  status: TenantStatus;
  created_at?: string;
  updated_at?: string;
}

export interface TenantSettings {
  tenant_id: string;
  timezone: string;
  currency: string;
  agreement_required: boolean;
  settings: Record<string, unknown> | null;
  updated_at?: string;
}

export interface TenantSubscription {
  id: string;
  status: string;
  starts_at: string;
  ends_at: string | null;
  plan_code: string;
  plan_name: string;
  monthly_price: string | number | null;
  currency: string | null;
}

export interface TenantSubscriptionResponse {
  subscription: TenantSubscription | null;
  usage: {
    properties_used: number;
    beds_used: number;
    members_used: number;
  };
}

export interface TenantMember {
  membership_id: string;
  user_id: string;
  is_owner: boolean;
  status: string;
  created_at: string;
  email: string | null;
  phone: string | null;
  full_name: string | null;
}

// RBAC types
export interface PermissionItem {
  id: string;
  permission_key: string;
  module: string;
  description: string | null;
}

export interface RoleItem {
  id: string;
  name: string;
  is_system_role: boolean;
  permissions: string[];
}

export interface AssignRolePayload {
  membershipId: string;
  roleId: string;
  propertyId?: string | null;
}

// Property, Building, Floor, Room, Bed types
export type PropertyType =
  | 'BOYS_PG'
  | 'GIRLS_PG'
  | 'COLIVING'
  | 'HOSTEL'
  | 'RENTAL_FLAT'
  | 'STUDENT'
  | 'PROFESSIONAL';

export interface PropertyItem {
  id: string;
  code: string;
  name: string;
  property_type: PropertyType;
  address: string;
  city: string;
  state: string;
  pincode: string;
  contact_phone: string | null;
  bed_capacity_limit: number | null;
  status: string;
  created_at: string;
}

export interface CreatePropertyPayload {
  code: string;
  name: string;
  propertyType: PropertyType;
  address: string;
  city: string;
  state: string;
  pincode: string;
  contactPhone?: string;
  bedCapacityLimit?: number;
}

export interface BuildingItem {
  id: string;
  property_id: string;
  name: string;
}

export interface FloorItem {
  id: string;
  property_id: string;
  building_id: string;
  floor_number: number;
}

export interface RoomItem {
  id: string;
  property_id: string;
  building_id: string;
  floor_id: string;
  room_number: string;
  category: string | null;
  sharing_capacity: number;
  base_rent: string | number;
  is_ac: boolean;
  has_attached_bath: boolean;
  status: string;
  building_name?: string;
  floor_number?: number;
}

export interface CreateRoomPayload {
  buildingId: string;
  floorId: string;
  roomNumber: string;
  category?: string;
  sharingCapacity: number;
  baseRent: number;
  isAc?: boolean;
  hasAttachedBath?: boolean;
}

export interface BedItem {
  id: string;
  property_id: string;
  room_id: string;
  bed_number: string;
  status: string;
  room_number?: string;
  is_occupied?: boolean;
}
