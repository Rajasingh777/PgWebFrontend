'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useMetadata } from '@/contexts/metadata-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  HousekeepingTaskItem,
  LaundryRequestItem,
  PropertyItem,
  ResidentItem,
  RoomItem,
  StaffEmployeeItem,
} from '@/types/api';
import {
  formatCurrency,
  formatDateTime,
  StatusBadge,
} from '@/components/shared-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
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

interface HousekeepingLaundryTabProps {
  selectedPropertyId: string;
  properties: PropertyItem[];
  residents: ResidentItem[];
  employees: StaffEmployeeItem[];
}

export function HousekeepingLaundryTab({
  selectedPropertyId,
  properties,
  residents,
  employees,
}: HousekeepingLaundryTabProps) {
  const { isModuleEnabled } = useAuth();
  const { options } = useMetadata();
  const showHk = isModuleEnabled('housekeeping');
  const showLaundry = isModuleEnabled('laundry');

  const [hkTasks, setHkTasks] = useState<HousekeepingTaskItem[]>([]);
  const [laundryList, setLaundryList] = useState<LaundryRequestItem[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Create HK
  const [hkOpen, setHkOpen] = useState(false);
  const [hkPropId, setHkPropId] = useState('');
  const [hkRoomId, setHkRoomId] = useState('NONE');
  const [hkTaskName, setHkTaskName] = useState('');
  const [hkScheduledAt, setHkScheduledAt] = useState(
    new Date().toISOString().slice(0, 16),
  );
  const [hkAssignedTo, setHkAssignedTo] = useState('NONE');
  const [savingHk, setSavingHk] = useState(false);

  // Update HK Status
  const [hkTarget, setHkTarget] = useState<HousekeepingTaskItem | null>(null);
  const [hkNextStatus, setHkNextStatus] = useState('');
  const [updatingHk, setUpdatingHk] = useState(false);

  // Create Laundry
  const [lnOpen, setLnOpen] = useState(false);
  const [lnPropId, setLnPropId] = useState('');
  const [lnResidentId, setLnResidentId] = useState('');
  const [lnItems, setLnItems] = useState('');
  const [lnCharge, setLnCharge] = useState('');
  const [savingLn, setSavingLn] = useState(false);

  // Update Laundry Status
  const [lnTarget, setLnTarget] = useState<LaundryRequestItem | null>(null);
  const [lnNextStatus, setLnNextStatus] = useState('');
  const [updatingLn, setUpdatingLn] = useState(false);

  const residentMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of residents) map.set(r.id, r.full_name);
    return map;
  }, [residents]);

  const employeeMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of employees) map.set(e.id, e.full_name);
    return map;
  }, [employees]);

  const roomMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rooms) map.set(r.id, r.room_number);
    return map;
  }, [rooms]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const q =
        selectedPropertyId !== 'ALL' ? `?propertyId=${selectedPropertyId}` : '';
      const [hk, ln] = await Promise.all([
        showHk
          ? apiRequest<HousekeepingTaskItem[]>(`/operations/housekeeping${q}`)
          : Promise.resolve([]),
        showLaundry
          ? apiRequest<LaundryRequestItem[]>(`/operations/laundry${q}`)
          : Promise.resolve([]),
      ]);
      setHkTasks(hk);
      setLaundryList(ln);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load housekeeping & laundry'));
    } finally {
      setLoading(false);
    }
  }, [selectedPropertyId, showHk, showLaundry]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  const defaultPropId =
    selectedPropertyId !== 'ALL' ? selectedPropertyId : properties[0]?.id ?? '';
  const effectiveHkPropId = hkPropId || defaultPropId;
  const effectiveLnPropId = lnPropId || defaultPropId;

  useEffect(() => {
    if (!effectiveHkPropId) return;
    let cancelled = false;
    apiRequest<RoomItem[]>(`/properties/${effectiveHkPropId}/rooms`)
      .then((list) => {
        if (!cancelled) setRooms(list);
      })
      .catch(() => {
        if (!cancelled) setRooms([]);
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveHkPropId]);

  const displayedRooms = effectiveHkPropId ? rooms : [];
  const filteredResidents = residents.filter(
    (r) => !effectiveLnPropId || r.property_id === effectiveLnPropId,
  );

  async function handleCreateHk(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveHkPropId || !hkTaskName.trim()) {
      toast.error('Property and task name are required.');
      return;
    }
    setSavingHk(true);
    try {
      await apiRequest('/operations/housekeeping', {
        method: 'POST',
        body: {
          propertyId: effectiveHkPropId,
          roomId: hkRoomId === 'NONE' ? undefined : hkRoomId,
          taskName: hkTaskName.trim(),
          scheduledAt: new Date(hkScheduledAt).toISOString(),
          assignedTo: hkAssignedTo === 'NONE' ? undefined : hkAssignedTo,
        },
      });
      toast.success('Housekeeping task created');
      setHkTaskName('');
      setHkRoomId('NONE');
      setHkAssignedTo('NONE');
      setHkOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create housekeeping task'));
    } finally {
      setSavingHk(false);
    }
  }

  async function handleUpdateHkStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!hkTarget || !hkNextStatus) return;
    setUpdatingHk(true);
    try {
      await apiRequest(`/operations/housekeeping/${hkTarget.id}/status`, {
        method: 'PATCH',
        body: { status: hkNextStatus },
      });
      toast.success('Housekeeping status updated');
      setHkTarget(null);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update housekeeping status'));
    } finally {
      setUpdatingHk(false);
    }
  }

  async function handleCreateLaundry(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveLnPropId || !lnResidentId || !lnItems.trim()) {
      toast.error('Property, resident, and items are required.');
      return;
    }
    setSavingLn(true);
    try {
      await apiRequest('/operations/laundry', {
        method: 'POST',
        body: {
          propertyId: effectiveLnPropId,
          residentId: lnResidentId,
          items: lnItems.trim(),
          charge: lnCharge ? Number(lnCharge) : undefined,
        },
      });
      toast.success('Laundry request created');
      setLnItems('');
      setLnCharge('');
      setLnOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create laundry request'));
    } finally {
      setSavingLn(false);
    }
  }

  async function handleUpdateLaundryStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!lnTarget || !lnNextStatus) return;
    setUpdatingLn(true);
    try {
      await apiRequest(`/operations/laundry/${lnTarget.id}/status`, {
        method: 'PATCH',
        body: { status: lnNextStatus },
      });
      toast.success('Laundry status updated');
      setLnTarget(null);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update laundry status'));
    } finally {
      setUpdatingLn(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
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
        {showHk && (
          <Button size="sm" variant="outline" onClick={() => setHkOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Add Housekeeping
          </Button>
        )}
        {showLaundry && (
          <Button
            size="sm"
            onClick={() => {
              if (!lnResidentId && filteredResidents[0]?.id) {
                setLnResidentId(filteredResidents[0].id);
              }
              setLnOpen(true);
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            New Laundry
          </Button>
        )}
      </div>

      {showHk && (
        <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 py-3">
            <CardTitle className="text-base font-semibold text-slate-900">
              Housekeeping Tasks ({hkTasks.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/70">
                  <TableHead>Task Name</TableHead>
                  <TableHead>Room</TableHead>
                  <TableHead>Scheduled At</TableHead>
                  <TableHead>Assigned To</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ) : hkTasks.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      No housekeeping tasks found.
                    </TableCell>
                  </TableRow>
                ) : (
                  hkTasks.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium text-slate-900">
                        {t.task_name}
                      </TableCell>
                      <TableCell className="text-sm text-slate-600">
                        {t.room_id ? roomMap.get(t.room_id) || 'Room' : 'Common'}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {formatDateTime(t.scheduled_at)}
                      </TableCell>
                      <TableCell className="text-sm text-slate-700">
                        {t.assigned_to
                          ? employeeMap.get(t.assigned_to) || 'Staff'
                          : 'Unassigned'}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={t.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setHkTarget(t);
                            setHkNextStatus(t.status);
                          }}
                        >
                          Update Status
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {showLaundry && (
        <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 py-3">
            <CardTitle className="text-base font-semibold text-slate-900">
              Laundry Requests ({laundryList.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/70">
                  <TableHead>Resident</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Charge</TableHead>
                  <TableHead>Created At</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ) : laundryList.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      No laundry requests found.
                    </TableCell>
                  </TableRow>
                ) : (
                  laundryList.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="font-medium text-slate-900">
                        {l.resident_name ||
                          residentMap.get(l.resident_id) ||
                          'Resident'}
                      </TableCell>
                      <TableCell className="text-sm text-slate-700">
                        {typeof l.items === 'string'
                          ? l.items
                          : JSON.stringify(l.items)}
                      </TableCell>
                      <TableCell className="font-mono text-sm text-slate-800">
                        {l.charge != null ? formatCurrency(l.charge) : '—'}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatDateTime(l.created_at)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={l.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setLnTarget(l);
                            setLnNextStatus(l.status);
                          }}
                        >
                          Update Status
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Create HK Modal */}
      <Dialog open={hkOpen} onOpenChange={setHkOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule Housekeeping Task</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateHk} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Property</Label>
                <Select
                  value={effectiveHkPropId}
                  onValueChange={(v) => {
                    if (v) {
                      setHkPropId(v);
                      setHkRoomId('NONE');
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
                <Label>Room (optional)</Label>
                <Select
                  value={hkRoomId}
                  onValueChange={(v) => {
                    if (v) setHkRoomId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Common Area</SelectItem>
                    {displayedRooms.map((rm) => (
                      <SelectItem key={rm.id} value={rm.id}>
                        Room {rm.room_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hkTask">Task Name</Label>
              <Input
                id="hkTask"
                placeholder="Deep Room Cleaning"
                value={hkTaskName}
                onChange={(e) => setHkTaskName(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="hkSched">Scheduled At</Label>
                <Input
                  id="hkSched"
                  type="datetime-local"
                  value={hkScheduledAt}
                  onChange={(e) => setHkScheduledAt(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Assigned To (optional)</Label>
                <Select
                  value={hkAssignedTo}
                  onValueChange={(v) => {
                    if (v) setHkAssignedTo(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Unassigned</SelectItem>
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setHkOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingHk}>
                {savingHk && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create Task
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Update HK Status */}
      <Dialog
        open={Boolean(hkTarget)}
        onOpenChange={(o) => {
          if (!o) setHkTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Update Housekeeping Status</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateHkStatus} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={hkNextStatus}
                onValueChange={(v) => {
                  if (v) setHkNextStatus(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options.housekeepingStatuses.map((s) => (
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
                onClick={() => setHkTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updatingHk}>
                {updatingHk && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Update
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Laundry Modal */}
      <Dialog open={lnOpen} onOpenChange={setLnOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New Laundry Request</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateLaundry} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Property</Label>
                <Select
                  value={effectiveLnPropId}
                  onValueChange={(v) => {
                    if (v) {
                      setLnPropId(v);
                      setLnResidentId('');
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
                  value={lnResidentId}
                  onValueChange={(v) => {
                    if (v) setLnResidentId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select resident" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredResidents.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lnItems">Items</Label>
                <Input
                  id="lnItems"
                  placeholder="4 shirts, 2 trousers"
                  value={lnItems}
                  onChange={(e) => setLnItems(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lnCharge">Charge (₹ optional)</Label>
                <Input
                  id="lnCharge"
                  type="number"
                  min={0}
                  placeholder="150"
                  value={lnCharge}
                  onChange={(e) => setLnCharge(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setLnOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingLn}>
                {savingLn && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Submit Request
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Update Laundry Status */}
      <Dialog
        open={Boolean(lnTarget)}
        onOpenChange={(o) => {
          if (!o) setLnTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Update Laundry Status</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateLaundryStatus} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={lnNextStatus}
                onValueChange={(v) => {
                  if (v) setLnNextStatus(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options.laundryStatuses.map((s) => (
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
                onClick={() => setLnTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updatingLn}>
                {updatingLn && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Update
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
