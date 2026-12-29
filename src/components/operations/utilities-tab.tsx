'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Gauge, Loader2, Plus, Receipt, RefreshCw, Zap } from 'lucide-react';
import { useMetadata } from '@/contexts/metadata-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  ElectricityBillItem,
  PropertyItem,
  RoomItem,
  UtilityMeterItem,
  UtilityMeterReadingItem,
  UtilityRateItem,
} from '@/types/api';
import { formatCurrency, formatDateTime } from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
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

interface UtilitiesTabProps {
  selectedPropertyId: string;
  properties: PropertyItem[];
}

export function UtilitiesTab({
  selectedPropertyId,
  properties,
}: UtilitiesTabProps) {
  const { options } = useMetadata();
  const [meters, setMeters] = useState<UtilityMeterItem[]>([]);
  const [rates, setRates] = useState<UtilityRateItem[]>([]);
  const [readings, setReadings] = useState<UtilityMeterReadingItem[]>([]);
  const [electricityBills, setElectricityBills] = useState<
    ElectricityBillItem[]
  >([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Meter
  const [meterOpen, setMeterOpen] = useState(false);
  const [mPropId, setMPropId] = useState('');
  const [mRoomId, setMRoomId] = useState('NONE');
  const [mType, setMType] = useState('');
  const [mNumber, setMNumber] = useState('');
  const [mInstalledOn, setMInstalledOn] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [savingMeter, setSavingMeter] = useState(false);

  // Add Rate
  const [rateOpen, setRateOpen] = useState(false);
  const [rPropId, setRPropId] = useState('');
  const [rMonth, setRMonth] = useState(new Date().toISOString().slice(0, 7));
  const [rPerUnit, setRPerUnit] = useState('');
  const [savingRate, setSavingRate] = useState(false);

  // Add Reading
  const [readingOpen, setReadingOpen] = useState(false);
  const [rdPropId, setRdPropId] = useState('');
  const [rdMeterId, setRdMeterId] = useState('');
  const [rdMonth, setRdMonth] = useState(new Date().toISOString().slice(0, 7));
  const [rdPrev, setRdPrev] = useState('');
  const [rdCurr, setRdCurr] = useState('');
  const [savingReading, setSavingReading] = useState(false);

  // Generate Electricity Bill Modal
  const [billReading, setBillReading] =
    useState<UtilityMeterReadingItem | null>(null);
  const [billRoomId, setBillRoomId] = useState('');
  const [billSplitMode, setBillSplitMode] = useState('');
  const [billDueDate, setBillDueDate] = useState(() =>
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  );
  const [generatingBill, setGeneratingBill] = useState(false);

  const meterMap = useMemo(() => {
    const map = new Map<string, UtilityMeterItem>();
    for (const m of meters) map.set(m.id, m);
    return map;
  }, [meters]);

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
      const [m, rt, rd, bills] = await Promise.all([
        apiRequest<UtilityMeterItem[]>(`/operations/utilities/meters${q}`),
        apiRequest<UtilityRateItem[]>(`/operations/utilities/rates${q}`),
        apiRequest<UtilityMeterReadingItem[]>(
          `/operations/utilities/meter-readings${q}`,
        ),
        apiRequest<ElectricityBillItem[]>(
          `/operations/utilities/electricity-bills${q}`,
        ).catch(() => []),
      ]);
      setMeters(m);
      setRates(rt);
      setReadings(rd);
      setElectricityBills(bills);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load utilities'));
    } finally {
      setLoading(false);
    }
  }, [selectedPropertyId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  const defaultPropId =
    selectedPropertyId !== 'ALL' ? selectedPropertyId : properties[0]?.id ?? '';
  const effectiveMPropId = mPropId || defaultPropId;
  const effectiveRPropId = rPropId || defaultPropId;
  const effectiveRdPropId = rdPropId || defaultPropId;

  useEffect(() => {
    if (!effectiveMPropId) return;
    let cancelled = false;
    apiRequest<RoomItem[]>(`/properties/${effectiveMPropId}/rooms`)
      .then((list) => {
        if (!cancelled) setRooms(list);
      })
      .catch(() => {
        if (!cancelled) setRooms([]);
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveMPropId]);

  const displayedRooms = effectiveMPropId ? rooms : [];

  async function handleCreateMeter(e: React.FormEvent) {
    e.preventDefault();
    const chosenType = mType || options.meterTypes[0] || '';
    if (!effectiveMPropId || !chosenType || !mNumber.trim() || !mInstalledOn) {
      toast.error('Property, meter type, number, and install date are required.');
      return;
    }
    setSavingMeter(true);
    try {
      await apiRequest('/operations/utilities/meters', {
        method: 'POST',
        body: {
          propertyId: effectiveMPropId,
          roomId: mRoomId === 'NONE' ? undefined : mRoomId,
          meterType: chosenType,
          meterNumber: mNumber.trim(),
          installedOn: mInstalledOn,
        },
      });
      toast.success('Meter added');
      setMNumber('');
      setMRoomId('NONE');
      setMeterOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to add meter'));
    } finally {
      setSavingMeter(false);
    }
  }

  async function handleCreateRate(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveRPropId || !rMonth || !rPerUnit) {
      toast.error('Property, effective month, and rate per unit are required.');
      return;
    }
    setSavingRate(true);
    try {
      await apiRequest('/operations/utilities/rates', {
        method: 'POST',
        body: {
          propertyId: effectiveRPropId,
          effectiveMonth: rMonth.length === 7 ? `${rMonth}-01` : rMonth,
          ratePerUnit: Number(rPerUnit),
        },
      });
      toast.success('Utility rate saved');
      setRPerUnit('');
      setRateOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save rate'));
    } finally {
      setSavingRate(false);
    }
  }

  async function handleCreateReading(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveRdPropId || !rdMeterId || !rdMonth || rdPrev === '' || rdCurr === '') {
      toast.error('All meter reading fields are required.');
      return;
    }
    setSavingReading(true);
    try {
      await apiRequest('/operations/utilities/meter-readings', {
        method: 'POST',
        body: {
          propertyId: effectiveRdPropId,
          meterId: rdMeterId,
          billingMonth: rdMonth.length === 7 ? `${rdMonth}-01` : rdMonth,
          previousReading: Number(rdPrev),
          currentReading: Number(rdCurr),
        },
      });
      toast.success('Meter reading recorded');
      setRdPrev('');
      setRdCurr('');
      setReadingOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to record reading'));
    } finally {
      setSavingReading(false);
    }
  }

  async function handleGenerateBill(e: React.FormEvent) {
    e.preventDefault();
    if (!billReading) return;
    const chosenSplit =
      billSplitMode || options.electricitySplitModes[0] || 'ROOM_INVOICE';
    if (!billRoomId || !billDueDate) {
      toast.error('Room and due date are required to generate electricity bill.');
      return;
    }
    setGeneratingBill(true);
    try {
      await apiRequest('/operations/utilities/electricity-bills', {
        method: 'POST',
        body: {
          propertyId: billReading.property_id,
          roomId: billRoomId,
          readingId: billReading.id,
          splitMode: chosenSplit,
          dueDate: billDueDate,
        },
      });
      toast.success('Electricity bill generated and split');
      setBillReading(null);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate electricity bill'));
    } finally {
      setGeneratingBill(false);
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
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (!mType && options.meterTypes[0]) setMType(options.meterTypes[0]);
            setMeterOpen(true);
          }}
        >
          <Gauge className="mr-1.5 h-4 w-4" />
          Add Meter
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setRateOpen(true)}
        >
          <Zap className="mr-1.5 h-4 w-4" />
          Set Rate
        </Button>
        <Button
          size="sm"
          onClick={() => {
            if (!rdMeterId && meters[0]?.id) setRdMeterId(meters[0].id);
            setReadingOpen(true);
          }}
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Record Reading
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Meters */}
        <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 py-3">
            <CardTitle className="text-base font-semibold text-slate-900">
              Utility Meters ({meters.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/70">
                  <TableHead>Meter No</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Room</TableHead>
                  <TableHead>Installed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ) : meters.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      No meters configured.
                    </TableCell>
                  </TableRow>
                ) : (
                  meters.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="font-mono text-xs font-semibold text-slate-900">
                        {m.meter_number}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{m.meter_type}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-slate-600">
                        {m.room_number ||
                          (m.room_id ? roomMap.get(m.room_id) : null) ||
                          'Common'}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {m.installed_on?.slice(0, 10) || '—'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Rates */}
        <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 py-3">
            <CardTitle className="text-base font-semibold text-slate-900">
              Unit Rates ({rates.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/70">
                  <TableHead>Effective Month</TableHead>
                  <TableHead className="text-right">Rate / Unit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={2}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ) : rates.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={2}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      No utility rates set.
                    </TableCell>
                  </TableRow>
                ) : (
                  rates.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono text-sm text-slate-800">
                        {r.effective_month?.slice(0, 7) || r.effective_month}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm font-semibold text-slate-900">
                        {formatCurrency(r.rate_per_unit)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Readings */}
      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 py-3">
          <CardTitle className="text-base font-semibold text-slate-900">
            Meter Readings ({readings.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70">
                <TableHead>Meter</TableHead>
                <TableHead>Billing Month</TableHead>
                <TableHead className="text-right">Previous</TableHead>
                <TableHead className="text-right">Current</TableHead>
                <TableHead className="text-right">Units Consumed</TableHead>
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
              ) : readings.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No meter readings recorded.
                  </TableCell>
                </TableRow>
              ) : (
                readings.map((rd) => {
                  const meterObj = meterMap.get(rd.meter_id);
                  const meterLabel =
                    rd.meter_number ||
                    (meterObj
                      ? `${meterObj.meter_number} (${meterObj.meter_type})`
                      : 'Meter');
                  const units =
                    rd.units_consumed ??
                    Number(rd.current_reading) - Number(rd.previous_reading);
                  return (
                    <TableRow key={rd.id}>
                      <TableCell className="font-mono text-xs font-medium text-slate-900">
                        {meterLabel}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {rd.billing_month?.slice(0, 7) || rd.billing_month}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm text-slate-700">
                        {rd.previous_reading}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm text-slate-700">
                        {rd.current_reading}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm font-semibold text-blue-700">
                        {units}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const inferredRoom =
                              rd.room_id ||
                              meterObj?.room_id ||
                              displayedRooms[0]?.id ||
                              '';
                            setBillReading(rd);
                            setBillRoomId(inferredRoom);
                            setBillSplitMode(
                              options.electricitySplitModes[0] || 'ROOM_INVOICE',
                            );
                          }}
                        >
                          <Receipt className="mr-1.5 h-3.5 w-3.5" />
                          Generate Electricity Bill
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Generated Electricity Bills */}
      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 py-3">
          <CardTitle className="text-base font-semibold text-slate-900">
            Generated Electricity Bills ({electricityBills.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70">
                <TableHead>Room</TableHead>
                <TableHead>Split Mode</TableHead>
                <TableHead className="text-right">Units</TableHead>
                <TableHead className="text-right">Rate / Unit</TableHead>
                <TableHead className="text-right">Total Amount</TableHead>
                <TableHead>Created At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ) : electricityBills.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No electricity bills generated yet.
                  </TableCell>
                </TableRow>
              ) : (
                electricityBills.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-medium text-slate-900">
                      {b.room_number ||
                        (b.room_id ? roomMap.get(b.room_id) : null) ||
                        'Common'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="font-mono text-xs">
                        {b.split_mode}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-slate-700">
                      {b.units_snapshot}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-slate-700">
                      {formatCurrency(b.rate_snapshot)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm font-semibold text-slate-900">
                      {formatCurrency(b.total_amount)}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDateTime(b.created_at)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add Meter Modal */}
      <Dialog open={meterOpen} onOpenChange={setMeterOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Utility Meter</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateMeter} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Property</Label>
                <Select
                  value={effectiveMPropId}
                  onValueChange={(v) => {
                    if (v) {
                      setMPropId(v);
                      setMRoomId('NONE');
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
                  value={mRoomId}
                  onValueChange={(v) => {
                    if (v) setMRoomId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Common Meter</SelectItem>
                    {displayedRooms.map((rm) => (
                      <SelectItem key={rm.id} value={rm.id}>
                        Room {rm.room_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Meter Type</Label>
                <Select
                  value={mType || options.meterTypes[0] || ''}
                  onValueChange={(v) => {
                    if (v) setMType(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {options.meterTypes.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mNum">Meter Number</Label>
                <Input
                  id="mNum"
                  placeholder="MTR-101"
                  value={mNumber}
                  onChange={(e) => setMNumber(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mDate">Installed On</Label>
                <Input
                  id="mDate"
                  type="date"
                  value={mInstalledOn}
                  onChange={(e) => setMInstalledOn(e.target.value)}
                  required
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setMeterOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingMeter}>
                {savingMeter && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Meter
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Set Rate Modal */}
      <Dialog open={rateOpen} onOpenChange={setRateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Set Utility Rate</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateRate} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Property</Label>
              <Select
                value={effectiveRPropId}
                onValueChange={(v) => {
                  if (v) setRPropId(v);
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
                <Label htmlFor="rMonth">Effective Month</Label>
                <Input
                  id="rMonth"
                  type="month"
                  value={rMonth}
                  onChange={(e) => setRMonth(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rUnit">Rate Per Unit (₹)</Label>
                <Input
                  id="rUnit"
                  type="number"
                  step="0.01"
                  min={0}
                  placeholder="9.5"
                  value={rPerUnit}
                  onChange={(e) => setRPerUnit(e.target.value)}
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingRate}>
                {savingRate && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Rate
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Record Reading Modal */}
      <Dialog open={readingOpen} onOpenChange={setReadingOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Record Meter Reading</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateReading} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Property</Label>
                <Select
                  value={effectiveRdPropId}
                  onValueChange={(v) => {
                    if (v) setRdPropId(v);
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
                <Label>Meter</Label>
                <Select
                  value={rdMeterId}
                  onValueChange={(v) => {
                    if (v) setRdMeterId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select meter" />
                  </SelectTrigger>
                  <SelectContent>
                    {meters.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.meter_number} ({m.meter_type})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="rdMonth">Billing Month</Label>
                <Input
                  id="rdMonth"
                  type="month"
                  value={rdMonth}
                  onChange={(e) => setRdMonth(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rdPrev">Previous</Label>
                <Input
                  id="rdPrev"
                  type="number"
                  min={0}
                  value={rdPrev}
                  onChange={(e) => setRdPrev(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rdCurr">Current</Label>
                <Input
                  id="rdCurr"
                  type="number"
                  min={0}
                  value={rdCurr}
                  onChange={(e) => setRdCurr(e.target.value)}
                  required
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReadingOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingReading}>
                {savingReading && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Reading
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Generate Electricity Bill Modal */}
      <Dialog
        open={Boolean(billReading)}
        onOpenChange={(o) => {
          if (!o) setBillReading(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Generate Electricity Bill</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleGenerateBill} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Room</Label>
              <Select
                value={billRoomId}
                onValueChange={(v) => {
                  if (v) setBillRoomId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select room" />
                </SelectTrigger>
                <SelectContent>
                  {displayedRooms.map((rm) => (
                    <SelectItem key={rm.id} value={rm.id}>
                      Room {rm.room_number}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Split Mode</Label>
                <Select
                  value={
                    billSplitMode ||
                    options.electricitySplitModes[0] ||
                    'ROOM_INVOICE'
                  }
                  onValueChange={(v) => {
                    if (v) setBillSplitMode(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {options.electricitySplitModes.map((mode) => (
                      <SelectItem key={mode} value={mode}>
                        {mode}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="billDueDate">Due Date</Label>
                <Input
                  id="billDueDate"
                  type="date"
                  value={billDueDate}
                  onChange={(e) => setBillDueDate(e.target.value)}
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBillReading(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={generatingBill}>
                {generatingBill && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Generate Bill
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
