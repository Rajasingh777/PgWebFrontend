'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  BedDouble,
  FileText,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  UserCog,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useMetadata } from '@/contexts/metadata-context';
import { ApiError, apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  BedItem,
  CheckoutSummaryResponse,
  PropertyItem,
  ResidentItem,
  ResidentStatus,
} from '@/types/api';
import { OrgShell } from '@/components/org-shell';
import { ResidentProfileDrawer } from '@/components/resident-profile-drawer';
import { PageHeader, StatusBadge } from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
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
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const RESIDENT_STATUSES: ResidentStatus[] = [
  'ENQUIRY',
  'BOOKED',
  'ACTIVE',
  'NOTICE',
  'CHECKOUT_PENDING',
  'CHECKED_OUT',
  'ARCHIVED',
];

function ResidentsContent() {
  const { selectedTenantId } = useAuth();
  const { options } = useMetadata();
  const [residents, setResidents] = useState<ResidentItem[]>([]);
  const [profileTarget, setProfileTarget] = useState<ResidentItem | null>(null);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [propertyFilter, setPropertyFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  // Onboard modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [propId, setPropId] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [occupation, setOccupation] = useState('');
  const [employerOrCollege, setEmployerOrCollege] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');

  // Status modal
  const [statusTarget, setStatusTarget] = useState<ResidentItem | null>(null);
  const [nextStatus, setNextStatus] = useState<ResidentStatus>('ACTIVE');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Allocate Bed modal
  const [allocTarget, setAllocTarget] = useState<ResidentItem | null>(null);
  const [allocBeds, setAllocBeds] = useState<BedItem[]>([]);
  const [allocBedId, setAllocBedId] = useState('');
  const [allocStartDate, setAllocStartDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [allocEndDate, setAllocEndDate] = useState('');
  const [allocStatus, setAllocStatus] = useState<'ACTIVE' | 'HELD'>('ACTIVE');
  const [allocating, setAllocating] = useState(false);

  // Checkout modal
  const [checkoutTarget, setCheckoutTarget] = useState<ResidentItem | null>(
    null,
  );
  const [checkoutDate, setCheckoutDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [damageCharges, setDamageCharges] = useState('0');
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutSummary, setCheckoutSummary] =
    useState<CheckoutSummaryResponse | null>(null);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const qs =
        propertyFilter !== 'ALL'
          ? `?propertyId=${encodeURIComponent(propertyFilter)}`
          : '';
      const [props, resList] = await Promise.all([
        apiRequest<PropertyItem[]>('/properties').catch(() => []),
        apiRequest<ResidentItem[]>(`/residents${qs}`),
      ]);
      setProperties(props);
      setResidents(resList);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load residents'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, propertyFilter]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleCreateResident(e: React.FormEvent) {
    e.preventDefault();
    if (!propId || !fullName.trim() || !phone.trim()) {
      toast.error('Property, full name, and phone are required.');
      return;
    }
    setCreating(true);
    try {
      await apiRequest('/residents', {
        method: 'POST',
        body: {
          propertyId: propId,
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          occupation: occupation.trim() || undefined,
          employerOrCollege: employerOrCollege.trim() || undefined,
          guardianName: guardianName.trim() || undefined,
          guardianPhone: guardianPhone.trim() || undefined,
        },
      });
      toast.success(`Resident "${fullName}" onboarded`);
      setCreateOpen(false);
      setFullName('');
      setPhone('');
      setEmail('');
      setOccupation('');
      setEmployerOrCollege('');
      setGuardianName('');
      setGuardianPhone('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to onboard resident'));
    } finally {
      setCreating(false);
    }
  }

  async function handleUpdateStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!statusTarget) return;
    setUpdatingStatus(true);
    try {
      await apiRequest(`/residents/${statusTarget.id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      toast.success(`Updated status to ${nextStatus}`);
      setStatusTarget(null);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update resident status'));
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function openAllocateDialog(resident: ResidentItem) {
    setAllocTarget(resident);
    setAllocBedId('');
    setAllocStatus('ACTIVE');
    setAllocStartDate(new Date().toISOString().slice(0, 10));
    setAllocEndDate('');
    try {
      const beds = await apiRequest<BedItem[]>(
        `/properties/${resident.property_id}/beds`,
      );
      setAllocBeds(beds);
      const firstVacant = beds.find((b) => !b.is_occupied);
      setAllocBedId(firstVacant?.id ?? beds[0]?.id ?? '');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load property beds'));
      setAllocBeds([]);
    }
  }

  async function handleAllocateBed(e: React.FormEvent) {
    e.preventDefault();
    if (!allocTarget || !allocBedId) {
      toast.error('Please select a bed.');
      return;
    }
    setAllocating(true);
    try {
      await apiRequest('/allocations', {
        method: 'POST',
        body: {
          propertyId: allocTarget.property_id,
          residentId: allocTarget.id,
          bedId: allocBedId,
          startDate: allocStartDate,
          endDate: allocEndDate || undefined,
          status: allocStatus,
        },
      });
      toast.success(`Bed allocated to ${allocTarget.full_name}`);
      setAllocTarget(null);
      await loadData();
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 409) {
        toast.error(
          err.message ||
            'Conflict (409): Bed is already occupied or resident already has an overlapping allocation.',
        );
      } else {
        toast.error(getErrorMessage(err, 'Failed to allocate bed'));
      }
    } finally {
      setAllocating(false);
    }
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!checkoutTarget) return;
    setCheckingOut(true);
    try {
      const summary = await apiRequest<CheckoutSummaryResponse>(
        `/residents/${checkoutTarget.id}/checkout`,
        {
          method: 'POST',
          body: {
            endDate: checkoutDate,
            damageCharges: Number(damageCharges || 0),
          },
        },
      );
      setCheckoutSummary(summary);
      toast.success(`Checked out ${checkoutTarget.full_name}`);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to checkout resident'));
    } finally {
      setCheckingOut(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Residents"
        description="Onboard residents, manage lifecycle statuses, allocate beds, and process checkouts."
        actions={
          <>
            <Select
              value={propertyFilter}
              onValueChange={(v) => {
                if (v) setPropertyFilter(v);
              }}
            >
              <SelectTrigger className="w-48 bg-white">
                <SelectValue placeholder="Filter property" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Properties</SelectItem>
                {properties.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadData()}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setPropId(
                  propertyFilter !== 'ALL'
                    ? propertyFilter
                    : properties[0]?.id ?? '',
                );
                setCreateOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Onboard Resident
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Resident</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Current Bed</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={5}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : residents.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No residents found.
                  </TableCell>
                </TableRow>
              ) : (
                residents.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <div className="font-medium text-slate-900">
                        {r.full_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {r.occupation || r.employer_or_college || '—'}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-700">
                      <div>{r.phone}</div>
                      {r.email && (
                        <div className="text-slate-500">{r.email}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      {r.bed_number ? (
                        <Badge variant="outline">
                          Room {r.room_number} • Bed {r.bed_number}
                        </Badge>
                      ) : (
                        <span className="text-xs text-slate-400">
                          Unallocated
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setProfileTarget(r)}
                        >
                          <FileText className="mr-1 h-3.5 w-3.5" />
                          KYC &amp; Docs
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void openAllocateDialog(r)}
                        >
                          <BedDouble className="mr-1 h-3.5 w-3.5" />
                          Allocate
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setStatusTarget(r);
                            setNextStatus(r.status);
                          }}
                        >
                          <UserCog className="mr-1 h-3.5 w-3.5" />
                          Status
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setCheckoutTarget(r);
                            setCheckoutSummary(null);
                            setDamageCharges('0');
                            setCheckoutDate(
                              new Date().toISOString().slice(0, 10),
                            );
                          }}
                        >
                          <LogOut className="mr-1 h-3.5 w-3.5" />
                          Checkout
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

      {/* Onboard Resident Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Onboard Resident</DialogTitle>
            <DialogDescription>
              Creates a new resident record (starts in ENQUIRY status).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateResident} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Property</Label>
              <Select
                value={propId}
                onValueChange={(v) => {
                  if (v) setPropId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select property" />
                </SelectTrigger>
                <SelectContent>
                  {properties.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="resName">Full Name</Label>
                <Input
                  id="resName"
                  placeholder="Aman Gupta"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="resPhone">Phone</Label>
                <Input
                  id="resPhone"
                  placeholder="+919876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="resEmail">Email (optional)</Label>
                <Input
                  id="resEmail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="resOcc">Occupation</Label>
                <Input
                  id="resOcc"
                  placeholder="Software Engineer"
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="resEmp">Employer / College</Label>
                <Input
                  id="resEmp"
                  value={employerOrCollege}
                  onChange={(e) => setEmployerOrCollege(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="resGuard">Guardian Name</Label>
                <Input
                  id="resGuard"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="resGuardPhone">Guardian Phone</Label>
              <Input
                id="resGuardPhone"
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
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
                {creating && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Onboard
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Update Status Dialog */}
      <Dialog
        open={Boolean(statusTarget)}
        onOpenChange={(o) => {
          if (!o) setStatusTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Update Resident Status</DialogTitle>
            <DialogDescription>{statusTarget?.full_name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateStatus} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={nextStatus}
                onValueChange={(v) => {
                  if (v) setNextStatus(v as ResidentStatus);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(options.residentStatuses.length > 0
                    ? options.residentStatuses
                    : RESIDENT_STATUSES
                  ).map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                Update
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Allocate Bed Dialog */}
      <Dialog
        open={Boolean(allocTarget)}
        onOpenChange={(o) => {
          if (!o) setAllocTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Allocate Bed</DialogTitle>
            <DialogDescription>
              Assign a bed to {allocTarget?.full_name}. Database prevents
              overlapping active allocations (409 Conflict).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAllocateBed} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Bed</Label>
              <Select
                value={allocBedId}
                onValueChange={(v) => {
                  if (v) setAllocBedId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select bed" />
                </SelectTrigger>
                <SelectContent>
                  {allocBeds.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      Room {b.room_number} • Bed {b.bed_number}{' '}
                      {b.is_occupied ? '(OCCUPIED)' : '(VACANT)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="allocStart">Start Date</Label>
                <Input
                  id="allocStart"
                  type="date"
                  value={allocStartDate}
                  onChange={(e) => setAllocStartDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="allocEnd">End Date (optional)</Label>
                <Input
                  id="allocEnd"
                  type="date"
                  value={allocEndDate}
                  onChange={(e) => setAllocEndDate(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Allocation Status</Label>
              <Select
                value={allocStatus}
                onValueChange={(v) => {
                  if (v) setAllocStatus(v as 'ACTIVE' | 'HELD');
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                  <SelectItem value="HELD">HELD</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAllocTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={allocating}>
                {allocating && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Allocate Bed
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Checkout Dialog */}
      <Dialog
        open={Boolean(checkoutTarget)}
        onOpenChange={(o) => {
          if (!o) setCheckoutTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Resident Checkout</DialogTitle>
            <DialogDescription>
              Settle security deposit and close active bed allocation for{' '}
              {checkoutTarget?.full_name}.
            </DialogDescription>
          </DialogHeader>
          {checkoutSummary ? (
            <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm">
              <p className="font-semibold text-emerald-900">
                Checkout Completed
              </p>
              <pre className="overflow-x-auto text-xs text-emerald-800">
                {JSON.stringify(checkoutSummary, null, 2)}
              </pre>
              <Button
                className="w-full"
                onClick={() => setCheckoutTarget(null)}
              >
                Done
              </Button>
            </div>
          ) : (
            <form onSubmit={handleCheckout} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="coDate">Checkout Date</Label>
                <Input
                  id="coDate"
                  type="date"
                  value={checkoutDate}
                  onChange={(e) => setCheckoutDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="coDmg">Damage Charges (₹)</Label>
                <Input
                  id="coDmg"
                  type="number"
                  min={0}
                  value={damageCharges}
                  onChange={(e) => setDamageCharges(e.target.value)}
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCheckoutTarget(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={checkingOut}>
                  {checkingOut && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Confirm Checkout
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ResidentProfileDrawer
        resident={profileTarget}
        onClose={() => setProfileTarget(null)}
      />
    </div>
  );
}

export default function ResidentsPage() {
  return (
    <OrgShell>
      <ResidentsContent />
    </OrgShell>
  );
}
