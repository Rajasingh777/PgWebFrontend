-- StaySphere schema v1.1 (PostgreSQL 16). Run 001 then 002, as the migration owner.
-- tenant_id = organization. Money numeric(12,2). Times timestamptz (UTC); business dates are Asia/Kolkata.
BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS citext;

-- ============ IDENTITY (global) ============
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email citext UNIQUE,
  phone varchar(16) UNIQUE,
  password_hash text,
  status varchar(20) NOT NULL DEFAULT 'INVITED' CHECK (status IN ('INVITED','ACTIVE','LOCKED','DISABLED')),
  email_verified_at timestamptz,
  phone_verified_at timestamptz,
  mfa_enabled boolean NOT NULL DEFAULT false,
  failed_login_count int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (email IS NOT NULL OR phone IS NOT NULL)
);
CREATE TABLE user_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id),
  full_name varchar(150) NOT NULL,
  avatar_key text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  family_id uuid NOT NULL,
  refresh_token_hash text NOT NULL UNIQUE,
  device_info jsonb,
  ip inet,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ PLATFORM ============
CREATE TABLE platform_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id),
  is_root boolean NOT NULL DEFAULT false,
  status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','DISABLED')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_root ON platform_users (is_root) WHERE is_root;
CREATE TABLE platform_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(80) NOT NULL UNIQUE);
CREATE TABLE platform_permissions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), permission_key varchar(120) NOT NULL UNIQUE);
CREATE TABLE platform_role_permissions (
  role_id uuid NOT NULL REFERENCES platform_roles(id),
  permission_id uuid NOT NULL REFERENCES platform_permissions(id),
  PRIMARY KEY (role_id, permission_id)
);
CREATE TABLE platform_user_roles (
  platform_user_id uuid NOT NULL REFERENCES platform_users(id),
  role_id uuid NOT NULL REFERENCES platform_roles(id),
  PRIMARY KEY (platform_user_id, role_id)
);
CREATE TABLE platform_settings (key varchar(100) PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(150) NOT NULL,
  slug citext NOT NULL UNIQUE,
  status varchar(20) NOT NULL DEFAULT 'CREATED' CHECK (status IN ('CREATED','ACTIVE','SUSPENDED','CANCELLED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE platform_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform_user_id uuid NOT NULL REFERENCES platform_users(id),
  tenant_id uuid REFERENCES tenants(id),
  action varchar(120) NOT NULL,           -- reads bhi log honge
  resource_type varchar(80),
  resource_id uuid,
  reason text NOT NULL CHECK (length(trim(reason)) > 0),
  request_id varchar(80) NOT NULL,
  ip inet,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ SUBSCRIPTION ============
CREATE TABLE subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(40) NOT NULL UNIQUE,
  name varchar(80) NOT NULL,
  monthly_price numeric(12,2) CHECK (monthly_price >= 0),   -- NULL = custom
  currency char(3) NOT NULL DEFAULT 'INR',
  is_active boolean NOT NULL DEFAULT true
);
CREATE TABLE plan_features (
  plan_id uuid NOT NULL REFERENCES subscription_plans(id),
  feature_key varchar(80) NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  limit_value bigint CHECK (limit_value >= 0),
  PRIMARY KEY (plan_id, feature_key)
);
CREATE TABLE subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  plan_id uuid NOT NULL REFERENCES subscription_plans(id),
  status varchar(20) NOT NULL CHECK (status IN ('TRIAL','ACTIVE','PAST_DUE','GRACE_PERIOD','RESTRICTED','SUSPENDED','CANCELLED','EXPIRED')),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  CHECK (ends_at IS NULL OR ends_at > starts_at)
);
CREATE UNIQUE INDEX one_live_subscription ON subscriptions (tenant_id) WHERE status NOT IN ('CANCELLED','EXPIRED');
CREATE TABLE subscription_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  subscription_id uuid NOT NULL, feature_key varchar(80) NOT NULL, quantity int NOT NULL CHECK (quantity > 0),
  unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  FOREIGN KEY (tenant_id, subscription_id) REFERENCES subscriptions(tenant_id, id)
);
CREATE TABLE subscription_usage (
  tenant_id uuid NOT NULL REFERENCES tenants(id), usage_key varchar(80) NOT NULL,
  usage_count bigint NOT NULL DEFAULT 0 CHECK (usage_count >= 0), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, usage_key)
);
CREATE TABLE subscription_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  subscription_id uuid NOT NULL, invoice_no varchar(40) NOT NULL UNIQUE,
  period_start date NOT NULL, period_end date NOT NULL, amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  currency char(3) NOT NULL DEFAULT 'INR', status varchar(20) NOT NULL CHECK (status IN ('ISSUED','PAID','VOID')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (subscription_id, period_start),
  FOREIGN KEY (tenant_id, subscription_id) REFERENCES subscriptions(tenant_id, id),
  CHECK (period_end >= period_start)
);
CREATE TABLE subscription_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  subscription_invoice_id uuid NOT NULL, gateway varchar(20) NOT NULL, gateway_payment_id varchar(120) NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0), status varchar(20) NOT NULL CHECK (status IN ('PENDING','SUCCESS','FAILED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gateway, gateway_payment_id),
  FOREIGN KEY (tenant_id, subscription_invoice_id) REFERENCES subscription_invoices(tenant_id, id)
);
CREATE TABLE subscription_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  subscription_id uuid NOT NULL, event_type varchar(60) NOT NULL, payload jsonb, created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, subscription_id) REFERENCES subscriptions(tenant_id, id)
);

