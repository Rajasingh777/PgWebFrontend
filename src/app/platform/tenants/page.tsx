'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowUpRight,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  CreateTenantPayload,
  PlanCode,
  PlatformTenant,
  PlatformTenantDetail,
  SubscriptionPlan,
  TenantModulesMap,
  TenantStatus,
} from '@/types/api';
import {
  formatDateTime,
  PageHeader,
  StatusBadge,
} from '@/components/shared-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const MODULE_LABELS: Array<{ key: string; label: string }> = [
  { key: 'dashboard', label: 'Analytics Dashboard' },
  { key: 'properties', label: 'Properties, Rooms & Beds' },
  { key: 'residents', label: 'Residents & Bookings' },
  { key: 'finance', label: 'Finance, Invoices & Deposits' },
  { key: 'expenses', label: 'Expenses & Vendors' },
  { key: 'complaints', label: 'Complaints' },
  { key: 'gatePass', label: 'Gate Passes' },
  { key: 'visitors', label: 'Visitor Logs' },
  { key: 'assets', label: 'Assets & Repairs' },
  { key: 'utilities', label: 'Utilities & Meters' },
  { key: 'mess', label: 'Mess Menus & Kitchen' },
  { key: 'laundry', label: 'Laundry' },
  { key: 'housekeeping', label: 'Housekeeping' },
  { key: 'staff', label: 'Staff & Leaves' },
  { key: 'approvals', label: 'Approvals' },
  { key: 'reports', label: 'Reports & Announcements' },
];

