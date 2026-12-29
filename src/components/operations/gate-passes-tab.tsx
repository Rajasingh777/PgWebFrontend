'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Plus, RefreshCw } from 'lucide-react';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  GatePassItem,
  GatePassStatus,
  PropertyItem,
  ResidentItem,
} from '@/types/api';
import { formatDateTime, StatusBadge } from '@/components/shared-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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

interface GatePassesTabProps {
  selectedPropertyId: string;
  properties: PropertyItem[];
  residents: ResidentItem[];
}

export function GatePassesTab({
  selectedPropertyId,
  properties,
  residents,
}: GatePassesTabProps) {
  const [gatePasses, setGatePasses] = useState<GatePassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [propId, setPropId] = useState('');
  const [residentId, setResidentId] = useState('');
  const [reason, setReason] = useState('');
  const [exitAt, setExitAt] = useState(new Date().toISOString().slice(0, 16));
  const [expectedReturnAt, setExpectedReturnAt] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 16),
  );
  const [saving, setSaving] = useState(false);

  const residentMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of residents) map.set(r.id, r.full_name);
    return map;
  }, [residents]);

  const loadGatePasses = useCallback(async () => {
    setLoading(true);
    try {
      const q =
        selectedPropertyId !== 'ALL' ? `?propertyId=${selectedPropertyId}` : '';
      const data = await apiRequest<GatePassItem[]>(
        `/operations/gate-passes${q}`,
      );
      setGatePasses(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load gate passes'));
    } finally {
      setLoading(false);
    }
  }, [selectedPropertyId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadGatePasses();
    }, 0);
    return () => clearTimeout(id);
  }, [loadGatePasses]);

  const defaultPropId =
    selectedPropertyId !== 'ALL' ? selectedPropertyId : properties[0]?.id ?? '';
  const effectivePropId = propId || defaultPropId;

  const filteredResidents = residents.filter(
    (r) => !effectivePropId || r.property_id === effectivePropId,
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!effectivePropId || !residentId || !reason.trim()) {
      toast.error('Property, resident, and reason are required.');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/operations/gate-passes', {
        method: 'POST',
        body: {
          propertyId: effectivePropId,
          residentId,
          reason: reason.trim(),
          exitAt: new Date(exitAt).toISOString(),
          expectedReturnAt: new Date(expectedReturnAt).toISOString(),
        },
      });
      toast.success('Gate pass created');
      setReason('');
      setCreateOpen(false);
      await loadGatePasses();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create gate pass'));
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(id: string, status: GatePassStatus) {
    setActingId(id);
    try {
      await apiRequest(`/operations/gate-passes/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      toast.success(`Gate pass updated to ${status}`);
      await loadGatePasses();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update gate pass status'));
    } finally {
      setActingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadGatePasses()}
          disabled={loading}
        >
          <RefreshCw
            className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
          />
          Refresh
        </Button>
        <Button
          size="sm"
          onClick={() => {
            if (!residentId && filteredResidents[0]?.id) {
              setResidentId(filteredResidents[0].id);
            }
            setCreateOpen(true);
          }}
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Issue Gate Pass
        </Button>
      </div>

      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70">
                <TableHead>Resident Name</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Exit At</TableHead>
                <TableHead>Expected Return</TableHead>
                <TableHead>Returned At</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : gatePasses.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No gate passes found.
                  </TableCell>
                </TableRow>
              ) : (
                gatePasses.map((g) => (
                  <TableRow key={g.id} className="hover:bg-slate-50/60">
                    <TableCell className="font-medium text-slate-900">
                      {g.resident_name ||
                        residentMap.get(g.resident_id) ||
                        'Resident'}
                    </TableCell>
                    <TableCell className="text-sm text-slate-700">
                      {g.reason}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {formatDateTime(g.exit_at)}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {formatDateTime(g.expected_return_at)}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {g.returned_at ? formatDateTime(g.returned_at) : '—'}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={g.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {g.status === 'REQUESTED' && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={actingId === g.id}
                              onClick={() =>
                                void handleStatusChange(g.id, 'APPROVED')
                              }
                            >
                              Approve
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={actingId === g.id}
                              onClick={() =>
                                void handleStatusChange(g.id, 'REJECTED')
                              }
                            >
                              Reject
                            </Button>
                          </>
                        )}
                        {g.status === 'APPROVED' && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={actingId === g.id}
                            onClick={() =>
                              void handleStatusChange(g.id, 'EXITED')
                            }
                          >
                            Mark Exited
                          </Button>
                        )}
                        {g.status === 'EXITED' && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={actingId === g.id}
                            onClick={() =>
                              void handleStatusChange(g.id, 'RETURNED')
                            }
                          >
                            Mark Returned
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Issue Gate Pass</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Property</Label>
                <Select
                  value={effectivePropId}
                  onValueChange={(v) => {
                    if (v) {
                      setPropId(v);
                      setResidentId('');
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
                    {filteredResidents.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gpReason">Reason</Label>
              <Input
                id="gpReason"
                placeholder="Weekend home visit"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="gpExit">Exit At</Label>
                <Input
                  id="gpExit"
                  type="datetime-local"
                  value={exitAt}
                  onChange={(e) => setExitAt(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gpReturn">Expected Return</Label>
                <Input
                  id="gpReturn"
                  type="datetime-local"
                  value={expectedReturnAt}
                  onChange={(e) => setExpectedReturnAt(e.target.value)}
                  required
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
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Gate Pass
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