-- ============ PROPERTY ============
CREATE TABLE tenant_settings (
  tenant_id uuid PRIMARY KEY REFERENCES tenants(id),
  timezone varchar(60) NOT NULL DEFAULT 'Asia/Kolkata', currency char(3) NOT NULL DEFAULT 'INR',
  agreement_required boolean NOT NULL DEFAULT false, settings jsonb NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  code varchar(30) NOT NULL, name varchar(150) NOT NULL,
  property_type varchar(30) NOT NULL CHECK (property_type IN ('BOYS_PG','GIRLS_PG','COLIVING','HOSTEL','RENTAL_FLAT','STUDENT','PROFESSIONAL')),
  address text NOT NULL, city varchar(80) NOT NULL, state varchar(80) NOT NULL, pincode varchar(10) NOT NULL,
  contact_phone varchar(16), bed_capacity_limit int CHECK (bed_capacity_limit >= 0),
  status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE','ARCHIVED')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz,
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, code)
);
CREATE TABLE property_settings (
  tenant_id uuid NOT NULL, property_id uuid NOT NULL, setting_key varchar(100) NOT NULL, setting_value jsonb NOT NULL,
  PRIMARY KEY (property_id, setting_key),
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id)
);
CREATE TABLE buildings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL, name varchar(80) NOT NULL,
  UNIQUE (tenant_id, property_id, id), UNIQUE (property_id, name),
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id)
);
CREATE TABLE floors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  building_id uuid NOT NULL, floor_number smallint NOT NULL,
  UNIQUE (tenant_id, property_id, building_id, id), UNIQUE (building_id, floor_number),
  FOREIGN KEY (tenant_id, property_id, building_id) REFERENCES buildings(tenant_id, property_id, id)
);
CREATE TABLE rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  building_id uuid NOT NULL, floor_id uuid NOT NULL, room_number varchar(20) NOT NULL,
  category varchar(60), sharing_capacity smallint NOT NULL CHECK (sharing_capacity BETWEEN 1 AND 50),
  base_rent numeric(12,2) NOT NULL DEFAULT 0 CHECK (base_rent >= 0),
  is_ac boolean NOT NULL DEFAULT false, has_attached_bath boolean NOT NULL DEFAULT false,
  status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','MAINTENANCE','RETIRED')),
  UNIQUE (tenant_id, property_id, id), UNIQUE (floor_id, room_number),
  FOREIGN KEY (tenant_id, property_id, building_id, floor_id) REFERENCES floors(tenant_id, property_id, building_id, id)
);
CREATE TABLE beds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  room_id uuid NOT NULL, bed_number varchar(20) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','BLOCKED','MAINTENANCE','RETIRED')),
  UNIQUE (tenant_id, property_id, id), UNIQUE (room_id, bed_number),
  FOREIGN KEY (tenant_id, property_id, room_id) REFERENCES rooms(tenant_id, property_id, id)
);

-- ============ ACCESS ============
CREATE TABLE tenant_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  user_id uuid NOT NULL REFERENCES users(id), is_owner boolean NOT NULL DEFAULT false,
  status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('INVITED','ACTIVE','REVOKED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, user_id)
);
CREATE TABLE tenant_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  email citext, phone varchar(16), token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL,
  accepted_at timestamptz, invited_by uuid REFERENCES users(id), CHECK (email IS NOT NULL OR phone IS NOT NULL)
);
CREATE TABLE designations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  name varchar(80) NOT NULL, UNIQUE (tenant_id, id), UNIQUE (tenant_id, name)
);
CREATE TABLE roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  name varchar(80) NOT NULL, is_system_role boolean NOT NULL DEFAULT false,
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, name)
);
CREATE TABLE permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  permission_key varchar(120) NOT NULL UNIQUE CHECK (permission_key ~ '^[a-z_]+(\.[a-z_]+){1,2}$'),
  module varchar(60) NOT NULL, description text
);
CREATE TABLE role_permissions (
  tenant_id uuid NOT NULL, role_id uuid NOT NULL, permission_id uuid NOT NULL REFERENCES permissions(id),
  PRIMARY KEY (role_id, permission_id),
  FOREIGN KEY (tenant_id, role_id) REFERENCES roles(tenant_id, id) ON DELETE CASCADE
);
CREATE TABLE user_role_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL,
  membership_id uuid NOT NULL, role_id uuid NOT NULL,
  property_id uuid,                                   -- NULL = poora tenant
  granted_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (membership_id, role_id, property_id),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES tenant_memberships(tenant_id, id),
  FOREIGN KEY (tenant_id, role_id) REFERENCES roles(tenant_id, id),
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id)
);

