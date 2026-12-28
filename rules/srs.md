# StaySphere
## Software Requirements Specification (SRS) & Technical Architecture

**Document Version:** 1.0  
**Product Type:** Multi-Tenant PG, Hostel & Rental Management SaaS  
**Initial Market:** India – Noida, Greater Noida, Gurgaon and Delhi NCR  
**Architecture:** Multi-tenant Modular Monolith  
**Subscription Model:** Organization-Based  
**Status:** Initial Product Architecture Baseline

---

# PART 1 – PRODUCT DEFINITION

## 1.1 Product Vision

StaySphere is a centralized accommodation management platform that enables individual PG owners and multi-property accommodation businesses to manage their entire business through one unified system.

The platform will provide:

- Organization and property management.
- Hierarchical user and role management.
- Room, bed and resident management.
- Bookings and accommodation allocation.
- Rent, fees and payment management.
- Security deposits and checkout settlement.
- Gate passes and visitor management.
- Complaints and maintenance management.
- Asset and inventory management.
- Operational expenses and vendor management.
- Staff and attendance management.
- Mess, food and utility management.
- Subscription and SaaS billing.
- Property-wise and organization-wide analytics.

The product must be configurable, scalable, secure and suitable for real-world commercial operations.

## 1.2 Target Customers

### Customer Type A – Individual PG Owner

Example:

- An individual owns Royal PG, Sector 62, Noida.
- Creates an organization called Royal Living.
- Adds one property.
- Creates an administrator.
- Assigns a property manager.
- Manages residents, rooms, fees and expenses.

### Customer Type B – Multi-PG Business

Example:

- Urban Stay manages 12 properties.
- All 12 properties belong to one organization.
- One organization owner controls the business.
- Regional managers manage assigned properties.
- Property managers manage individual PGs.
- Accountants can access financial information across authorized properties.

Both customers must use the same product architecture.

## 1.3 Core Design Principles

1. One platform, multiple organizations.
2. Complete tenant data isolation.
3. One organization can own multiple properties.
4. Organization-level subscription.
5. Custom roles instead of hardcoded designations.
6. Backend-enforced authorization.
7. Property-level data access.
8. Auditable financial transactions.
9. Configurable business rules.
10. API-first application architecture.
11. Mobile-friendly operational workflows.
12. Extensible module architecture.

---

# PART 2 – USER HIERARCHY & ACCESS CONTROL

## 2.1 Hierarchical Structure

```text
STAYSPHERE PLATFORM
       |
       |
ROOT PLATFORM OWNER
       |
       |---- Platform Configuration
       |---- Tenant Management
       |---- Subscription Management
       |---- Global Module Management
       |---- Platform Analytics
       |
       +------------------------------+
       |                              |
   ORGANIZATION A                 ORGANIZATION B
       |                              |
   ORGANIZATION OWNER             ORGANIZATION OWNER
       |                              |
   CUSTOM ROLES                    CUSTOM ROLES
       |                              |
   ADMIN / SUPERVISOR              ADMIN / SUPERVISOR
       |                              |
   PROPERTY MANAGERS                PROPERTY MANAGERS
       |                              |
   EMPLOYEES                        EMPLOYEES
       |                              |
   RESIDENTS                        RESIDENTS
```

## 2.2 Level 0 – Root Platform Owner

There must be one logical Root Platform Owner identity.

This user controls the entire StaySphere SaaS platform.

### Permissions

- View all organizations.
- Create organizations.
- Activate and suspend organizations.
- Manage subscription plans.
- Configure subscription pricing.
- Manage global modules.
- Enable and disable platform features.
- Manage platform branding.
- View subscription revenue.
- View platform-level analytics.
- Manage support escalation.
- View security and audit logs.
- Manage system-wide configurations.

### Important restrictions

- Root Platform Owner is not an organization employee.
- Root account must not be assigned to ordinary PG operations.
- Tenant data must not be accessible through normal tenant APIs.
- Any exceptional customer-data access must be temporary, explicitly authorized and audited.
- Root credentials must have MFA and protected recovery procedures.

The logical root authority can remain singular while emergency recovery credentials are securely separated.

## 2.3 Level 1 – Organization Owner

The organization owner is the highest authority within a customer organization.

### Permissions

- Manage organization profile.
- Create and manage properties.
- View organization subscription.
- Assign organization-level users.
- Create custom roles.
- Assign permissions.
- Manage property managers.
- Access organization-wide reports.
- Configure approval workflows.
- Manage organization settings.
- Configure property-specific rules.

An organization owner must not access another organization's information.

## 2.4 Level 2 – Custom Admin and Supervisory Roles

The organization owner can create multiple administrative roles.

Examples:

- General Administrator.
- Regional Manager.
- Senior Operations Manager.
- Finance Administrator.
- Property Supervisor.
- Security Supervisor.
- Maintenance Supervisor.

These roles must not be hardcoded into the application.

## 2.5 Designation and Role Separation

Designation represents the employee's job title.

Role defines application permissions.

Example:

| Employee | Designation | Role |
|---|---|---|
| Rahul | General Manager | Operations Admin |
| Amit | Accountant | Finance Manager |
| Neha | Warden | Resident Manager |
| Karan | Receptionist | Front Desk |
| Suresh | Technician | Maintenance Staff |

One employee can have multiple roles or role assignments with different property scopes, if permitted by the organization.

## 2.6 Level 3 – Employees

Employees can include:

- Managers.
- Wardens.
- Receptionists.
- Security personnel.
- Accountants.
- Maintenance technicians.
- Housekeeping staff.
- Kitchen staff.

Their access must depend on assigned roles, permissions and properties.

## 2.7 Level 4 – Residents

Residents can:

- View their room and bed.
- View fee statements.
- Pay outstanding dues.
- Download receipts.
- Request gate passes.
- Register visitors where allowed.
- Raise complaints.
- View complaint status.
- View mess menus.
- View announcements.
- Manage personal information.

Residents must never access another resident's private information.

---

# PART 3 – RBAC AND PERMISSION ENGINE

## 3.1 Permission Architecture

Use a combination of:

- Role-Based Access Control (RBAC).
- Attribute-Based Access Control (ABAC) where necessary.
- Resource-level authorization.
- Tenant and property scoping.

### Permission format

```text
module.resource.action
```

Examples:

```text
dashboard.view

property.view
property.create
property.update
property.archive

room.view
room.create
room.update
room.assign
room.transfer

resident.view
resident.create
resident.update
resident.checkout

fee.view
fee.create
fee.collect
fee.refund
fee.approve

complaint.view
complaint.create
complaint.assign
complaint.resolve
complaint.close

asset.view
asset.create
asset.update
asset.repair

expense.view
expense.create
expense.approve
expense.export

role.view
role.create
role.update
role.assign
```

## 3.2 Permission Dimensions

Every authorization decision must evaluate:

1. Authenticated user.
2. Organization membership.
3. Assigned role.
4. Module permission.
5. Requested action.
6. Property assignment.
7. Resource ownership.
8. Relevant approval restrictions.

Example:

A Property Manager can have:

```text
resident.view
resident.create
resident.update
room.view
room.assign
complaint.view
complaint.assign
```

But cannot:

```text
subscription.update
role.delete
payment.refund
expense.approve
```

## 3.3 Permission Delegation

An administrator can delegate only permissions that they are authorized to grant.

Rules:

- A user cannot grant a permission they do not possess.
- A user cannot assign a role with higher authority than their delegation scope.
- Organization owner controls the maximum delegation boundary.
- Property managers cannot assign themselves additional properties.
- Role changes must generate audit records.
- Revoked permissions must become effective immediately for subsequent authorization checks.

## 3.4 Role Inheritance

Role inheritance may be supported, but should not be assumed automatically.

If a role inherits another role:

- Inherited permissions must be visible.
- Denied permissions must be explicitly resolved.
- Circular inheritance must be rejected.
- The resulting effective permissions must be calculated deterministically.

For the first release, simple permission aggregation is preferable to complex hierarchical inheritance.

## 3.5 Dynamic Module Visibility

The frontend receives an authorized navigation configuration.

The backend remains the source of truth.

Example:

```json
{
  "user": {
    "name": "Rahul",
    "designation": "Property Manager"
  },
  "permissions": [
    "dashboard.view",
    "resident.view",
    "resident.create",
    "room.view",
    "complaint.view",
    "complaint.assign"
  ],
  "properties": [
    {
      "id": "property_001",
      "name": "Royal PG Sector 62"
    }
  ]
}
```

The frontend builds the sidebar dynamically.

Hiding a module does not replace API authorization.

---

# PART 4 – MULTI-TENANT ARCHITECTURE

## 4.1 Tenant Definition

A tenant represents one customer organization.

A tenant can have one or multiple properties.

```text
Tenant
  |
  +-- Organization Profile
  |
  +-- Subscription
  |
  +-- Memberships
  |
  +-- Properties
       |
       +-- Building
       +-- Floor
       +-- Room
       +-- Bed
       +-- Residents
       +-- Staff
       +-- Assets
       +-- Expenses
```

## 4.2 Tenant Isolation

Use a shared PostgreSQL database initially.

Every tenant-owned business record must be associated with a tenant.

Recommended fields:

```text
id
tenant_id
property_id
created_at
updated_at
created_by
updated_by
deleted_at
```

Not every table requires `property_id`, but all relevant tenant-owned records must have tenant ownership.

## 4.3 Isolation Rules

- Tenant A cannot access Tenant B.
- Tenant A cannot update Tenant B.
- Tenant A cannot delete Tenant B records.
- A property manager can access only assigned properties.
- Organization owners can access all properties within their organization.
- Root administration uses separate platform-level authorization.
- File access must validate tenant and property ownership.

Implement PostgreSQL Row Level Security as an additional safeguard, not as a replacement for application authorization.

All tenant-scoped database operations must use trusted tenant context established by the backend.

## 4.4 Organization Subscription Model

Subscription belongs to the organization.

Example:

```text
Organization: Urban Stay

Subscription: Business

Property Limit: 10
Bed Limit: 500
Staff Limit: 100

Current Usage:
Properties: 8
Beds: 420
Staff: 65

Subscription Status: Active
Billing Cycle: Monthly
```

When the organization adds a property, the system checks its remaining subscription limits.

## 4.5 Subscription Usage Allocation

The organization owner can distribute available capacity among properties.

Example:

```text
Total Organization Bed Limit: 500

Property A: 100
Property B: 150
Property C: 100
Property D: 150
```

Property-level limits must not exceed the organization-level plan limits.

Capacity allocation and current occupied beds are separate concepts.

---

# PART 5 – FUNCTIONAL REQUIREMENTS

## MODULE 1 – PLATFORM ADMINISTRATION

### Features

- Root dashboard.
- Organization registration.
- Organization activation.
- Organization suspension.
- Subscription plan management.
- Global module management.
- Platform user management.
- Global settings.
- Branding configuration.
- Platform analytics.
- Customer support.
- Audit logs.

### Organization lifecycle

```text
Organization Registration
        |
        v
Organization Created
        |
        v
Plan Selection
        |
        v
Payment / Trial Activation
        |
        v
Organization Active
        |
        v
Renewal / Suspension / Cancellation
```

## MODULE 2 – ORGANIZATION MANAGEMENT

- Create organization.
- Edit organization profile.
- Upload organization logo.
- Add contact information.
- Add billing information.
- Add organization users.
- Configure organization roles.
- Manage properties.
- View subscription usage.
- View consolidated reports.
- Configure business policies.

## MODULE 3 – PROPERTY MANAGEMENT

Property information:

- Property name.
- Property code.
- Property type.
- Address.
- City.
- State.
- Pincode.
- Contact details.
- Property manager.
- Property images.
- Facilities.
- Operating status.
- Property policies.

Supported property types:

- Boys PG.
- Girls PG.
- Co-living.
- Hostel.
- Managed rental flats.
- Student accommodation.
- Working professionals' accommodation.

## MODULE 4 – BUILDING, FLOOR, ROOM AND BED

Hierarchy:

```text
Property
  |
  +-- Building
       |
       +-- Floor
            |
            +-- Room
                 |
                 +-- Bed
```

### Room features

- Room number.
- Floor.
- Building.
- Room category.
- Sharing capacity.
- Rent.
- AC / Non-AC.
- Attached bathroom.
- Furniture.
- Photographs.
- Availability status.

### Bed status

- Available.
- Reserved.
- Occupied.
- Blocked.
- Maintenance.

A bed must never have two simultaneous active allocations.

Allocation must be transactional to prevent concurrent bookings.

## MODULE 5 – BOOKING AND RESIDENT MANAGEMENT

### Resident onboarding

```text
Enquiry
  |
  v
Booking
  |
  v
Document Collection
  |
  v
Verification
  |
  v
Agreement
  |
  v
Payment
  |
  v
Bed Allocation
  |
  v
Active Resident
```

### Resident profile

- Personal information.
- Contact details.
- Emergency contact.
- Guardian details.
- Occupation.
- Employer / College.
- Identification documents.
- Agreement.
- Check-in date.
- Expected checkout.
- Room and bed.
- Fee configuration.
- Payment history.

### Resident lifecycle

- Enquiry.
- Booked.
- Active.
- Notice period.
- Checkout pending.
- Checked out.
- Archived.

Resident history must be retained according to the configured data retention policy.

## MODULE 6 – FEE AND PAYMENT MANAGEMENT

### Fee types

- Monthly rent.
- Security deposit.
- Electricity.
- Food.
- Laundry.
- Parking.
- Wi-Fi.
- Maintenance.
- Late fee.
- Other charges.

### Required features

- Resident-specific fee plans.
- Recurring invoices.
- Manual invoices.
- Partial payments.
- Advance payments.
- Payment reminders.
- Outstanding balances.
- Discounts.
- Refunds.
- Receipt generation.
- Payment reconciliation.
- Offline payment records.

### Financial integrity

Invoices must retain their original issued values.

Corrections must use adjustment or credit/debit records.

Payment entries must not be silently deleted.

Refunds must have separate transaction records.

Duplicate gateway callbacks must not generate duplicate payments.

All financial operations must be auditable.

## MODULE 7 – SECURITY DEPOSIT AND CHECKOUT

Checkout workflow:

```text
Checkout Request
      |
      v
Room Inspection
      |
      v
Pending Dues Verification
      |
      v
Electricity Settlement
      |
      v
Damage Assessment
      |
      v
Deposit Adjustment
      |
      v
Refund Approval
      |
      v
Final Settlement
```

The system must calculate:

- Original deposit.
- Pending rent.
- Electricity charges.
- Damage charges.
- Other outstanding charges.
- Refund amount.

Room and bed availability must be updated only after the configured checkout and allocation-release conditions are met.

## MODULE 8 – GATE PASS AND VISITOR MANAGEMENT

### Gate pass

- Request.
- Reason.
- Exit time.
- Expected return.
- Approval.
- Security verification.
- Return verification.
- Late-return notification.
- Pass history.

### Visitor management