export default function PlatformTenantsPage() {
  const router = useRouter();
  const { enterOrganizationAsRoot } = useAuth();
  const [tenants, setTenants] = useState<PlatformTenant[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [ownerFullName, setOwnerFullName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [planCode, setPlanCode] = useState<PlanCode>('BUSINESS');
  const [subscriptionStatus, setSubscriptionStatus] = useState<
    'ACTIVE' | 'TRIAL'
  >('ACTIVE');
  const [createReason, setCreateReason] = useState('');

  // Status modal state
  const [statusTarget, setStatusTarget] = useState<PlatformTenant | null>(null);
  const [nextStatus, setNextStatus] = useState<TenantStatus>('ACTIVE');
  const [statusReason, setStatusReason] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Details drawer state
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [tenantDetail, setTenantDetail] = useState<PlatformTenantDetail | null>(
    null,
  );

  // Module Access modal state
  const [modTarget, setModTarget] = useState<PlatformTenant | null>(null);
  const [modMap, setModMap] = useState<TenantModulesMap>({});
  const [modLoading, setModLoading] = useState(false);
  const [modReason, setModReason] = useState('');
  const [savingMods, setSavingMods] = useState(false);

  async function openModuleAccess(tenant: PlatformTenant) {
    setModTarget(tenant);
    setModLoading(true);
    setModReason('');
    try {
      const data = await apiRequest<TenantModulesMap>(
        `/platform/tenants/${tenant.id}/modules`,
      );
      setModMap(data ?? {});
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load organization modules'));
      setModMap({});
    } finally {
      setModLoading(false);
    }
  }

  async function handleSaveModules(e: React.FormEvent) {
    e.preventDefault();
    if (!modTarget || !modReason.trim()) {
      toast.error('Audit reason is mandatory.');
      return;
    }
    setSavingMods(true);
    try {
      await apiRequest(`/platform/tenants/${modTarget.id}/modules`, {
        method: 'PUT',
        body: {
          modules: modMap,
          reason: modReason.trim(),
        },
      });
      toast.success(`Module access updated for "${modTarget.name}"`);
      setModTarget(null);
      setModReason('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update module access'));
    } finally {
      setSavingMods(false);
    }
  }

  async function openTenantDetails(tenantId: string) {
    setDetailOpen(true);
    setDetailLoading(true);
    setTenantDetail(null);
    try {
      const detail = await apiRequest<PlatformTenantDetail>(
        `/platform/tenants/${tenantId}`,
      );
      setTenantDetail(detail);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load organization details'));
    } finally {
      setDetailLoading(false);
    }
  }

  const loadTenants = useCallback(async () => {
    setLoading(true);
    try {
      const [data, planList] = await Promise.all([
        apiRequest<PlatformTenant[]>('/platform/tenants'),
        apiRequest<SubscriptionPlan[]>('/platform/subscription-plans').catch(
          () => [],
        ),
      ]);
      setTenants(data);
      setPlans(planList);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load organizations'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadTenants();
    }, 0);
    return () => clearTimeout(id);
  }, [loadTenants]);

  function resetCreateForm() {
    setName('');
    setSlug('');
    setSlugEdited(false);
    setOwnerFullName('');
    setOwnerEmail('');
    setOwnerPhone('');
    setOwnerPassword('');
    setPlanCode('BUSINESS');
    setSubscriptionStatus('ACTIVE');
    setCreateReason('');
  }

  async function handleCreateTenant(e: React.FormEvent) {
    e.preventDefault();
    if (!createReason.trim()) {
      toast.error('Audit reason is mandatory.');
      return;
    }
    if (ownerPassword.length < 8) {
      toast.error('Owner password must be at least 8 characters.');
      return;
    }

    setCreating(true);
    try {
      const payload: CreateTenantPayload = {
        name: name.trim(),
        slug: slug.trim(),
        ownerEmail: ownerEmail.trim(),
        ownerFullName: ownerFullName.trim(),
        ownerPhone: ownerPhone.trim() ? ownerPhone.trim() : undefined,
        ownerPassword,
        planCode,
        subscriptionStatus,
        reason: createReason.trim(),
      };
      await apiRequest('/platform/tenants', {
        method: 'POST',
        body: payload,
      });
      toast.success(`Organization "${payload.name}" created`);
      setCreateOpen(false);
      resetCreateForm();
      await loadTenants();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create organization'));
    } finally {
      setCreating(false);
    }
  }

  async function handleUpdateStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!statusTarget) return;
    if (!statusReason.trim()) {
      toast.error('Audit reason is mandatory for status changes.');
      return;
    }

    setUpdatingStatus(true);
    try {
      await apiRequest(`/platform/tenants/${statusTarget.id}/status`, {
        method: 'PATCH',
        body: {
          status: nextStatus,
          reason: statusReason.trim(),
        },
      });
      toast.success(
        `Updated "${statusTarget.name}" status to ${nextStatus}`,
      );
      setStatusTarget(null);
      setStatusReason('');
      await loadTenants();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update status'));
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleManageOrganization(tenantId: string) {
    await enterOrganizationAsRoot(tenantId);
    router.push('/dashboard');
  }

  const filteredTenants = tenants.filter((t) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.slug.toLowerCase().includes(q) ||
      t.status.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organizations"
        description="Create, inspect, activate, suspend, or cancel tenant organizations."
        actions={
          <>
            <div className="relative w-52">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Search organizations..."
                className="h-9 bg-white pl-8 text-xs"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadTenants()}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New Organization
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Organization</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Subscription</TableHead>
                <TableHead className="text-right">Properties</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <TableRow key={idx}>
                    <TableCell colSpan={7}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : filteredTenants.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No organizations found. Create one to get started.
                  </TableCell>
                </TableRow>
              ) : (
                filteredTenants.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <div className="font-medium text-slate-900">{t.name}</div>
                      <div className="font-mono text-xs text-slate-500">
                        {t.slug}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={t.status} />
                    </TableCell>
                    <TableCell className="font-medium">
                      {t.plan_code ?? '—'}
                    </TableCell>
                    <TableCell>
                      {t.subscription_status ? (
                        <StatusBadge status={t.subscription_status} />
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {t.property_count}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDateTime(t.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          onClick={() => void handleManageOrganization(t.id)}
                        >
                          <ArrowUpRight className="mr-1 h-3.5 w-3.5" />
                          Manage Org
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void openModuleAccess(t)}
                        >
                          <Sliders className="mr-1.5 h-3.5 w-3.5" />
                          Modules
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void openTenantDetails(t.id)}
                        >
                          <Eye className="mr-1.5 h-3.5 w-3.5" />
                          Details
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setStatusTarget(t);
                            setNextStatus(t.status);
                            setStatusReason('');
                          }}
                        >
                          <ShieldAlert className="mr-1.5 h-3.5 w-3.5" />
                          Status
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create Organization Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Organization</DialogTitle>
            <DialogDescription>
              Provisions a new tenant, owner account, subscription, and audit
              log entry.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateTenant} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="orgName">Organization Name</Label>
                <Input
                  id="orgName"
                  placeholder="Urban Stay"
                  value={name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setName(val);
                    if (!slugEdited) setSlug(slugify(val));
                  }}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="orgSlug">Slug</Label>
                <Input
                  id="orgSlug"
                  placeholder="urban-stay"
                  value={slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(e.target.value);
                  }}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ownerFullName">Owner Full Name</Label>
                <Input
                  id="ownerFullName"
                  placeholder="Amit Verma"
                  value={ownerFullName}
                  onChange={(e) => setOwnerFullName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ownerEmail">Owner Email</Label>
                <Input
                  id="ownerEmail"
                  type="email"
                  placeholder="owner@urbanstay.in"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ownerPhone">Owner Phone (optional)</Label>
                <Input
                  id="ownerPhone"
                  placeholder="+919811112222"
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ownerPassword">Owner Password</Label>
                <Input
                  id="ownerPassword"
                  type="password"
                  placeholder="Min 8 characters"
                  minLength={8}
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Subscription Plan</Label>
                <Select
                  value={planCode}
                  onValueChange={(v) => setPlanCode(v as PlanCode)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {plans.map((p) => (
                      <SelectItem key={p.id} value={p.code}>
                        {p.name} ({p.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Initial Subscription Status</Label>
                <Select
                  value={subscriptionStatus}
                  onValueChange={(v) =>
                    setSubscriptionStatus(v as 'ACTIVE' | 'TRIAL')
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                    <SelectItem value="TRIAL">TRIAL</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="createReason">Audit Reason (Mandatory)</Label>
              <Textarea
                id="createReason"
                placeholder="New customer onboarding via Root Admin"
                value={createReason}
                onChange={(e) => setCreateReason(e.target.value)}
                required
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Organization
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Update Status Dialog */}
      <Dialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Organization Status</DialogTitle>
            <DialogDescription>
              Change status for{' '}
              <span className="font-semibold text-slate-900">
                {statusTarget?.name}
              </span>
              . All status changes are logged.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateStatus} className="space-y-4">
            <div className="space-y-1.5">
              <Label>New Status</Label>
              <Select
                value={nextStatus}
                onValueChange={(v) => setNextStatus(v as TenantStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                  <SelectItem value="SUSPENDED">SUSPENDED</SelectItem>
                  <SelectItem value="CANCELLED">CANCELLED</SelectItem>
                  <SelectItem value="CREATED">CREATED</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="statusReason">Audit Reason (Mandatory)</Label>
              <Textarea
                id="statusReason"
                placeholder="Non-payment suspension or reactivation"
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setStatusTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updatingStatus}>
                {updatingStatus && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Update Status
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Module Access Modal */}
      <Dialog
        open={Boolean(modTarget)}
        onOpenChange={(o) => {
          if (!o) setModTarget(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Module Access</DialogTitle>
            <DialogDescription>
              Control which modules are visible to{' '}
              <span className="font-semibold text-slate-900">
                {modTarget?.name}
              </span>
              .
            </DialogDescription>
          </DialogHeader>
          {modLoading ? (
            <div className="space-y-2 py-4">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : (
            <form onSubmit={handleSaveModules} className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-2">
                {MODULE_LABELS.map((m) => (
                  <label
                    key={m.key}
                    className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <span>{m.label}</span>
                    <Switch
                      checked={modMap[m.key] !== false}
                      onCheckedChange={(checked) =>
                        setModMap((prev) => ({ ...prev, [m.key]: checked }))
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="modReason">Audit Reason (Mandatory)</Label>
                <Textarea
                  id="modReason"
                  placeholder="Configured allowed modules for organization"
                  value={modReason}
                  onChange={(e) => setModReason(e.target.value)}
                  required
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModTarget(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingMods}>
                  {savingMods && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Modules
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Organization Details Drawer */}
      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Organization Details</SheetTitle>
            <SheetDescription>
              Global platform inspection (logged to platform audit trail).
            </SheetDescription>
          </SheetHeader>
          {detailLoading ? (
            <div className="mt-6 space-y-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : tenantDetail ? (
            <div className="mt-6 space-y-5 text-sm">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {tenantDetail.name}
                  </h3>
                  <p className="font-mono text-xs text-slate-500">
                    {tenantDetail.slug}
                  </p>
                </div>
                <StatusBadge status={tenantDetail.status} />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border border-slate-200 p-3 text-center">
                  <p className="text-xs text-slate-500">Properties</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {tenantDetail.property_count}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 text-center">
                  <p className="text-xs text-slate-500">Beds</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {tenantDetail.bed_count}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 text-center">
                  <p className="text-xs text-slate-500">Residents</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {tenantDetail.resident_count}
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-lg bg-slate-50 p-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Slug</span>
                  <span className="font-mono text-slate-800">
                    {tenantDetail.slug}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Timezone</span>
                  <span className="font-medium text-slate-800">
                    {tenantDetail.timezone ?? '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Currency</span>
                  <span className="font-medium text-slate-800">
                    {tenantDetail.currency ?? '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Created</span>
                  <span className="text-slate-800">
                    {formatDateTime(tenantDetail.created_at)}
                  </span>
                </div>
              </div>

              <Button
                className="w-full"
                onClick={() => {
                  setDetailOpen(false);
                  void handleManageOrganization(tenantDetail.id);
                }}
              >
                <ArrowUpRight className="mr-2 h-4 w-4" />
                Manage Organization
              </Button>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