-- ============ STAFF ============
CREATE TABLE employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  membership_id uuid, designation_id uuid, employee_code varchar(30) NOT NULL, full_name varchar(150) NOT NULL,
  phone varchar(16), joined_on date, left_on date, monthly_salary numeric(12,2) CHECK (monthly_salary >= 0),
  status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','ON_LEAVE','EXITED')),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, employee_code),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES tenant_memberships(tenant_id, id),
  FOREIGN KEY (tenant_id, designation_id) REFERENCES designations(tenant_id, id)
);
CREATE TABLE attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, employee_id uuid NOT NULL,
  work_date date NOT NULL, check_in timestamptz, check_out timestamptz,
  status varchar(20) NOT NULL CHECK (status IN ('PRESENT','ABSENT','HALF_DAY','LEAVE')),
  UNIQUE (employee_id, work_date), CHECK (check_out IS NULL OR check_out >= check_in),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES employees(tenant_id, id)
);
CREATE TABLE leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, employee_id uuid NOT NULL,
  from_date date NOT NULL, to_date date NOT NULL, reason text,
  status varchar(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  CHECK (to_date >= from_date), FOREIGN KEY (tenant_id, employee_id) REFERENCES employees(tenant_id, id)
);

-- ============ FILES ============
CREATE TABLE attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  storage_key text NOT NULL UNIQUE, file_name varchar(255) NOT NULL, mime_type varchar(100) NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  scan_status varchar(20) NOT NULL DEFAULT 'PENDING' CHECK (scan_status IN ('PENDING','CLEAN','INFECTED')),
  uploaded_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (tenant_id, id)
);

-- ============ RESIDENT, BOOKING, ALLOCATION ============
CREATE TABLE residents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), property_id uuid NOT NULL,
  user_id uuid REFERENCES users(id),                   -- login optional
  full_name varchar(150) NOT NULL, phone varchar(16) NOT NULL, email citext, date_of_birth date,
  guardian_name varchar(150), guardian_phone varchar(16), occupation varchar(80), employer_or_college varchar(150),
  status varchar(20) NOT NULL DEFAULT 'ENQUIRY' CHECK (status IN ('ENQUIRY','BOOKED','ACTIVE','NOTICE','CHECKOUT_PENDING','CHECKED_OUT','ARCHIVED')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz,
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id)
);
CREATE TABLE resident_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, resident_id uuid NOT NULL,
  document_type varchar(40) NOT NULL, masked_number varchar(30), attachment_id uuid NOT NULL,
  verified_at timestamptz, verified_by uuid REFERENCES users(id),
  FOREIGN KEY (tenant_id, resident_id) REFERENCES residents(tenant_id, id),
  FOREIGN KEY (tenant_id, attachment_id) REFERENCES attachments(tenant_id, id)
);
CREATE TABLE resident_emergency_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, resident_id uuid NOT NULL,
  name varchar(150) NOT NULL, phone varchar(16) NOT NULL, relation varchar(40) NOT NULL,
  FOREIGN KEY (tenant_id, resident_id) REFERENCES residents(tenant_id, id)
);
CREATE TABLE resident_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  resident_id uuid NOT NULL, bed_id uuid NOT NULL, expected_check_in date NOT NULL, expected_check_out date,
  status varchar(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','CONFIRMED','CANCELLED','EXPIRED','CONVERTED')),
  created_at timestamptz NOT NULL DEFAULT now(), created_by uuid REFERENCES users(id),
  UNIQUE (tenant_id, property_id, id),
  CHECK (expected_check_out IS NULL OR expected_check_out > expected_check_in),
  FOREIGN KEY (tenant_id, property_id, resident_id) REFERENCES residents(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id, bed_id) REFERENCES beds(tenant_id, property_id, id)
);
-- Occupancy ka single source of truth. end_date exclusive.
CREATE TABLE bed_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  resident_id uuid NOT NULL, bed_id uuid NOT NULL, booking_id uuid,
  start_date date NOT NULL, end_date date,
  status varchar(20) NOT NULL CHECK (status IN ('HELD','ACTIVE','ENDED','CANCELLED')),
  hold_expires_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR end_date > start_date),
  CHECK (status <> 'HELD' OR hold_expires_at IS NOT NULL),
  CHECK (status <> 'ENDED' OR end_date IS NOT NULL),
  CONSTRAINT no_bed_overlap EXCLUDE USING gist (bed_id WITH =, daterange(start_date, end_date) WITH &&) WHERE (status <> 'CANCELLED'),
  CONSTRAINT no_resident_overlap EXCLUDE USING gist (resident_id WITH =, daterange(start_date, end_date) WITH &&) WHERE (status <> 'CANCELLED'),
  FOREIGN KEY (tenant_id, property_id, resident_id) REFERENCES residents(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id, bed_id) REFERENCES beds(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id, booking_id) REFERENCES resident_bookings(tenant_id, property_id, id)
);
CREATE TABLE resident_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, resident_id uuid NOT NULL,
  version int NOT NULL DEFAULT 1, start_date date NOT NULL, end_date date, signed_at timestamptz, attachment_id uuid,
  status varchar(20) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','SIGNED','EXPIRED','TERMINATED')),
  UNIQUE (resident_id, version), CHECK (status <> 'SIGNED' OR (signed_at IS NOT NULL AND attachment_id IS NOT NULL)),
  FOREIGN KEY (tenant_id, resident_id) REFERENCES residents(tenant_id, id),
  FOREIGN KEY (tenant_id, attachment_id) REFERENCES attachments(tenant_id, id)
);
CREATE TABLE resident_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, resident_id uuid NOT NULL,
  old_status varchar(20), new_status varchar(20) NOT NULL, changed_by uuid REFERENCES users(id),
  changed_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, resident_id) REFERENCES residents(tenant_id, id)
);