- Visitor details.
- Resident details.
- Entry time.
- Exit time.
- Purpose.
- Verification status.
- Security employee.
- Visitor logs.

Support configurable rules for late-night entry, emergency exits and guardian approvals.

## MODULE 9 – COMPLAINT MANAGEMENT

Categories:

- Wi-Fi.
- Electricity.
- Plumbing.
- AC.
- Water.
- Furniture.
- Housekeeping.
- Laundry.
- Food.
- Security.
- Pest control.
- Other.

Workflow:

```text
Created
  |
  v
Assigned
  |
  v
Accepted
  |
  v
In Progress
  |
  v
Resolved
  |
  v
Resident Confirmation
  |
  v
Closed
```

Additional features:

- Priority.
- SLA.
- Attachments.
- Assignment.
- Escalation.
- Repair estimate.
- Resolution cost.
- Feedback.
- Reopening.
- Complete history.

## MODULE 10 – ASSET MANAGEMENT

Asset categories:

- AC.
- Beds.
- Mattresses.
- Furniture.
- CCTV.
- Routers.
- Washing machines.
- Refrigerators.
- RO systems.
- Inverters.
- Electrical equipment.

Asset records:

- Asset ID.
- Asset name.
- Serial number.
- Purchase date.
- Purchase cost.
- Vendor.
- Warranty.
- Property.
- Room/location.
- Current status.
- Repair history.
- Replacement history.

### Repair management

- Repair request.
- Technician assignment.
- Repair details.
- Parts cost.
- Labour cost.
- Invoice attachment.
- Payment details.
- Approval.
- Completion.

## MODULE 11 – EXPENSE AND VENDOR MANAGEMENT

Expense categories:

- Electricity.
- Water.
- Internet.
- Grocery.
- Salary.
- Security.
- Housekeeping.
- Repair.
- Rent.
- Gas.
- Furniture.
- Maintenance.

Features:

- Vendor registration.
- Expense recording.
- Expense approval.
- Recurring expenses.
- Vendor payments.
- Attachments.
- Monthly reports.
- Property comparison.

## MODULE 12 – STAFF MANAGEMENT

- Staff onboarding.
- Employee profile.
- Designation.
- Role.
- Property assignment.
- Attendance.
- Shift.
- Leave.
- Salary records.
- Documents.
- Employee status.
- Access revocation.

## MODULE 13 – MESS AND FOOD MANAGEMENT

- Daily menu.
- Weekly menu.
- Meal attendance.
- Meal subscriptions.
- Food charges.
- Grocery inventory.
- Kitchen expenses.
- Supplier management.
- Food feedback.
- Wastage tracking.

## MODULE 14 – UTILITIES AND FACILITIES

- Electricity meter.
- Water meter.
- Internet connection.
- Wi-Fi router.
- Generator.
- Inverter.
- Parking.
- Common facilities.
- Fire safety equipment.
- Utility billing.

Electricity billing models:

- Included in rent.
- Fixed charge.
- Per-unit.
- Room-wise.
- Bed-wise.
- Common-area allocation.

## MODULE 15 – NOTIFICATION MANAGEMENT

Channels:

- Push notifications.
- Email.
- SMS.
- WhatsApp.

Events:

- Invoice created.
- Payment received.
- Payment due.
- Complaint assigned.
- Complaint resolved.
- Gate pass approved.
- Visitor arrived.
- Agreement expiry.
- Subscription renewal.
- Staff announcement.

Notification preferences and consent must be configurable.

## MODULE 16 – REPORTS AND ANALYTICS

Organization reports:

- Total properties.
- Total beds.
- Occupancy.
- Monthly revenue.
- Outstanding dues.
- Monthly expenses.
- Property profitability.
- Complaint statistics.
- Asset repair costs.

Property reports:

- Resident list.
- Room occupancy.
- Bed availability.
- Rent collection.
- Expense report.
- Deposit report.
- Electricity report.
- Staff report.
- Visitor report.
- Complaint report.

All reports must respect the user's authorized organization and property scopes.

---

# PART 6 – DATABASE ARCHITECTURE

## 6.1 Database Technology

Primary database: PostgreSQL.

ORM: Prisma or Drizzle.

Primary identifier: UUID.

Time handling: UTC storage with Asia/Kolkata display and business-date calculations.

## 6.2 Core Database Entities

### Platform Domain

```text
platform_users
platform_settings
platform_roles
platform_permissions
platform_role_permissions
platform_audit_logs
```

### Organization Domain

```text
tenants
tenant_settings
tenant_memberships
tenant_invitations
tenant_audit_logs
```

### Property Domain

```text
properties
property_settings
buildings
floors
rooms
beds
```

### Identity and Access Domain

```text
users
user_profiles
designations
roles
permissions
role_permissions
user_role_assignments
user_property_assignments
```

### Resident Domain

```text
residents
resident_documents
resident_emergency_contacts
resident_agreements
resident_bookings
bed_allocations
resident_status_history
```

### Finance Domain

```text
fee_types
fee_plans
resident_fee_assignments
invoices
invoice_items
payments
payment_allocations
refunds
credit_notes
deposit_accounts
deposit_transactions
financial_ledger
```

