'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, LogOut, Plus, RefreshCw } from 'lucide-react';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { PropertyItem, ResidentItem, VisitorLogItem } from '@/types/api';
import { formatDateTime } from '@/components/shared-ui';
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

interface VisitorsTabProps {
  selectedPropertyId: string;
  properties: PropertyItem[];
  residents: ResidentItem[];
}

export function VisitorsTab({
  selectedPropertyId,
  properties,
  residents,
}: VisitorsTabProps) {
  const [visitors, setVisitors] = useState<VisitorLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [exitingId, setExitingId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [propId, setPropId] = useState('');
  const [residentId, setResidentId] = useState('');
  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [purpose, setPurpose] = useState('');
  const [saving, setSaving] = useState(false);

  const residentMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of residents) map.set(r.id, r.full_name);
    return map;
  }, [residents]);

  const loadVisitors = useCallback(async () => {
    setLoading(true);
    try {
      const q =
        selectedPropertyId !== 'ALL' ? `?propertyId=${selectedPropertyId}` : '';
      const data = await apiRequest<VisitorLogItem[]>(
        `/operations/visitors${q}`,
      );
      setVisitors(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load visitors'));
    } finally {
      setLoading(false);
    }
  }, [selectedPropertyId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadVisitors();
    }, 0);
    return () => clearTimeout(id);
  }, [loadVisitors]);

  const defaultPropId =
    selectedPropertyId !== 'ALL' ? selectedPropertyId : properties[0]?.id ?? '';
  const effectivePropId = propId || defaultPropId;

  const filteredResidents = residents.filter(
    (r) => !effectivePropId || r.property_id === effectivePropId,
  );

  async function handleLogVisitor(e: React.FormEvent) {
    e.preventDefault();
    if (!effectivePropId || !residentId || !visitorName.trim()) {
      toast.error('Property, resident, and visitor name are required.');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/operations/visitors/log', {
        method: 'POST',
        body: {
          propertyId: effectivePropId,
          residentId,
          visitorName: visitorName.trim(),
          visitorPhone: visitorPhone.trim() || undefined,
          purpose: purpose.trim() || undefined,
        },
      });
      toast.success('Visitor logged');
      setVisitorName('');
      setVisitorPhone('');
      setPurpose('');
      setCreateOpen(false);
      await loadVisitors();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to log visitor'));
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkExit(id: string) {
    setExitingId(id);
    try {
      await apiRequest(`/operations/visitors/${id}/exit`, {
        method: 'PATCH',
      });
      toast.success('Visitor exit recorded');
      await loadVisitors();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to mark visitor exit'));
    } finally {
      setExitingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadVisitors()}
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
          Log Visitor
        </Button>
      </div>

      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70">
                <TableHead>Visitor Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Resident Name</TableHead>
                <TableHead>Purpose</TableHead>
                <TableHead>Entry At</TableHead>
                <TableHead>Exit At</TableHead>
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
              ) : visitors.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No visitor logs found.
                  </TableCell>
                </TableRow>
              ) : (
                visitors.map((v) => (
                  <TableRow key={v.id} className="hover:bg-slate-50/60">
                    <TableCell className="font-medium text-slate-900">
                      {v.visitor_name || v.name || 'Visitor'}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-600">
                      {v.visitor_phone || v.phone || '—'}
                    </TableCell>
                    <TableCell className="text-sm text-slate-800">
                      {v.resident_name ||
                        residentMap.get(v.resident_id) ||
                        'Resident'}
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {v.purpose || '—'}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {formatDateTime(v.entry_at)}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {v.exit_at ? formatDateTime(v.exit_at) : 'In Premises'}
                    </TableCell>
                    <TableCell className="text-right">
                      {!v.exit_at && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={exitingId === v.id}
                          onClick={() => void handleMarkExit(v.id)}
                        >
                          {exitingId === v.id ? (
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <LogOut className="mr-1.5 h-3.5 w-3.5" />
                          )}
                          Mark Exit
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
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Log Visitor</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleLogVisitor} className="space-y-4">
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="visName">Visitor Name</Label>
                <Input
                  id="visName"
                  placeholder="Amit Sharma"
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="visPhone">Phone (optional)</Label>
                <Input
                  id="visPhone"
                  placeholder="+919876543210"
                  value={visitorPhone}
                  onChange={(e) => setVisitorPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="visPurpose">Purpose (optional)</Label>
              <Input
                id="visPurpose"
                placeholder="Parent visit"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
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
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Log Visitor
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