-- ============ FINANCE ============
CREATE TABLE fee_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  code varchar(30) NOT NULL, name varchar(80) NOT NULL, UNIQUE (tenant_id, id), UNIQUE (tenant_id, code)
);
CREATE TABLE fee_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  fee_type_id uuid NOT NULL, name varchar(100) NOT NULL, amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  frequency varchar(20) NOT NULL CHECK (frequency IN ('ONE_TIME','MONTHLY','QUARTERLY','YEARLY')),
  UNIQUE (tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id),
  FOREIGN KEY (tenant_id, fee_type_id) REFERENCES fee_types(tenant_id, id)
);
CREATE TABLE resident_fee_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  resident_id uuid NOT NULL, fee_plan_id uuid NOT NULL, override_amount numeric(12,2) CHECK (override_amount >= 0),
  effective_from date NOT NULL, effective_to date,
  CHECK (effective_to IS NULL OR effective_to > effective_from),
  CONSTRAINT no_fee_overlap EXCLUDE USING gist (resident_id WITH =, fee_plan_id WITH =, daterange(effective_from, effective_to) WITH &&),
  FOREIGN KEY (tenant_id, property_id, resident_id) REFERENCES residents(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id, fee_plan_id) REFERENCES fee_plans(tenant_id, property_id, id)
);
CREATE TABLE invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  billing_scope varchar(10) NOT NULL CHECK (billing_scope IN ('RESIDENT','ROOM')),
  resident_id uuid, room_id uuid, invoice_no varchar(40) NOT NULL, billing_key varchar(150),
  period_start date, period_end date, issue_date date, due_date date,
  currency char(3) NOT NULL DEFAULT 'INR', total_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  status varchar(10) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','ISSUED','VOID')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), created_by uuid REFERENCES users(id),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, property_id, id), UNIQUE (tenant_id, invoice_no), UNIQUE (tenant_id, billing_key),
  CHECK ((billing_scope = 'RESIDENT' AND resident_id IS NOT NULL) OR (billing_scope = 'ROOM' AND room_id IS NOT NULL AND resident_id IS NULL)),
  CHECK (status <> 'ISSUED' OR (issue_date IS NOT NULL AND due_date IS NOT NULL)),
  CHECK (period_end >= period_start),
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id),
  FOREIGN KEY (tenant_id, property_id, resident_id) REFERENCES residents(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id, room_id) REFERENCES rooms(tenant_id, property_id, id)
);
CREATE TABLE invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, invoice_id uuid NOT NULL,
  fee_type_id uuid NOT NULL, description varchar(255) NOT NULL,
  quantity numeric(12,4) NOT NULL DEFAULT 1 CHECK (quantity > 0), unit_rate numeric(12,4) NOT NULL,
  amount numeric(12,2) NOT NULL,                       -- discount line negative ho sakti hai
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES invoices(tenant_id, id),
  FOREIGN KEY (tenant_id, fee_type_id) REFERENCES fee_types(tenant_id, id)
);
CREATE TABLE payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL, resident_id uuid NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0), currency char(3) NOT NULL DEFAULT 'INR',
  method varchar(20) NOT NULL CHECK (method IN ('GATEWAY','CASH','UPI','BANK','CHEQUE')),
  gateway varchar(20), gateway_payment_id varchar(120), idempotency_key varchar(120) NOT NULL,
  status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SUCCESS','FAILED')),
  paid_at timestamptz, recorded_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, idempotency_key), UNIQUE (gateway, gateway_payment_id),
  CHECK (method <> 'GATEWAY' OR gateway IS NOT NULL),
  CHECK (status <> 'SUCCESS' OR (paid_at IS NOT NULL AND (method <> 'GATEWAY' OR gateway_payment_id IS NOT NULL))),
  FOREIGN KEY (tenant_id, property_id, resident_id) REFERENCES residents(tenant_id, property_id, id)
);
CREATE TABLE payment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, payment_id uuid NOT NULL, invoice_id uuid NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount <> 0),   -- negative = reversal
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, payment_id) REFERENCES payments(tenant_id, id),
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES invoices(tenant_id, id)
);
CREATE TABLE refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, payment_id uuid NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0), reason text NOT NULL, idempotency_key varchar(120) NOT NULL,
  gateway_refund_id varchar(120), status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SUCCESS','FAILED')),
  approved_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, idempotency_key),
  FOREIGN KEY (tenant_id, payment_id) REFERENCES payments(tenant_id, id)
);
CREATE TABLE credit_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, invoice_id uuid NOT NULL,
  note_no varchar(40) NOT NULL, amount numeric(12,2) NOT NULL CHECK (amount > 0), reason text NOT NULL,
  created_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, note_no), FOREIGN KEY (tenant_id, invoice_id) REFERENCES invoices(tenant_id, id)
);
CREATE TABLE deposit_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, resident_id uuid NOT NULL,
  required_amount numeric(12,2) NOT NULL CHECK (required_amount >= 0),
  UNIQUE (tenant_id, id), UNIQUE (resident_id),
  FOREIGN KEY (tenant_id, resident_id) REFERENCES residents(tenant_id, id)
);
CREATE TABLE deposit_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, deposit_account_id uuid NOT NULL,
  txn_type varchar(10) NOT NULL CHECK (txn_type IN ('COLLECT','DEDUCT','REFUND')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0), note text, idempotency_key varchar(120) NOT NULL,
  created_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, idempotency_key),
  FOREIGN KEY (tenant_id, deposit_account_id) REFERENCES deposit_accounts(tenant_id, id)
);
CREATE TABLE financial_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  entry_date date NOT NULL, account varchar(40) NOT NULL, debit numeric(12,2) NOT NULL DEFAULT 0, credit numeric(12,2) NOT NULL DEFAULT 0,
  currency char(3) NOT NULL DEFAULT 'INR', source_type varchar(30) NOT NULL, source_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, source_type, source_id, account),
  CHECK (debit >= 0 AND credit >= 0 AND (debit = 0) <> (credit = 0)),
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id)
);