### Operations Domain

```text
gate_passes
visitors
visitor_logs
complaints
complaint_assignments
complaint_comments
assets
asset_categories
asset_repairs
asset_transfers
expenses
expense_categories
vendors
vendor_payments
```

### Subscription Domain

```text
subscription_plans
plan_features
subscriptions
subscription_items
subscription_usage
subscription_invoices
subscription_payments
subscription_events
```

### Communication Domain

```text
notifications
notification_templates
announcements
notification_preferences
```

### System Domain

```text
audit_logs
attachments
approval_workflows
approval_requests
approval_steps
webhook_events
background_jobs
```

## 6.3 Important Relationships

```text
TENANTS
  |
  |--- TENANT_MEMBERSHIPS
  |        |
  |        +--- USERS
  |        +--- USER_ROLE_ASSIGNMENTS
  |        +--- ROLES
  |
  |--- PROPERTIES
  |        |
  |        +--- BUILDINGS
  |        |      |
  |        |      +--- FLOORS
  |        |             |
  |        |             +--- ROOMS
  |        |                    |
  |        |                    +--- BEDS
  |        |
  |        +--- RESIDENTS
  |        +--- EMPLOYEES
  |        +--- ASSETS
  |        +--- EXPENSES
  |
  +--- SUBSCRIPTIONS
```

## 6.4 Database Constraints

Mandatory constraints:

1. Unique organization slug.
2. Unique property code within an organization.
3. Unique room number within the configured building/floor scope.
4. Unique bed identifier within its room.
5. No duplicate active bed allocation.
6. No cross-tenant foreign key relationships.
7. Valid invoice-to-payment relationships.
8. Valid role-permission references.
9. Valid subscription-to-organization relationships.
10. Valid property assignments for membership roles.

For critical ownership relationships, use composite foreign keys involving `tenant_id` where practical.

Use transactions for room allocation, payment posting, deposit adjustment and approval workflows.

---

# PART 7 – BACKEND TECHNICAL ARCHITECTURE

## 7.1 Technology Stack

| Component | Technology |
|---|---|
| Admin web | Next.js + TypeScript |
| UI framework | Tailwind CSS + shadcn/ui |
| Mobile applications | Flutter |
| Backend | NestJS + TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| Cache | Redis |
| Background jobs | BullMQ |
| File storage | S3-compatible storage |
| Authentication | JWT + refresh token rotation |
| Payments | Razorpay / Cashfree |
| Notifications | FCM + SMS/WhatsApp providers |
| Monitoring | Sentry + OpenTelemetry |
| Infrastructure | Docker + managed cloud services |

## 7.2 Modular Backend Structure

```text
src/
  modules/
    auth/
    platform/
    tenants/
    subscriptions/
    memberships/
    users/
    roles/
    permissions/
    properties/
    buildings/
    rooms/
    residents/
    bookings/
    allocations/
    fees/
    invoices/
    payments/
    deposits/
    gate-passes/
    visitors/
    complaints/
    assets/
    expenses/
    vendors/
    employees/
    attendance/
    mess/
    utilities/
    notifications/
    reports/
    approvals/
    audit/

  common/
    guards/
    decorators/
    middleware/
    interceptors/
    filters/
    validators/

  database/
  integrations/
  configuration/
  infrastructure/
```

Each module should have:

- Controller.
- Service.
- Repository/data access.
- DTOs.
- Validators.
- Authorization rules.
- Tests.

Business logic must not be written directly inside controllers.

## 7.3 API Architecture

Base URL:

```text
/api/v1
```

Platform APIs:

```text
/platform/dashboard
/platform/tenants
/platform/subscription-plans
/platform/subscriptions
/platform/branding
/platform/audit-logs
```

Organization APIs:

```text
/tenant/profile
/tenant/members
/tenant/roles
/tenant/permissions
/tenant/subscription
/tenant/usage
```

Property APIs:

```text
/properties
/properties/:propertyId/buildings
/properties/:propertyId/rooms
/properties/:propertyId/beds
```

Resident APIs:

```text
/residents
/residents/:id
/residents/:id/documents
/residents/:id/allocations
/residents/:id/checkout
```

Finance APIs:

```text
/invoices
/invoices/:id
/payments
/payments/webhooks
/refunds
/deposits
/financial-ledger
```

Operations APIs:

```text
/gate-passes
/visitors
/complaints
/assets
/asset-repairs
/expenses
/vendors
```

## 7.4 API Standards

Every API must implement:

- Input validation.
- Authentication.
- Authorization.
- Tenant context.
- Property context.
- Consistent response format.
- Pagination.
- Filtering.
- Sorting.
- Error handling.
- Request tracing.

