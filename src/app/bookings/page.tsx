'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { BedDouble, Loader2, Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { ApiError, apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  BedItem,
  BookingItem,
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

function BookingsContent() {
  const { selectedTenantId } = useAuth();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [residents, setResidents] = useState<ResidentItem[]>([]);
  const [propertyFilter, setPropertyFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  // Create booking dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [propId, setPropId] = useState('');
  const [residentId, setResidentId] = useState('');
  const [beds, setBeds] = useState<BedItem[]>([]);
  const [bedId, setBedId] = useState('');
  const [expectedCheckIn, setExpectedCheckIn] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [expectedCheckOut, setExpectedCheckOut] = useState('');
  const [allocatingId, setAllocatingId] = useState<string | null>(null);

  const loadBeds = useCallback(async (propertyId: string) => {
    if (!propertyId) {
      setBeds([]);
      return;
    }
    try {
      const data = await apiRequest<BedItem[]>(`/properties/${propertyId}/beds`);
      setBeds(data);
      const firstVacant = data.find((b) => !b.is_occupied);
      setBedId(firstVacant?.id ?? data[0]?.id ?? '');
    } catch {
      setBeds([]);
    }
  }, []);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const qs =
        propertyFilter !== 'ALL'
          ? `?propertyId=${encodeURIComponent(propertyFilter)}`
          : '';
      const [props, resList, bkList] = await Promise.all([
        apiRequest<PropertyItem[]>('/properties').catch(() => []),
        apiRequest<ResidentItem[]>('/residents').catch(() => []),
        apiRequest<BookingItem[]>(`/bookings${qs}`),
      ]);
      setProperties(props);
      setResidents(resList);
      setBookings(bkList);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load bookings'));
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

  async function openCreateDialog() {
    const defaultProp =
      propertyFilter !== 'ALL' ? propertyFilter : properties[0]?.id ?? '';
    setPropId(defaultProp);
    setResidentId(residents[0]?.id ?? '');
    setExpectedCheckIn(new Date().toISOString().slice(0, 10));
    setExpectedCheckOut('');
    if (defaultProp) {
      await loadBeds(defaultProp);
    }
    setCreateOpen(true);
  }

  async function handleCreateBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!propId || !residentId || !bedId) {
      toast.error('Property, resident, and bed are required.');
      return;
    }
    setCreating(true);
    try {
      await apiRequest('/bookings', {
        method: 'POST',
        body: {
          propertyId: propId,
          residentId,
          bedId,
          expectedCheckIn,
          expectedCheckOut: expectedCheckOut || undefined,
        },
      });
      toast.success('Bed-wise booking created');
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create booking'));
    } finally {
      setCreating(false);
    }
  }

  async function handleConvertToAllocation(bk: BookingItem) {
    setAllocatingId(bk.id);
    try {
      await apiRequest('/allocations', {
        method: 'POST',
        body: {
          propertyId: bk.property_id,
          residentId: bk.resident_id,
          bedId: bk.bed_id,
          bookingId: bk.id,
          startDate: bk.expected_check_in.slice(0, 10),
          endDate: bk.expected_check_out
            ? bk.expected_check_out.slice(0, 10)
            : undefined,
          status: 'ACTIVE',
        },
      });
      toast.success(`Allocated Bed ${bk.bed_number} to ${bk.resident_name}`);
      await loadData();
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 409) {
        toast.error(
          err.message ||
            'Conflict (409): Bed is already occupied or overlapping.',
        );
      } else {
        toast.error(getErrorMessage(err, 'Failed to allocate bed'));
      }
    } finally {
      setAllocatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookings & Bed Allocations"
        description="Reserve specific beds and convert confirmed bookings into active allocations."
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
            <Button size="sm" onClick={() => void openCreateDialog()}>
              <Plus className="mr-2 h-4 w-4" />
              New Booking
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
                <TableHead>Bed</TableHead>
                <TableHead>Expected Check-In</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={6}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : bookings.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No bookings found.
                  </TableCell>
                </TableRow>
              ) : (
                bookings.map((bk) => (
                  <TableRow key={bk.id}>
                    <TableCell className="font-medium text-slate-900">
                      {bk.resident_name ?? bk.resident_id.slice(0, 8)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {bk.bed_number ?? bk.bed_id.slice(0, 8)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {bk.expected_check_in?.slice(0, 10)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={bk.status} />
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDateTime(bk.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      {bk.status === 'CONFIRMED' && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={allocatingId === bk.id}
                          onClick={() => void handleConvertToAllocation(bk)}
                        >
                          {allocatingId === bk.id ? (
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <BedDouble className="mr-1.5 h-3.5 w-3.5" />
                          )}
                          Allocate Bed
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Bed-wise Booking</DialogTitle>
            <DialogDescription>
              Reserve a specific bed for an onboarded resident.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateBooking} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Property</Label>
              <Select
                value={propId}
                onValueChange={(v) => {
                  if (v) {
                    setPropId(v);
                    void loadBeds(v);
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
                value={residentId}
                onValueChange={(v) => {
                  if (v) setResidentId(v);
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
              <Label>Bed</Label>
              <Select
                value={bedId}
                onValueChange={(v) => {
                  if (v) setBedId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select bed" />
                </SelectTrigger>
                <SelectContent>
                  {beds.map((b) => (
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
                <Label htmlFor="chkIn">Expected Check-In</Label>
                <Input
                  id="chkIn"
                  type="date"
                  value={expectedCheckIn}
                  onChange={(e) => setExpectedCheckIn(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="chkOut">Expected Check-Out</Label>
                <Input
                  id="chkOut"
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
              <Button type="submit" disabled={creating}>
                {creating && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create Booking
              </Button>
            </DialogFooter>
          </form>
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