-- ============ ELECTRICITY / UTILITIES ============
CREATE TABLE electricity_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  effective_month date NOT NULL CHECK (extract(day FROM effective_month) = 1),
  rate_per_unit numeric(12,4) NOT NULL CHECK (rate_per_unit >= 0),
  UNIQUE (property_id, effective_month), FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id)
);
CREATE TABLE utility_meters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL, room_id uuid,
  meter_type varchar(12) NOT NULL CHECK (meter_type IN ('ELECTRICITY','WATER')), meter_number varchar(50) NOT NULL,
  installed_on date NOT NULL, removed_on date,
  UNIQUE (tenant_id, property_id, id), UNIQUE (property_id, meter_type, meter_number),
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id),
  FOREIGN KEY (tenant_id, property_id, room_id) REFERENCES rooms(tenant_id, property_id, id)
);
CREATE TABLE meter_readings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL, meter_id uuid NOT NULL,
  billing_month date NOT NULL CHECK (extract(day FROM billing_month) = 1),
  previous_reading numeric(12,4) NOT NULL CHECK (previous_reading >= 0), current_reading numeric(12,4) NOT NULL,
  units numeric(12,4) GENERATED ALWAYS AS (current_reading - previous_reading) STORED,
  read_by uuid REFERENCES users(id), read_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, property_id, id), UNIQUE (meter_id, billing_month), CHECK (current_reading >= previous_reading),
  FOREIGN KEY (tenant_id, property_id, meter_id) REFERENCES utility_meters(tenant_id, property_id, id)
);
-- Ek reading ka ek hi bill. ROOM_INVOICE = poore room ka ek invoice; RESIDENT_SHARES = residents mein baant.
CREATE TABLE electricity_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL, room_id uuid NOT NULL,
  reading_id uuid NOT NULL UNIQUE, split_mode varchar(20) NOT NULL CHECK (split_mode IN ('ROOM_INVOICE','RESIDENT_SHARES')),
  units_snapshot numeric(12,4) NOT NULL CHECK (units_snapshot >= 0), rate_snapshot numeric(12,4) NOT NULL CHECK (rate_snapshot >= 0),
  total_amount numeric(12,2) NOT NULL CHECK (total_amount >= 0), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, property_id, id),
  CHECK (total_amount = round(units_snapshot * rate_snapshot, 2)),
  FOREIGN KEY (tenant_id, property_id, room_id) REFERENCES rooms(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id, reading_id) REFERENCES meter_readings(tenant_id, property_id, id)
);
CREATE TABLE electricity_bill_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  bill_id uuid NOT NULL, resident_id uuid, invoice_id uuid NOT NULL,   -- resident_id NULL = room invoice
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  UNIQUE NULLS NOT DISTINCT (bill_id, resident_id),
  FOREIGN KEY (tenant_id, property_id, bill_id) REFERENCES electricity_bills(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id, resident_id) REFERENCES residents(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id, invoice_id) REFERENCES invoices(tenant_id, property_id, id)
);