Standard response:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Records fetched successfully",
  "data": {},
  "errors": null
}
```

Use appropriate HTTP status codes.

Use idempotency keys for financial operations.

Maintain API versioning to support backward compatibility.

---

# PART 8 – SUBSCRIPTION ENGINE

## 8.1 Subscription Ownership

Every organization has its own subscription.

Individual PG owners and large accommodation companies follow the same subscription structure.

## 8.2 Subscription Plans

Initial configurable plans:

| Plan | Monthly price | Property limit | Bed limit |
|---|---:|---:|---:|
| Starter | ₹999 | 1 | 30 |
| Growth | ₹2,499 | 3 | 150 |
| Business | ₹4,999 | 10 | 500 |
| Enterprise | Custom | Custom | Custom |

These are proposed starting prices and must be validated commercially.

## 8.3 Feature Configuration

Each plan must define:

- Module availability.
- Property limit.
- Bed limit.
- Staff limit.
- Storage limit.
- Monthly API usage, if applicable.
- Advanced reporting.
- Custom roles.
- Approval workflows.
- Integrations.

Do not hardcode subscription plan conditions in individual controllers.

Use a centralized feature entitlement service.

## 8.4 Subscription States

```text
TRIAL
ACTIVE
PAST_DUE
GRACE_PERIOD
RESTRICTED
SUSPENDED
CANCELLED
EXPIRED
```

Transitions must be controlled by subscription business rules.

## 8.5 Subscription Restrictions

When subscription limits are exceeded:

- Prevent additional property creation.
- Prevent additional billable capacity.
- Show usage information.
- Provide upgrade options.

When a subscription expires:

- Preserve customer data.
- Restrict operations according to policy.
- Allow authorized billing and renewal actions.
- Do not immediately delete customer records.

---

# PART 9 – FRONTEND APPLICATION ARCHITECTURE

## 9.1 Admin Web Application

Separate navigation experiences based on user authority.

### Root Platform Dashboard

```text
Dashboard
Organizations
Platform Users
Subscription Plans
Subscriptions
Payments
Global Modules
Platform Branding
Support Tickets
Audit Logs
System Settings
```

### Organization Dashboard

```text
Dashboard
Properties
Residents
Employees
Roles & Permissions
Subscription
Organization Reports
Settings
```

### Property Management Dashboard

```text
Overview
Buildings
Floors
Rooms
Beds
Bookings
Residents
Fees
Payments
Gate Passes
Visitors
Complaints
Assets
Maintenance
Expenses
Vendors
Staff
Mess
Utilities
Reports
```

Menus must be generated from effective permissions and enabled feature entitlements.

## 9.2 Resident Mobile Application

```text
Home
My Accommodation
My Fees
Payments
Gate Pass
Visitors
Complaints
Mess
Announcements
Documents
Profile
Support
```

## 9.3 Staff Mobile Application

```text
Dashboard
Assigned Tasks
Complaints
Maintenance
Gate Pass Verification
Visitors
Attendance
Announcements
Profile
```

Staff app modules should be determined by their assigned roles.

---

# PART 10 – SECURITY ARCHITECTURE

## 10.1 Authentication

- Password hashing with Argon2id.
- Email/mobile verification.
- MFA for privileged accounts.
- Short-lived access tokens.
- Refresh token rotation.
- Session revocation.
- Device management.
- Login attempt protection.
- Secure password recovery.

## 10.2 Authorization

- Backend permission guards.
- Tenant isolation.
- Property-level authorization.
- Resource-level validation.
- Subscription entitlement checks.
- Approval checks.

## 10.3 Data Protection

- TLS encryption.
- Encryption at rest.
- Protected document storage.
- Signed download URLs.
- Sensitive data masking.
- Secure secrets management.
- Backup encryption.
- Access logging.
- Data retention policies.

## 10.4 Audit Logs

Record:

- User.
- Organization.
- Property.
- Action.
- Resource.
- Timestamp.
- Old values, where appropriate.
- New values, where appropriate.
- Request reference.

Financial and security audit records must be protected against ordinary user modification.

## 10.5 Privacy and Compliance

Design for applicable Indian data protection requirements, including the Digital Personal Data Protection framework and rules in force.

Support:

- Privacy notice.
- Consent management where required.
- Purpose limitation.
- Data access and correction workflows.
- Data retention.
- Data deletion where legally permitted.
- Grievance handling.
- Document access restrictions.

Obtain legal review before commercial launch.

---

# PART 11 – BUSINESS WORKFLOWS

## 11.1 Organization Onboarding

```text
Root Admin
    |
Create Organization
    |
Create Owner Account
    |
Select Subscription
    |
Activate Organization
    |
Owner Logs In
    |
Create First Property
    |
Create Roles
    |
Invite Employees
    |
Start Operations
```

## 11.2 Resident Booking

```text
Booking Enquiry
    |
Check Availability
    |
Reserve Bed
    |
Collect Documents
    |
Create Agreement
    |
Generate Invoice
    |
Record Payment
    |
Confirm Allocation
    |
Resident Activated
```

Booking and allocation must handle simultaneous requests safely.

## 11.3 Monthly Rent Collection

```text
Monthly Billing Job
    |
Generate Invoices
    |
Notify Residents
    |
Payment Received
    |
Verify Payment
    |
Update Ledger
    |
Generate Receipt
    |
Update Outstanding Balance
```

## 11.4 Complaint Resolution

```text
Resident Complaint
    |
Admin Notification
    |
Assign Technician
    |
Work Started
    |
