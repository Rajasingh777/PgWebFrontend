'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowRightLeft,
  BedDouble,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useMetadata } from '@/contexts/metadata-context';
import { ApiError, apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  AllocationItem,
  BedItem,
  BookingItem,
  CheckoutSummaryResponse,
  PropertyItem,
  ResidentItem,
} from '@/types/api';
import { OrgShell } from '@/components/org-shell';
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
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

function BookingsContent() {
  const { selectedTenantId, selectedPropertyId, setSelectedPropertyId } =
    useAuth();
  const { options } = useMetadata();

  const [activeTab, setActiveTab] = useState<'bookings' | 'allocations'>(
    'bookings',
  );
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [residents, setResidents] = useState<ResidentItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [allocations, setAllocations] = useState<AllocationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [bookingStatusFilter, setBookingStatusFilter] = useState('ALL');
  const [allocationStatusFilter, setAllocationStatusFilter] = useState('ALL');

  // Create Booking Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [bkPropId, setBkPropId] = useState('');
  const [bkResidentId, setBkResidentId] = useState('');
  const [bkBeds, setBkBeds] = useState<BedItem[]>([]);
  const [bkBedId, setBkBedId] = useState('');
  const [expectedCheckIn, setExpectedCheckIn] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [expectedCheckOut, setExpectedCheckOut] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Allocate Bed Modal (from Booking or Direct)
  const [allocOpen, setAllocOpen] = useState(false);
  const [allocating, setAllocating] = useState(false);
  const [allocPropId, setAllocPropId] = useState('');
  const [allocResidentId, setAllocResidentId] = useState('');
  const [allocBookingId, setAllocBookingId] = useState<string | undefined>(
    undefined,
  );
  const [allocBeds, setAllocBeds] = useState<BedItem[]>([]);
  const [allocBedId, setAllocBedId] = useState('');
  const [allocStartDate, setAllocStartDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [allocEndDate, setAllocEndDate] = useState('');
  const [allocStatus, setAllocStatus] = useState<'ACTIVE' | 'HELD'>('ACTIVE');
  const [holdExpiresAt, setHoldExpiresAt] = useState('');

  // Transfer Bed Modal
  const [transferTarget, setTransferTarget] = useState<AllocationItem | null>(
    null,
  );
  const [transferBeds, setTransferBeds] = useState<BedItem[]>([]);
  const [transferNewBedId, setTransferNewBedId] = useState('');
  const [transferDate, setTransferDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [transferring, setTransferring] = useState(false);

  // Checkout Modal
  const [checkoutTarget, setCheckoutTarget] = useState<AllocationItem | null>(
    null,
  );
  const [checkoutDate, setCheckoutDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [damageCharges, setDamageCharges] = useState('0');
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutSummary, setCheckoutSummary] =
    useState<CheckoutSummaryResponse | null>(null);

  const residentMap = useMemo(() => {
    const map = new Map<string, ResidentItem>();
    for (const r of residents) map.set(r.id, r);
    return map;
  }, [residents]);

  const loadVacantBeds = useCallback(async (propertyId: string) => {
    if (!propertyId) return [];
    try {
      const data = await apiRequest<BedItem[]>(`/properties/${propertyId}/beds`);
      return data.filter((b) => !b.is_occupied);
    } catch {
      return [];
    }
  }, []);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const propQs =
        selectedPropertyId !== 'ALL'
          ? `propertyId=${encodeURIComponent(selectedPropertyId)}`
          : '';
      const bkQs = propQs ? `?${propQs}` : '';
      const allocParams = new URLSearchParams();
      if (selectedPropertyId !== 'ALL') {
        allocParams.set('propertyId', selectedPropertyId);
      }
      if (allocationStatusFilter !== 'ALL') {
        allocParams.set('status', allocationStatusFilter);
      }
      const allocQs = allocParams.toString() ? `?${allocParams.toString()}` : '';

      const [props, resList, bkList, allocList] = await Promise.all([
        apiRequest<PropertyItem[]>('/properties').catch(() => []),
        apiRequest<ResidentItem[]>(`/residents${bkQs}`).catch(() => []),
        apiRequest<BookingItem[]>(`/bookings${bkQs}`),
        apiRequest<AllocationItem[]>(`/allocations${allocQs}`),
      ]);
      setProperties(props);
      setResidents(resList);
      setBookings(bkList);
      setAllocations(allocList);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load bookings & allocations'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, selectedPropertyId, allocationStatusFilter]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  const filteredBookings = useMemo(() => {
    if (bookingStatusFilter === 'ALL') return bookings;
    return bookings.filter((b) => b.status === bookingStatusFilter);
  }, [bookings, bookingStatusFilter]);

  async function openCreateBooking() {
    const defaultProp =
      selectedPropertyId !== 'ALL'
        ? selectedPropertyId
        : properties[0]?.id ?? '';
    setBkPropId(defaultProp);
    const propRes = residents.filter(
      (r) => !defaultProp || r.property_id === defaultProp,
    );
    setBkResidentId(propRes[0]?.id ?? residents[0]?.id ?? '');
    setCreateOpen(true);
    const vacant = await loadVacantBeds(defaultProp);
    setBkBeds(vacant);
    setBkBedId(vacant[0]?.id ?? '');
  }

  async function openAllocateModal(prefill?: BookingItem) {
    const defaultProp =
      prefill?.property_id ||
      (selectedPropertyId !== 'ALL'
        ? selectedPropertyId
        : properties[0]?.id ?? '');
    setAllocPropId(defaultProp);
    setAllocBookingId(prefill?.id);
    if (prefill) {
      setAllocResidentId(prefill.resident_id);
      setAllocStartDate(
        prefill.expected_check_in?.slice(0, 10) ||
          new Date().toISOString().slice(0, 10),
      );
      setAllocEndDate(prefill.expected_check_out?.slice(0, 10) || '');
    } else {
      const propRes = residents.filter(
        (r) => !defaultProp || r.property_id === defaultProp,
      );
      setAllocResidentId(propRes[0]?.id ?? residents[0]?.id ?? '');
      setAllocStartDate(new Date().toISOString().slice(0, 10));
      setAllocEndDate('');
    }
    setAllocStatus('ACTIVE');
    setHoldExpiresAt('');
    setAllocOpen(true);

    const vacant = await loadVacantBeds(defaultProp);
    setAllocBeds(vacant);
    if (prefill?.bed_id && vacant.some((b) => b.id === prefill.bed_id)) {
      setAllocBedId(prefill.bed_id);
    } else {
      setAllocBedId(vacant[0]?.id ?? '');
    }
  }

  async function handleCreateBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!bkPropId || !bkResidentId || !bkBedId || !expectedCheckIn) {
      toast.error('Property, resident, bed, and check-in date are required.');
      return;
    }
    setCreating(true);
    try {
      await apiRequest('/bookings', {
        method: 'POST',
        body: {
          propertyId: bkPropId,
          residentId: bkResidentId,
          bedId: bkBedId,
          expectedCheckIn,
          expectedCheckOut: expectedCheckOut || undefined,
        },
      });
      toast.success('Booking created');
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create booking'));
    } finally {
      setCreating(false);
    }
  }

  async function handleCancelBooking(bookingId: string) {
    setCancellingId(bookingId);
    try {
      await apiRequest(`/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: { status: 'CANCELLED' },
      });
      toast.success('Booking cancelled');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to cancel booking'));
    } finally {
      setCancellingId(null);
    }
  }

  async function handleAllocateBed(e: React.FormEvent) {
    e.preventDefault();
    if (!allocPropId || !allocResidentId || !allocBedId || !allocStartDate) {
      toast.error('Property, resident, bed, and start date are required.');
      return;
    }
    setAllocating(true);
    try {
      await apiRequest('/allocations', {
        method: 'POST',
        body: {
          propertyId: allocPropId,
          residentId: allocResidentId,
          bedId: allocBedId,
          bookingId: allocBookingId,
          startDate: allocStartDate,
          endDate: allocEndDate || undefined,
          status: allocStatus,
          holdExpiresAt:
            allocStatus === 'HELD' && holdExpiresAt
              ? new Date(holdExpiresAt).toISOString()
              : undefined,
        },
      });
      toast.success('Bed allocated successfully');
      setAllocOpen(false);
      await loadData();
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 409) {
        toast.error(
          err.message ||
            'Conflict: This bed is already occupied or resident already has an active allocation.',
        );
      } else {
        toast.error(getErrorMessage(err, 'Failed to allocate bed'));
      }
    } finally {
      setAllocating(false);
    }
  }

  async function openTransferModal(alloc: AllocationItem) {
    setTransferTarget(alloc);
    setTransferDate(new Date().toISOString().slice(0, 10));
    const vacant = await loadVacantBeds(alloc.property_id);
    const choices = vacant.filter((b) => b.id !== alloc.bed_id);
    setTransferBeds(choices);
    setTransferNewBedId(choices[0]?.id ?? '');
  }

  async function handleTransferBed(e: React.FormEvent) {
    e.preventDefault();
    if (!transferTarget || !transferNewBedId || !transferDate) {
      toast.error('Please select a new vacant bed and transfer date.');
      return;
    }
    setTransferring(true);
    try {
      await apiRequest('/allocations/transfer', {
        method: 'POST',
        body: {
          propertyId: transferTarget.property_id,
          residentId: transferTarget.resident_id,
          newBedId: transferNewBedId,
          transferDate,
        },
      });
      toast.success('Bed transferred successfully');
      setTransferTarget(null);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to transfer bed'));
    } finally {
      setTransferring(false);
    }
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!checkoutTarget) return;
    setCheckingOut(true);
    try {
      const summary = await apiRequest<CheckoutSummaryResponse>(
        `/residents/${checkoutTarget.resident_id}/checkout`,
        {
          method: 'POST',
          body: {
            endDate: checkoutDate,
            damageCharges: Number(damageCharges || 0),
          },
        },
      );
      setCheckoutSummary(summary);
      toast.success('Resident checked out');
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
        title="Bookings & Bed Allocations"
        description="Manage bed reservations, convert bookings to active stays, transfer beds, and process checkouts."
        actions={
          <>
            <Select
              value={selectedPropertyId}
              onValueChange={(v) => {
                if (v) setSelectedPropertyId(v);
              }}
            >
              <SelectTrigger className="w-[210px] bg-white">
                <SelectValue placeholder="All Properties" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Properties</SelectItem>
                {properties.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} ({p.code})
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
                className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
          </>
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'bookings' | 'allocations')}
        className="space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="bg-slate-100 p-1">
            <TabsTrigger value="bookings">
              Bookings (Reservations) ({filteredBookings.length})
            </TabsTrigger>
            <TabsTrigger value="allocations">
              Bed Allocations (Active Stays) ({allocations.length})
            </TabsTrigger>
          </TabsList>

          {activeTab === 'bookings' ? (
            <div className="flex items-center gap-2">
              <Select
                value={bookingStatusFilter}
                onValueChange={(v) => {
                  if (v) setBookingStatusFilter(v);
                }}
              >
                <SelectTrigger className="w-[170px] bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Booking Statuses</SelectItem>
                  {options.bookingStatuses.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" onClick={() => void openCreateBooking()}>
                <Plus className="mr-1.5 h-4 w-4" />
                New Booking
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Select
                value={allocationStatusFilter}
                onValueChange={(v) => {
                  if (v) setAllocationStatusFilter(v);
                }}
              >
                <SelectTrigger className="w-[180px] bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Allocation Statuses</SelectItem>
                  {options.allocationStatuses.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" onClick={() => void openAllocateModal()}>
                <BedDouble className="mr-1.5 h-4 w-4" />
                Allocate Bed
              </Button>
            </div>
          )}
        </div>

        {/* Bookings Tab */}
        <TabsContent value="bookings">
          <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/70">
                    <TableHead>Resident</TableHead>
                    <TableHead>Bed</TableHead>
                    <TableHead>Expected Check-In</TableHead>
                    <TableHead>Expected Check-Out</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={6}>
                          <Skeleton className="h-8 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : filteredBookings.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="py-10 text-center text-sm text-slate-500"
                      >
                        No bookings found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredBookings.map((b) => {
                      const canAllocate =
                        b.status === 'CONFIRMED' || b.status === 'PENDING';
                      const canCancel =
                        b.status !== 'CANCELLED' &&
                        b.status !== 'CHECKED_IN' &&
                        b.status !== 'COMPLETED';
                      return (
                        <TableRow key={b.id} className="hover:bg-slate-50/60">
                          <TableCell className="font-medium text-slate-900">
                            {b.resident_name ||
                              residentMap.get(b.resident_id)?.full_name ||
                              'Resident'}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-700">
                            {b.room_number ? `Room ${b.room_number} · ` : ''}
                            {b.bed_number || b.bed_id.slice(0, 8)}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600">
                            {formatDateTime(b.expected_check_in)}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600">
                            {b.expected_check_out
                              ? formatDateTime(b.expected_check_out)
                              : '—'}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={b.status} />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1.5">
                              {canAllocate && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => void openAllocateModal(b)}
                                >
                                  <BedDouble className="mr-1.5 h-3.5 w-3.5" />
                                  Allocate Bed
                                </Button>
                              )}
                              {canCancel && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-rose-600 hover:text-rose-700"
                                  disabled={cancellingId === b.id}
                                  onClick={() => void handleCancelBooking(b.id)}
                                >
                                  {cancellingId === b.id ? (
                                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <XCircle className="mr-1.5 h-3.5 w-3.5" />
                                  )}
                                  Cancel
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Bed Allocations Tab */}
        <TabsContent value="allocations">
          <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/70">
                    <TableHead>Resident Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Bed</TableHead>
                    <TableHead>Start Date</TableHead>
                    <TableHead>End Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={8}>
                          <Skeleton className="h-8 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : allocations.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="py-10 text-center text-sm text-slate-500"
                      >
                        No bed allocations found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    allocations.map((a) => {
                      const res = residentMap.get(a.resident_id);
                      return (
                        <TableRow key={a.id} className="hover:bg-slate-50/60">
                          <TableCell className="font-medium text-slate-900">
                            {a.resident_name || res?.full_name || 'Resident'}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-600">
                            {a.resident_phone || res?.phone || '—'}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-700">
                            {a.room_number || '—'}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-700">
                            {a.bed_number || a.bed_id.slice(0, 8)}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600">
                            {a.start_date?.slice(0, 10) || '—'}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600">
                            {a.end_date ? a.end_date.slice(0, 10) : '—'}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={a.status} />
                          </TableCell>
                          <TableCell className="text-right">
                            {a.status === 'ACTIVE' && (
                              <div className="flex justify-end gap-1.5">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => void openTransferModal(a)}
                                >
                                  <ArrowRightLeft className="mr-1.5 h-3.5 w-3.5" />
                                  Transfer Bed
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setCheckoutTarget(a);
                                    setCheckoutSummary(null);
                                    setDamageCharges('0');
                                    setCheckoutDate(
                                      new Date().toISOString().slice(0, 10),
                                    );
                                  }}
                                >
                                  <LogOut className="mr-1.5 h-3.5 w-3.5" />
                                  Checkout
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create Booking Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New Bed Booking</DialogTitle>
            <DialogDescription>
              Reserve an available bed for an onboarded resident.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateBooking} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Property</Label>
              <Select
                value={bkPropId}
                onValueChange={(v) => {
                  if (v) {
                    setBkPropId(v);
                    void loadVacantBeds(v).then((vacant) => {
                      setBkBeds(vacant);
                      setBkBedId(vacant[0]?.id ?? '');
                    });
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select property" />
                </SelectTrigger>
                <SelectContent>
                  {properties.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({p.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Resident</Label>
              <Select
                value={bkResidentId}
                onValueChange={(v) => {
                  if (v) setBkResidentId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select resident" />
                </SelectTrigger>
                <SelectContent>
                  {residents.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.full_name} ({r.phone})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Available Bed</Label>
              <Select
                value={bkBedId}
                onValueChange={(v) => {
                  if (v) setBkBedId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select vacant bed" />
                </SelectTrigger>
                <SelectContent>
                  {bkBeds.length === 0 ? (
                    <SelectItem value="NONE" disabled>
                      No vacant beds available
                    </SelectItem>
                  ) : (
                    bkBeds.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.room_number ? `Room ${b.room_number} · ` : ''}Bed{' '}
                        {b.bed_number}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bkIn">Expected Check-In</Label>
                <Input
                  id="bkIn"
                  type="date"
                  value={expectedCheckIn}
                  onChange={(e) => setExpectedCheckIn(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bkOut">Expected Check-Out (optional)</Label>
                <Input
                  id="bkOut"
                  type="date"
                  value={expectedCheckOut}
                  onChange={(e) => setExpectedCheckOut(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creating || !bkBedId}>
                {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Booking
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Allocate Bed Modal */}
      <Dialog open={allocOpen} onOpenChange={setAllocOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Allocate Bed</DialogTitle>
            <DialogDescription>
              {allocBookingId
                ? 'Convert reservation into an active or held bed allocation.'
                : 'Directly assign a vacant bed to a resident.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAllocateBed} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Property</Label>
                <Select
                  value={allocPropId}
                  onValueChange={(v) => {
                    if (v) {
                      setAllocPropId(v);
                      void loadVacantBeds(v).then((vacant) => {
                        setAllocBeds(vacant);
                        setAllocBedId(vacant[0]?.id ?? '');
                      });
                    }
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
              <div className="space-y-1.5">
                <Label>Resident</Label>
                <Select
                  value={allocResidentId}
                  onValueChange={(v) => {
                    if (v) setAllocResidentId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select resident" />
                  </SelectTrigger>
                  <SelectContent>
                    {residents.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Vacant Bed</Label>
              <Select
                value={allocBedId}
                onValueChange={(v) => {
                  if (v) setAllocBedId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select vacant bed" />
                </SelectTrigger>
                <SelectContent>
                  {allocBeds.length === 0 ? (
                    <SelectItem value="NONE" disabled>
                      No vacant beds available
                    </SelectItem>
                  ) : (
                    allocBeds.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.room_number ? `Room ${b.room_number} · ` : ''}Bed{' '}
                        {b.bed_number}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="alStart">Start Date</Label>
                <Input
                  id="alStart"
                  type="date"
                  value={allocStartDate}
                  onChange={(e) => setAllocStartDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="alEnd">End Date (optional)</Label>
                <Input
                  id="alEnd"
                  type="date"
                  value={allocEndDate}
                  onChange={(e) => setAllocEndDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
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
            </div>

            {allocStatus === 'HELD' && (
              <div className="space-y-1.5">
                <Label htmlFor="alHold">Hold Expires At</Label>
                <Input
                  id="alHold"
                  type="datetime-local"
                  value={holdExpiresAt}
                  onChange={(e) => setHoldExpiresAt(e.target.value)}
                />
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAllocOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={allocating || !allocBedId}>
                {allocating && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Confirm Allocation
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Transfer Bed Modal */}
      <Dialog
        open={Boolean(transferTarget)}
        onOpenChange={(o) => {
          if (!o) setTransferTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Transfer Bed</DialogTitle>
            <DialogDescription>
              Move{' '}
              <span className="font-semibold text-slate-900">
                {transferTarget?.resident_name || 'Resident'}
              </span>{' '}
              to another vacant bed.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleTransferBed} className="space-y-4">
            <div className="space-y-1.5">
              <Label>New Vacant Bed</Label>
              <Select
                value={transferNewBedId}
                onValueChange={(v) => {
                  if (v) setTransferNewBedId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select new bed" />
                </SelectTrigger>
                <SelectContent>
                  {transferBeds.length === 0 ? (
                    <SelectItem value="NONE" disabled>
                      No other vacant beds available
                    </SelectItem>
                  ) : (
                    transferBeds.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.room_number ? `Room ${b.room_number} · ` : ''}Bed{' '}
                        {b.bed_number}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="trDate">Transfer Date</Label>
              <Input
                id="trDate"
                type="date"
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setTransferTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={transferring || !transferNewBedId}
              >
                {transferring && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Transfer Bed
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Checkout Modal */}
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
              Settle security deposit and close active stay for{' '}
              <span className="font-semibold text-slate-900">
                {checkoutTarget?.resident_name || 'Resident'}
              </span>
              .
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
                  Complete Checkout
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function BookingsPage() {
  return (
    <OrgShell>
      <BookingsContent />
    </OrgShell>
  );
}