-- ============ OPERATIONS ============
CREATE TABLE vendors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  name varchar(150) NOT NULL, phone varchar(16), UNIQUE (tenant_id, id)
);
CREATE TABLE asset_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  name varchar(80) NOT NULL, UNIQUE (tenant_id, id), UNIQUE (tenant_id, name)
);
CREATE TABLE assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL, room_id uuid,
  category_id uuid NOT NULL, vendor_id uuid, asset_code varchar(40) NOT NULL, name varchar(120) NOT NULL,
  serial_number varchar(80), purchased_on date, purchase_cost numeric(12,2) CHECK (purchase_cost >= 0), warranty_until date,
  status varchar(20) NOT NULL DEFAULT 'IN_USE' CHECK (status IN ('IN_USE','REPAIR','SPARE','DISPOSED')),
  UNIQUE (tenant_id, property_id, id), UNIQUE (tenant_id, asset_code),
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id),
  FOREIGN KEY (tenant_id, property_id, room_id) REFERENCES rooms(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, category_id) REFERENCES asset_categories(tenant_id, id),
  FOREIGN KEY (tenant_id, vendor_id) REFERENCES vendors(tenant_id, id)
);
CREATE TABLE asset_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, asset_id uuid NOT NULL,
  from_property_id uuid NOT NULL, to_property_id uuid NOT NULL, moved_at timestamptz NOT NULL DEFAULT now(), moved_by uuid REFERENCES users(id),
  asset_snapshot jsonb,
  FOREIGN KEY (tenant_id, from_property_id) REFERENCES properties(tenant_id, id),
  FOREIGN KEY (tenant_id, to_property_id) REFERENCES properties(tenant_id, id)
);
CREATE TABLE complaints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  resident_id uuid, room_id uuid, category varchar(30) NOT NULL, title varchar(200) NOT NULL, description text,
  priority varchar(10) NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW','MEDIUM','HIGH','URGENT')),
  status varchar(20) NOT NULL DEFAULT 'CREATED' CHECK (status IN ('CREATED','ASSIGNED','ACCEPTED','IN_PROGRESS','RESOLVED','CLOSED','REOPENED','REJECTED')),
  sla_due_at timestamptz, rating smallint CHECK (rating BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id),
  FOREIGN KEY (tenant_id, property_id, resident_id) REFERENCES residents(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id, room_id) REFERENCES rooms(tenant_id, property_id, id)
);
CREATE TABLE complaint_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, complaint_id uuid NOT NULL,
  employee_id uuid NOT NULL, assigned_by uuid REFERENCES users(id), assigned_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, complaint_id) REFERENCES complaints(tenant_id, id),
  FOREIGN KEY (tenant_id, employee_id) REFERENCES employees(tenant_id, id)
);
CREATE TABLE complaint_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, complaint_id uuid NOT NULL,
  author_id uuid NOT NULL REFERENCES users(id), old_status varchar(20), new_status varchar(20), body text NOT NULL,
  is_internal boolean NOT NULL DEFAULT false, attachment_id uuid, created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, complaint_id) REFERENCES complaints(tenant_id, id),
  FOREIGN KEY (tenant_id, attachment_id) REFERENCES attachments(tenant_id, id)
);
CREATE TABLE asset_repairs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL, asset_id uuid NOT NULL,
  complaint_id uuid, technician_id uuid, vendor_id uuid, description text NOT NULL,
  estimate numeric(12,2) CHECK (estimate >= 0), parts_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (parts_cost >= 0),
  labour_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (labour_cost >= 0),
  status varchar(20) NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED','APPROVED','REJECTED','IN_PROGRESS','COMPLETED')),
  completed_at timestamptz, UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, property_id, asset_id) REFERENCES assets(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id, complaint_id) REFERENCES complaints(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, technician_id) REFERENCES employees(tenant_id, id),
  FOREIGN KEY (tenant_id, vendor_id) REFERENCES vendors(tenant_id, id)
);
CREATE TABLE expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  name varchar(80) NOT NULL, UNIQUE (tenant_id, id), UNIQUE (tenant_id, name)
);
CREATE TABLE expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  category_id uuid NOT NULL, vendor_id uuid, asset_repair_id uuid, amount numeric(12,2) NOT NULL CHECK (amount > 0),
  expense_date date NOT NULL, description text, attachment_id uuid,
  approval_status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING','APPROVED','REJECTED')),
  submitted_by uuid NOT NULL REFERENCES users(id), approved_by uuid REFERENCES users(id), approved_at timestamptz,
  UNIQUE (tenant_id, id),
  CHECK (approval_status = 'PENDING' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)),
  CHECK (approved_by <> submitted_by),
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id),
  FOREIGN KEY (tenant_id, category_id) REFERENCES expense_categories(tenant_id, id),
  FOREIGN KEY (tenant_id, vendor_id) REFERENCES vendors(tenant_id, id),
  FOREIGN KEY (tenant_id, asset_repair_id) REFERENCES asset_repairs(tenant_id, id),
  FOREIGN KEY (tenant_id, attachment_id) REFERENCES attachments(tenant_id, id)
);
CREATE TABLE vendor_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, expense_id uuid NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0), paid_on date NOT NULL, reference varchar(120),
  idempotency_key varchar(120) NOT NULL, UNIQUE (tenant_id, idempotency_key),
  FOREIGN KEY (tenant_id, expense_id) REFERENCES expenses(tenant_id, id)
);
CREATE TABLE gate_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL, resident_id uuid NOT NULL,
  reason text NOT NULL, exit_at timestamptz NOT NULL, expected_return_at timestamptz NOT NULL, returned_at timestamptz,
  status varchar(20) NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED','APPROVED','REJECTED','EXITED','RETURNED','CANCELLED')),
  approved_by uuid REFERENCES users(id), verified_by uuid REFERENCES users(id),
  CHECK (expected_return_at > exit_at),
  FOREIGN KEY (tenant_id, property_id, resident_id) REFERENCES residents(tenant_id, property_id, id)
);
CREATE TABLE visitors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  name varchar(150) NOT NULL, phone varchar(16), UNIQUE (tenant_id, id)
);
CREATE TABLE visitor_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  visitor_id uuid NOT NULL, resident_id uuid NOT NULL, purpose varchar(200),
  entry_at timestamptz NOT NULL, exit_at timestamptz, verified_by uuid REFERENCES users(id),
  CHECK (exit_at IS NULL OR exit_at >= entry_at),
  FOREIGN KEY (tenant_id, visitor_id) REFERENCES visitors(tenant_id, id),
  FOREIGN KEY (tenant_id, property_id, resident_id) REFERENCES residents(tenant_id, property_id, id)
);