Repair Completed
    |
Record Cost
    |
Resident Confirmation
    |
Close Complaint
```

## 11.5 Asset Repair

```text
Repair Request
    |
Asset Verification
    |
Estimate
    |
Approval
    |
Repair
    |
Bill Upload
    |
Expense Entry
    |
Asset History Updated
```

## 11.6 Checkout and Settlement

```text
Checkout Application
    |
Room Inspection
    |
Outstanding Fee Check
    |
Utility Settlement
    |
Damage Calculation
    |
Deposit Adjustment
    |
Approval
    |
Refund
    |
Allocation Closed
```

---

# PART 12 – EDGE CASES AND BUSINESS RULES

The following must be implemented and tested.

| Scenario | Expected behaviour |
|---|---|
| Two residents book same bed | Only one succeeds |
| Room capacity exceeded | Allocation rejected |
| Resident changes room | Historical allocation retained |
| Payment webhook repeated | Duplicate payment prevented |
| Payment received after invoice adjustment | Reconciliation workflow |
| Admin permission revoked | Next request rejected |
| Employee property transfer | Previous access revoked |
| Subscription expires | Controlled restriction |
| Room maintenance starts | New allocation blocked |
| Refund fails | Refund remains failed/pending |
| Complaint reopened | Original history preserved |
| Expense exceeds approval limit | Approval required |
| Admin changes rent | Existing invoices unchanged |
| Resident checks out with dues | Settlement required |
| Organization reaches bed limit | New capacity blocked |

## 12.1 Financial Business Rules

- Use decimal monetary types, not floating-point arithmetic.
- Store currency as an explicit currency code.
- Use immutable transaction records.
- Use adjustment entries.
- Use idempotent payment processing.
- Record gateway references.
- Reconcile gateway payments.
- Maintain deposit and rent balances separately.

## 12.2 Room Allocation Rules

- Only available beds can be allocated.
- Allocation must use a database transaction.
- Allocation must prevent concurrent double booking.
- Historical allocations cannot be overwritten.
- Room maintenance must block allocation as configured.
- Checkout must release the bed only after defined settlement conditions.

## 12.3 Approval Rules

Build a reusable approval engine.

Examples:

- Expenses above ₹5,000 require manager approval.
- Expenses above ₹20,000 require owner approval.
- Deposit refunds require finance approval.
- Room transfers may require property manager approval.

Approval thresholds must be configurable per organization.

---

# PART 13 – NON-FUNCTIONAL REQUIREMENTS

## 13.1 Performance

Initial targets:

- Normal API response: p95 under 500 ms, excluding external services.
- Dashboard loading: under 3 seconds under expected operating load.
- Paginated lists.
- Database query optimization.
- Indexed tenant and property fields.
- Background processing for long-running tasks.

These are target service objectives and must be validated through load testing.

## 13.2 Scalability

The system must support:

- Increasing tenant count.
- Increasing property count.
- Increasing resident records.
- Multiple concurrent administrators.
- High-volume payment notifications.
- Background jobs.
- Future service extraction.

## 13.3 Availability

Initial production objective:

- 99.9% monthly service availability target, subject to infrastructure and support arrangements.
- Automated monitoring.
- Backup procedures.
- Disaster recovery.
- Health checks.

## 13.4 Reliability

- Transactional database writes.
- Retry policies.
- Idempotency.
- Error monitoring.
- Queue failure handling.
- Webhook replay protection.
- Backup restoration tests.

## 13.5 Maintainability

- TypeScript strict mode.
- Consistent coding standards.
- Module-level ownership.
- API documentation.
- Automated tests.
- Database migration versioning.
- Code review.
- CI/CD.

---

# PART 14 – TESTING STRATEGY

## 14.1 Unit Tests

Test:

- Permission calculations.
- Rent calculations.
- Electricity calculations.
- Late fees.
- Deposit settlement.
- Subscription entitlements.
- Bed availability.
- Approval rules.

## 14.2 Integration Tests

Test:

- Tenant creation.
- Role assignment.
- Property access.
- Resident onboarding.
- Room allocation.
- Invoice creation.
- Payment webhook.
- Refund processing.
- Complaint assignment.
- Asset repair expense.

## 14.3 Security Tests

Mandatory scenarios:

- Tenant A attempting to access Tenant B.
- Property A manager accessing Property B.
- Employee assigning themselves admin rights.
- Resident accessing another resident's records.
- Unauthorized document download.
- Expired access token.
- Revoked permission.
- Unauthorized platform API access.

## 14.4 End-to-End Tests

Test the complete business journey:

```text
Root Admin
    |
Create Tenant
    |
Activate Subscription
    |
Owner Creates Property
    |
Owner Creates Custom Role
    |
Invite Manager
    |
Manager Creates Rooms
    |
Register Resident
    |
Allocate Bed
    |
Generate Invoice
    |
Collect Payment
    |
Raise Complaint
    |
Complete Repair
    |
Record Expense
    |
