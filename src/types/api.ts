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
  total_subscription_revenue?: string | number;
}

export interface PlatformTenantDetail {
  id: string;
  name: string;
  slug: string;
  status: TenantStatus;
  created_at: string;
  updated_at?: string;
  timezone: string | null;
  currency: string | null;
  property_count: number;
  bed_count: number;
  resident_count: number;
}

export type SaasSubscriptionStatus =
  | 'TRIAL'
  | 'ACTIVE'
  | 'PAST_DUE'
  | 'GRACE_PERIOD'
  | 'RESTRICTED'
  | 'SUSPENDED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface PlatformSubscriptionItem {
  id: string;
  tenant_id: string;
  plan_id: string;
  status: SaasSubscriptionStatus;
  starts_at: string;
  ends_at: string | null;
  created_at: string;
  tenant_name: string;
  tenant_slug: string;
  plan_code: string;
  plan_name: string;
}

export interface PlatformSubscriptionInvoice {
  id: string;
  tenant_id: string;
  subscription_id: string;
  invoice_no: string;
  period_start: string;
  period_end: string;
  amount: string | number;
  status: string;
}

export interface PlatformUserItem {
  id: string;
  user_id: string;
  is_root: boolean;
  status: 'ACTIVE' | 'DISABLED' | string;
  created_at: string;
  email: string;
  full_name: string | null;
  roles: string[];
}