-- ============ LAUNDRY, KITCHEN/MESS, HOUSEKEEPING ============
CREATE TABLE laundry_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL, resident_id uuid NOT NULL,
  items jsonb NOT NULL, charge numeric(12,2) NOT NULL DEFAULT 0 CHECK (charge >= 0), assigned_to uuid,
  status varchar(20) NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED','PICKED','WASHING','READY','DELIVERED','CANCELLED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, property_id, resident_id) REFERENCES residents(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, assigned_to) REFERENCES employees(tenant_id, id)
);
CREATE TABLE kitchen_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  name varchar(100) NOT NULL, unit varchar(20) NOT NULL,
  stock_balance numeric(12,4) NOT NULL DEFAULT 0 CHECK (stock_balance >= 0),
  UNIQUE (tenant_id, property_id, id), UNIQUE (property_id, name),
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id)
);
CREATE TABLE stock_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL, item_id uuid NOT NULL,
  txn_type varchar(12) NOT NULL CHECK (txn_type IN ('PURCHASE','CONSUMPTION','WASTAGE','ADJUSTMENT')),
  quantity numeric(12,4) NOT NULL CHECK (quantity <> 0),   -- in = +, out = -
  vendor_id uuid, unit_cost numeric(12,4) CHECK (unit_cost >= 0), note text, created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((txn_type = 'PURCHASE' AND quantity > 0) OR (txn_type IN ('CONSUMPTION','WASTAGE') AND quantity < 0) OR txn_type = 'ADJUSTMENT'),
  FOREIGN KEY (tenant_id, property_id, item_id) REFERENCES kitchen_items(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, vendor_id) REFERENCES vendors(tenant_id, id)
);
CREATE TABLE mess_menus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL,
  menu_date date NOT NULL, meal varchar(10) NOT NULL CHECK (meal IN ('BREAKFAST','LUNCH','SNACKS','DINNER')), items text NOT NULL,
  UNIQUE (tenant_id, property_id, id), UNIQUE (property_id, menu_date, meal),
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id)
);
CREATE TABLE meal_attendance (
  tenant_id uuid NOT NULL, property_id uuid NOT NULL, menu_id uuid NOT NULL, resident_id uuid NOT NULL,
  attended boolean NOT NULL, feedback text, PRIMARY KEY (menu_id, resident_id),
  FOREIGN KEY (tenant_id, property_id, menu_id) REFERENCES mess_menus(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, property_id, resident_id) REFERENCES residents(tenant_id, property_id, id)
);
CREATE TABLE housekeeping_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, property_id uuid NOT NULL, room_id uuid,
  task_name varchar(150) NOT NULL, scheduled_at timestamptz NOT NULL, assigned_to uuid,
  status varchar(15) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','IN_PROGRESS','DONE','SKIPPED')),
  completed_at timestamptz, remarks text,
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id),
  FOREIGN KEY (tenant_id, property_id, room_id) REFERENCES rooms(tenant_id, property_id, id),
  FOREIGN KEY (tenant_id, assigned_to) REFERENCES employees(tenant_id, id)
);