Generate Reports
```

## 14.5 Production Acceptance Criteria

The MVP cannot be considered ready until:

- Tenant isolation tests pass.
- All APIs enforce authorization.
- Room allocation concurrency is tested.
- Payment reconciliation works.
- Subscription restrictions work.
- Financial records are auditable.
- Database backups are configured.
- Backup restoration is tested.
- Monitoring is active.
- Critical end-to-end workflows pass.
- Privacy and security review is completed.

---

# PART 15 – INFRASTRUCTURE AND DEPLOYMENT

## 15.1 Recommended Deployment Structure

```text
STAYSPHERE
    |
    +-- Admin Web
    |     Next.js
    |
    +-- Mobile Apps
    |     Flutter
    |
    +-- Backend API
    |     NestJS
    |
    +-- PostgreSQL
    |
    +-- Redis
    |
    +-- Background Workers
    |
    +-- Object Storage
    |
    +-- Monitoring
```

## 15.2 Environments

Maintain separate:

- Local development.
- Development server.
- Staging.
- Production.

Never use production resident data in development without appropriate anonymization and authorization.

## 15.3 CI/CD

Pipeline:

```text
Developer Push
     |
Code Quality Checks
     |
Unit Tests
     |
Integration Tests
     |
Build
     |
Staging Deployment
     |
Acceptance Testing
     |
Production Approval
     |
Production Deployment
     |
Health Verification
```

## 15.4 Database Operations

- Automated backups.
- Point-in-time recovery where supported.
- Migration review.
- Database monitoring.
- Index monitoring.
- Connection pooling.
- Restore testing.

## 15.5 Monitoring

Monitor:

- API errors.
- API latency.
- Database performance.
- Failed jobs.
- Payment webhook failures.
- Authentication failures.
- Cross-tenant authorization failures.
- Subscription processing failures.

---

# PART 16 – DEVELOPMENT ROADMAP

## Phase 1 – Architecture Foundation

- Product requirements.
- Database ERD.
- Authentication.
- Tenant isolation.
- Root Platform Owner.
- Organization onboarding.
- RBAC engine.
- Subscription foundation.

## Phase 2 – Property Management

- Property management.
- Buildings.
- Floors.
- Rooms.
- Beds.
- Resident onboarding.
- Booking.
- Allocation.
- Checkout.

## Phase 3 – Financial Management

- Fee configuration.
- Invoice generation.
- Payments.
- Security deposits.
- Refunds.
- Expenses.
- Vendor management.
- Reports.

## Phase 4 – Daily Operations

- Gate passes.
- Visitors.
- Complaints.
- Asset register.
- Maintenance.
- Repair expenses.
- Wi-Fi.
- Utilities.

## Phase 5 – Mobile Applications

- Resident app.
- Staff app.
- Notifications.
- Mess.
- Attendance.
- Self-service workflows.

## Phase 6 – SaaS Commercial Launch

- Subscription payment gateway.
- Feature entitlements.
- Billing.
- Usage limits.
- White-label branding.
- Advanced analytics.
- Customer support.
- Production launch.

The timeline should be estimated after the complete feature scope, team size and design requirements are approved.

---

# PART 17 – FUTURE EXPANSION

After the initial production release:

1. AI-based occupancy forecasting.
2. Predictive maintenance.
3. Advanced accounting integrations.
4. QR-based visitor verification.
5. Digital agreement generation.
6. Electronic signatures.
7. UPI reconciliation.
8. WhatsApp automation.
9. Property profitability comparison.
10. Smart utility monitoring.
11. Automated resident onboarding.
12. Additional accommodation categories.
13. Custom domains and white-label applications.
14. Third-party integration APIs.

---

# PART 18 – FINAL ARCHITECTURAL DECISIONS

The following are the baseline architectural decisions for StaySphere.

| Area | Decision |
|---|---|
| Product type | Multi-tenant SaaS |
| Customer model | Individual + Multi-PG organizations |
| Subscription | Organization-level |
| Property structure | Multiple properties per organization |
| Root authority | One logical Root Platform Owner |
| Tenant authority | Organization Owner |
| Access control | Custom RBAC + scoped authorization |
| Designation | Separate from role |
| Database | PostgreSQL |
| Backend | NestJS |
| Frontend | Next.js |
| Mobile | Flutter |
| Initial architecture | Modular monolith |
| File storage | S3-compatible |
| Payments | Payment gateway integration |
| Deployment | Containerized cloud infrastructure |
| Security | Tenant isolation + RBAC + audit |
| Billing | Organization subscription and usage entitlements |

# FINAL PRODUCT PRINCIPLE

StaySphere must not be designed as a collection of independent CRUD modules.

It must be designed around five core architectural foundations:

1. **Tenant:** Who owns the business?
2. **Property:** Which accommodation is being managed?
3. **Membership:** Which organization does the user belong to?
4. **Permission:** What can the user do?
5. **Business Workflow:** How does an operation move from initiation to completion?

Every module must follow these five foundations.

A new organization should be able to onboard without developer intervention, configure its own properties, create its own roles, invite its employees, configure its operations and start managing residents.

The platform must remain independent of the size of the customer, whether it is one individual PG or a company operating hundreds of accommodation properties.

**End of SRS & Technical Architecture – Version 1.0**