export interface PlatformSettingItem {
  key: string;
  value: Record<string, unknown>;
  updated_at: string;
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

// Phase 2-6: Reports & Announcements
export interface ReportsOverview {
  total_properties: number;
  total_beds: number;
  occupied_beds: number;
  total_collected: string | number;
  total_outstanding: string | number;
  total_approved_expenses: string | number;
  open_complaints: number;
}

export interface AnnouncementItem {
  id: string;
  tenant_id: string;
  property_id: string | null;
  title: string;
  body: string;
  published_at: string | null;
}

// Residents, Bookings, Allocations, Checkout
export type ResidentStatus =
  | 'ENQUIRY'
  | 'BOOKED'
  | 'ACTIVE'
  | 'NOTICE'
  | 'CHECKOUT_PENDING'
  | 'CHECKED_OUT'
  | 'ARCHIVED';

export interface ResidentItem {
  id: string;
  property_id: string;
  full_name: string;
  phone: string;
  email: string | null;
  occupation: string | null;
  employer_or_college: string | null;
  status: ResidentStatus;
  created_at: string;
  bed_id: string | null;
  bed_number: string | null;
  room_number: string | null;
}

export interface CreateResidentPayload {
  propertyId: string;
  fullName: string;
  phone: string;
  email?: string;
  dateOfBirth?: string;
  guardianName?: string;
  guardianPhone?: string;
  occupation?: string;
  employerOrCollege?: string;
}

export interface BookingItem {
  id: string;
  property_id: string;
  resident_id: string;
  bed_id: string;
  expected_check_in: string;
  expected_check_out: string | null;
  status: string;
  created_at: string;
  resident_name?: string;
  room_number?: string | null;
  bed_number?: string;
}

export interface CreateBookingPayload {
  propertyId: string;
  residentId: string;
  bedId: string;
  expectedCheckIn: string;
  expectedCheckOut?: string;
}

export interface AllocateBedPayload {
  propertyId: string;
  residentId: string;
  bedId: string;
  bookingId?: string;
  startDate: string;
  endDate?: string;
  status: 'HELD' | 'ACTIVE';
  holdExpiresAt?: string;
}

export interface AllocationItem {
  id: string;
  property_id: string;
  resident_id: string;
  bed_id: string;
  booking_id?: string | null;
  room_number?: string | null;
  bed_number?: string | null;
  resident_name?: string | null;
  resident_phone?: string | null;
  start_date: string;
  end_date: string | null;
  status: string;
  created_at?: string;
}

export interface CheckoutSummaryResponse {
  residentId: string;
  status: string;
  damageCharges: number;
  depositBalanceAfterDamage?: number;
  refundedAmount?: number;
  [key: string]: unknown;
}

// Finance
export interface FeeTypeItem {
  id: string;
  code: string;
  name: string;
}

export type FeeFrequency = 'ONE_TIME' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

export interface FeePlanItem {
  id: string;
  property_id: string;
  fee_type_id: string;
  name: string;
  amount: string | number;
  frequency: FeeFrequency;
}

export interface InvoiceItemInput {
  feeTypeId: string;
  description: string;
  quantity: number;
  unitRate: number;
  amount: number;
}

export interface InvoiceItem {
  id: string;
  property_id: string;
  billing_scope: 'RESIDENT' | 'ROOM';
  resident_id: string | null;
  room_id: string | null;
  resident_name?: string | null;
  room_number?: string | null;
  invoice_no: string;
  billing_key: string | null;
  issue_date: string;
  due_date: string;
  total_amount: string | number;
  outstanding: string | number;
  status: string;
  created_at: string;
}

export interface CreateInvoicePayload {
  propertyId: string;
  billingScope: 'RESIDENT' | 'ROOM';
  residentId?: string;
  roomId?: string;
  invoiceNo: string;
  billingKey?: string;
  periodStart?: string;
  periodEnd?: string;
  issueDate: string;
  dueDate: string;
  items: InvoiceItemInput[];
}

export type PaymentMethod = 'GATEWAY' | 'CASH' | 'UPI' | 'BANK' | 'CHEQUE';

export interface PaymentResponse {
  id: string;
  property_id: string;
  resident_id: string;
  resident_name?: string | null;
  resident_phone?: string | null;
  amount: string | number;
  method: PaymentMethod;
  gateway?: string | null;
  gateway_payment_id?: string | null;
  status: string;
  idempotency_key: string;
  paid_at: string;
}

export interface DepositAccountResponse {
  id?: string;
  resident_id?: string;
  required_amount?: string | number;
  collected_amount?: string | number;
  deducted_amount?: string | number;
  refunded_amount?: string | number;
  balance?: string | number;
  transactions?: Array<{
    id: string;
    txn_type: 'COLLECT' | 'DEDUCT' | 'REFUND';
    amount: string | number;
    note: string | null;
    created_at: string;
  }>;
  [key: string]: unknown;
}

// Expenses & Vendors
export interface VendorItem {
  id: string;
  name: string;
  phone: string | null;
}

export interface ExpenseCategoryItem {
  id: string;
  name: string;
}

export interface ExpenseItem {
  id: string;
  property_id: string;
  category_id: string;
  vendor_id: string | null;
  amount: string | number;
  expense_date: string;
  description: string | null;
  approval_status: 'PENDING' | 'APPROVED' | 'REJECTED';
  submitted_by: string;
  approved_by: string | null;
  category_name?: string;
  vendor_name?: string | null;
}

// Operations
export type ComplaintStatus =
  | 'CREATED'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REOPENED'
  | 'REJECTED';

export type ComplaintPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface ComplaintItem {
  id: string;
  property_id: string;
  resident_id: string | null;
  room_id: string | null;
  resident_name?: string | null;
  room_number?: string | null;
  category: string;
  title: string;
  description: string | null;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  created_at: string;
}

export type GatePassStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXITED'
  | 'RETURNED'
  | 'CANCELLED';

export interface GatePassItem {
  id: string;
  property_id: string;
  resident_id: string;
  resident_name?: string;
  reason: string;
  exit_at: string;
  expected_return_at: string;
  returned_at?: string | null;
  status: GatePassStatus;
}

export interface AssetItem {
  id: string;
  property_id: string;
  room_id: string | null;
  category_id: string;
  category_name?: string;
  asset_code: string;
  name: string;
  purchase_cost: string | number | null;
  status?: string;
}

export type MealType = 'BREAKFAST' | 'LUNCH' | 'SNACKS' | 'DINNER';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LEAVE';

export interface StaffEmployeeItem {
  id: string;
  employee_code: string;
  full_name: string;
  phone: string | null;
  monthly_salary: string | number | null;
  designation_id?: string | null;
  designation_name?: string | null;
  membership_id?: string | null;
  joined_on?: string | null;
  status?: string;
}

// Metadata & New Modules (90-endpoint release)
export interface LabeledOption {
  value: string;
  label: string;
}

export interface MetadataOptions {
  propertyTypes: LabeledOption[];
  propertyStatuses: string[];
  roomStatuses: string[];
  bedStatuses: string[];
  residentStatuses: string[];
  bookingStatuses: string[];
  allocationStatuses: string[];
  billingScopes: LabeledOption[];
  feeFrequencies: string[];
  paymentMethods: string[];
  depositTxnTypes: string[];
  complaintCategories: string[];
  complaintPriorities: string[];
  complaintStatuses: string[];
  gatePassStatuses: string[];
  laundryStatuses: string[];
  housekeepingStatuses: string[];
  mealTypes: string[];
  stockTxnTypes: string[];
  attendanceStatuses: string[];
  meterTypes: string[];
  electricitySplitModes: string[];
  subscriptionStatuses: string[];
  notificationChannels: string[];
}

export interface AttachmentItem {
  id: string;
  file_name?: string;
  storage_key?: string;
  mime_type?: string;
  size_bytes?: number;
}

export interface ResidentDocumentItem {
  id: string;
  resident_id: string;
  document_type: string;
  masked_number: string | null;
  attachment_id: string;
  verified_at: string | null;
  verified_by: string | null;
  created_at: string;
}

export interface ResidentAgreementItem {
  id: string;
  resident_id: string;
  version: number;
  start_date: string;
  end_date: string | null;
  attachment_id: string | null;
  created_at: string;
}

export interface DesignationItem {
  id: string;
  name: string;
}

export interface RoleAssignmentItem {
  id: string;
  membership_id: string;
  role_id: string;
  property_id: string | null;
  role_name?: string;
  member_name?: string;
  member_email?: string;
  property_name?: string | null;
  created_at: string;
}

export interface HousekeepingTaskItem {
  id: string;
  property_id: string;
  room_id: string | null;
  task_name: string;
  scheduled_at: string;
  status: string;
  assigned_to: string | null;
}

export interface LaundryRequestItem {
  id: string;
  property_id: string;
  resident_id: string;
  items: unknown;
  charge: string | number | null;
  status: string;
  created_at: string;
  resident_name?: string;
}

export interface KitchenItem {
  id: string;
  property_id: string;
  name: string;
  unit: string;
  current_stock?: string | number;
  balance?: string | number;
}

export interface AssetCategoryItem {
  id: string;
  name: string;
}

export interface AssetRepairItem {
  id: string;
  property_id: string;
  asset_id: string;
  description: string;
  estimate: string | number | null;
  status: string;
  created_at: string;
  asset_name?: string;
}

export interface UtilityMeterItem {
  id: string;
  property_id: string;
  room_id: string | null;
  room_number?: string | null;
  meter_type: string;
  meter_number: string;
  installed_on: string;
}

export interface UtilityRateItem {
  id: string;
  property_id: string;
  effective_month: string;
  rate_per_unit: string | number;
  created_at?: string;
}

export interface UtilityMeterReadingItem {
  id: string;
  property_id: string;
  meter_id: string;
  meter_number?: string;
  room_id?: string | null;
  billing_month: string;
  previous_reading: string | number;
  current_reading: string | number;
  units_consumed?: string | number;
  created_at?: string;
}

export interface ElectricityBillItem {
  id: string;
  property_id: string;
  room_id: string | null;
  room_number?: string | null;
  reading_id?: string | null;
  split_mode: string;
  units_snapshot: string | number;
  rate_snapshot: string | number;
  total_amount: string | number;
  due_date?: string | null;
  created_at: string;
}

export interface TenantAuditLog {
  id: string;
  tenant_id?: string;
  property_id: string | null;
  actor_id: string | null;
  action: string;
  resource_type: string;
  resource_id?: string | null;
  old_values?: unknown;
  new_values?: unknown;
  created_at: string;
}

export interface StaffAttendanceItem {
  id: string;
  employee_id: string;
  employee_code?: string;
  full_name?: string;
  work_date: string;
  status: AttendanceStatus;
}

export interface MessMenuItem {
  id: string;
  property_id: string;
  menu_date: string;
  meal: string;
  items: string;
}

export interface VisitorLogItem {
  id: string;
  property_id: string;
  resident_id: string;
  visitor_name?: string;
  name?: string;
  visitor_phone?: string | null;
  phone?: string | null;
  purpose: string | null;
  entry_at: string;
  exit_at?: string | null;
  resident_name?: string;
}

export interface LeaveRequestItem {
  id: string;
  employee_id: string;
  from_date: string;
  to_date: string;
  reason: string | null;
  status: string;
  full_name?: string;
  employee_code?: string;
}

export interface ApprovalWorkflowItem {
  id: string;
  entity_type: string;
  min_amount: string | number;
  created_at?: string;
}

export interface ApprovalRequestItem {
  id: string;
  workflow_id: string;
  entity_type: string;
  entity_id: string;
  status: string;
  requested_by?: string;
  requested_by_name?: string | null;
  min_amount?: string | number | null;
  decided_by?: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  title?: string;
  message?: string;
  body?: string;
  channel?: string;
  status: string;
  read_at?: string | null;
  created_at: string;
}

export interface PlatformPermissionItem {
  id: string;
  permission_key: string;
}

export interface PlatformRoleItem {
  id: string;
  name: string;
  permissions: string[];
}

export type TenantModuleKey =
  | 'dashboard'
  | 'properties'
  | 'residents'
  | 'finance'
  | 'expenses'
  | 'complaints'
  | 'gatePass'
  | 'visitors'
  | 'assets'
  | 'utilities'
  | 'mess'
  | 'laundry'
  | 'housekeeping'
  | 'staff'
  | 'approvals'
  | 'reports';

export type TenantModulesMap = Record<string, boolean>;

export interface TenantContextResponse {
  tenant: TenantProfile | null;
  isOwner: boolean;
  permissions: string[];
  enabledModules: TenantModulesMap;
  properties: PropertyItem[];
}

export interface PlatformEndpointHealth {
  method: string;
  path: string;
  status: 'up' | 'down' | string;
  latencyMs?: number;
}

export interface PlatformModuleHealth {
  module: string;
  status: 'up' | 'down' | string;
  latencyMs: number;
  endpointsCount: number;
  endpoints: PlatformEndpointHealth[];
}

export interface PlatformHealthResponse {
  overallStatus: 'up' | 'degraded' | string;
  checkedAt?: string;
  totalModules: number;
  downModulesCount: number;
  downModules: string[];
  uptimeSeconds: number;
  modules: PlatformModuleHealth[];
}