-- ============ COMMUNICATION & SYSTEM ============
CREATE TABLE notification_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  code varchar(60) NOT NULL, channel varchar(10) NOT NULL CHECK (channel IN ('PUSH','EMAIL','SMS','WHATSAPP')), body text NOT NULL,
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, code, channel)
);
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, user_id uuid REFERENCES users(id), template_id uuid,
  payload jsonb NOT NULL, status varchar(10) NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED','SENT','FAILED','READ')),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (tenant_id, template_id) REFERENCES notification_templates(tenant_id, id)
);
CREATE TABLE notification_preferences (
  tenant_id uuid NOT NULL REFERENCES tenants(id), user_id uuid NOT NULL REFERENCES users(id),
  channel varchar(10) NOT NULL, enabled boolean NOT NULL, consented_at timestamptz,
  PRIMARY KEY (tenant_id, user_id, channel)
);
CREATE TABLE announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), property_id uuid,
  title varchar(200) NOT NULL, body text NOT NULL, published_at timestamptz,
  FOREIGN KEY (tenant_id, property_id) REFERENCES properties(tenant_id, id)
);
CREATE TABLE approval_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  entity_type varchar(40) NOT NULL, min_amount numeric(12,2) NOT NULL DEFAULT 0, is_active boolean NOT NULL DEFAULT true,
  UNIQUE (tenant_id, id), UNIQUE (tenant_id, entity_type, min_amount)
);
CREATE TABLE approval_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, workflow_id uuid NOT NULL,
  step_no smallint NOT NULL CHECK (step_no > 0), role_id uuid NOT NULL,
  UNIQUE (workflow_id, step_no),
  FOREIGN KEY (tenant_id, workflow_id) REFERENCES approval_workflows(tenant_id, id),
  FOREIGN KEY (tenant_id, role_id) REFERENCES roles(tenant_id, id)
);
CREATE TABLE approval_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, workflow_id uuid NOT NULL,
  entity_type varchar(40) NOT NULL, entity_id uuid NOT NULL, current_step smallint NOT NULL DEFAULT 1,
  status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  decisions jsonb NOT NULL DEFAULT '[]', requested_by uuid NOT NULL REFERENCES users(id),
  FOREIGN KEY (tenant_id, workflow_id) REFERENCES approval_workflows(tenant_id, id)
);
CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id), property_id uuid,
  actor_id uuid REFERENCES users(id), action varchar(120) NOT NULL, resource_type varchar(80) NOT NULL, resource_id uuid,
  old_values jsonb, new_values jsonb, request_id varchar(80) NOT NULL, ip inet, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), gateway varchar(20) NOT NULL, event_id varchar(150) NOT NULL,
  payload jsonb NOT NULL, signature_verified boolean NOT NULL, processed_at timestamptz, error text,
  received_at timestamptz NOT NULL DEFAULT now(), UNIQUE (gateway, event_id)
);
CREATE TABLE background_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES tenants(id),
  job_type varchar(60) NOT NULL, dedupe_key varchar(150) NOT NULL, status varchar(10) NOT NULL DEFAULT 'QUEUED',
  attempts int NOT NULL DEFAULT 0, error text, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (tenant_id, dedupe_key)
);
COMMIT;
