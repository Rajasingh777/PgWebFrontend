'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  FileMinus,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useMetadata } from '@/contexts/metadata-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  FeeTypeItem,
  InvoiceItem,
  InvoiceItemInput,
  PropertyItem,
  ResidentItem,
  RoomItem,
} from '@/types/api';
import { OrgShell } from '@/components/org-shell';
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

function InvoicesContent() {
  const { selectedTenantId, selectedPropertyId, setSelectedPropertyId } =
    useAuth();
  const { options } = useMetadata();
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [feeTypes, setFeeTypes] = useState<FeeTypeItem[]>([]);
  const [residents, setResidents] = useState<ResidentItem[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const propertyFilter = selectedPropertyId;
  const setPropertyFilter = setSelectedPropertyId;
  const [scopeFilter, setScopeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Create invoice modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [propId, setPropId] = useState('');
  const [billingScope, setBillingScope] = useState<'RESIDENT' | 'ROOM'>(
    'RESIDENT',
  );
  const [residentId, setResidentId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [issueDate, setIssueDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
  );
  const [items, setItems] = useState<InvoiceItemInput[]>([]);

  // Credit note modal
  const [cnTarget, setCnTarget] = useState<InvoiceItem | null>(null);
  const [cnNo, setCnNo] = useState('');
  const [cnAmount, setCnAmount] = useState('');
  const [cnReason, setCnReason] = useState('');
  const [issuingCn, setIssuingCn] = useState(false);

  // Record Payment modal from invoice row
  const [payTarget, setPayTarget] = useState<InvoiceItem | null>(null);
  const [payResId, setPayResId] = useState('');
  const [payAmt, setPayAmt] = useState('');
  const [payMethod, setPayMethod] = useState('UPI');
  const [payIdemKey, setPayIdemKey] = useState(() => `idem-pay-${Date.now()}`);
  const [recordingPay, setRecordingPay] = useState(false);

  const loadRooms = useCallback(async (propertyId: string) => {
    if (!propertyId) {
      setRooms([]);
      return;
    }
    try {
      const rms = await apiRequest<RoomItem[]>(
        `/properties/${propertyId}/rooms`,
      );
      setRooms(rms);
      setRoomId(rms[0]?.id ?? '');
    } catch {
      setRooms([]);
    }
  }, []);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (propertyFilter !== 'ALL') params.set('propertyId', propertyFilter);
      if (scopeFilter !== 'ALL') params.set('billingScope', scopeFilter);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      const qs = params.toString() ? `?${params.toString()}` : '';
      const [props, fts, resList, invs] = await Promise.all([
        apiRequest<PropertyItem[]>('/properties').catch(() => []),
        apiRequest<FeeTypeItem[]>('/finance/fee-types').catch(() => []),
        apiRequest<ResidentItem[]>('/residents').catch(() => []),
        apiRequest<InvoiceItem[]>(`/finance/invoices${qs}`),
      ]);
      setProperties(props);
      setFeeTypes(fts);
      setResidents(resList);
      setInvoices(invs);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load invoices'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, propertyFilter, scopeFilter, statusFilter, searchQuery]);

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
    setBillingScope('RESIDENT');
    setResidentId(residents[0]?.id ?? '');
    setInvoiceNo(`INV-${Date.now().toString().slice(-6)}`);
    setItems([
      {
        feeTypeId: feeTypes[0]?.id ?? '',
        description: 'Monthly Rent',
        quantity: 1,
        unitRate: 9500,
        amount: 9500,
      },
    ]);
    if (defaultProp) await loadRooms(defaultProp);
    setCreateOpen(true);
  }

  function updateLineItem(
    idx: number,
    patch: Partial<InvoiceItemInput>,
  ) {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const next = { ...item, ...patch };
        if (patch.quantity !== undefined || patch.unitRate !== undefined) {
          next.amount = Number(next.quantity) * Number(next.unitRate);
        }
        return next;
      }),
    );
  }

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!propId || items.length === 0) {
      toast.error('Property and at least one invoice line item are required.');
      return;
    }
    setCreating(true);
    try {
      await apiRequest('/finance/invoices', {
        method: 'POST',
        body: {
          propertyId: propId,
          billingScope,
          residentId: billingScope === 'RESIDENT' ? residentId : undefined,
          roomId: billingScope === 'ROOM' ? roomId : undefined,
          invoiceNo: invoiceNo.trim(),
          issueDate,
          dueDate,
          items,
        },
      });
      toast.success(`Invoice ${invoiceNo} issued`);
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to issue invoice'));
    } finally {
      setCreating(false);
    }
  }

  async function handleIssueCreditNote(e: React.FormEvent) {
    e.preventDefault();
    if (!cnTarget) return;
    setIssuingCn(true);
    try {
      await apiRequest('/finance/credit-notes', {
        method: 'POST',
        body: {
          invoiceId: cnTarget.id,
          noteNo: cnNo.trim(),
          amount: Number(cnAmount),
          reason: cnReason.trim(),
        },
      });
      toast.success(`Credit note ${cnNo} issued`);
      setCnTarget(null);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to issue credit note'));
    } finally {
      setIssuingCn(false);
    }
  }

  async function handleRecordInvoicePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payTarget || !payResId || !payAmt) return;
    setRecordingPay(true);
    try {
      await apiRequest('/finance/payments', {
        method: 'POST',
        body: {
          propertyId: payTarget.property_id,
          residentId: payResId,
          amount: Number(payAmt),
          method: payMethod,
          idempotencyKey: payIdemKey.trim(),
          invoiceId: payTarget.id,
        },
      });
      toast.success(`Payment ₹${payAmt} recorded for ${payTarget.invoice_no}`);
      setPayTarget(null);
      setPayIdemKey(`idem-pay-${Date.now()}`);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to record payment'));
    } finally {
      setRecordingPay(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        description="Dual-scope RESIDENT and ROOM invoices with live outstanding balance."
        actions={
          <>
            <Select
              value={propertyFilter}
              onValueChange={(v) => {
                if (v) setPropertyFilter(v);
              }}
            >
              <SelectTrigger className="w-44 bg-white">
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
              Issue Invoice
            </Button>
          </>
        }
      />

      {/* Server-side Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-60">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search invoice no..."
            className="bg-white pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Select
          value={scopeFilter}
          onValueChange={(v) => {
            if (v) setScopeFilter(v);
          }}
        >
          <SelectTrigger className="w-40 bg-white">
            <SelectValue placeholder="All Scopes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Scopes</SelectItem>
            {(options.billingScopes.length > 0
              ? options.billingScopes
              : [
                  { value: 'RESIDENT', label: 'Resident-wise' },
                  { value: 'ROOM', label: 'Room-wise' },
                ]
            ).map((b) => (
              <SelectItem key={b.value} value={b.value}>
                {b.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            if (v) setStatusFilter(v);
          }}
        >
          <SelectTrigger className="w-40 bg-white">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Status</SelectItem>
            <SelectItem value="ISSUED">ISSUED</SelectItem>
            <SelectItem value="PAID">PAID</SelectItem>
            <SelectItem value="PARTIALLY_PAID">PARTIALLY_PAID</SelectItem>
            <SelectItem value="VOID">VOID</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice No</TableHead>
                <TableHead>Scope &amp; Target</TableHead>
                <TableHead>Issue / Due</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : invoices.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No invoices found.
                  </TableCell>
                </TableRow>
              ) : (
                invoices.map((inv) => {
                  const resName =
                    inv.resident_name ??
                    (inv.resident_id
                      ? residents.find((r) => r.id === inv.resident_id)
                          ?.full_name
                      : null);
                  const rmNum =
                    inv.room_number ??
                    (inv.room_id
                      ? rooms.find((rm) => rm.id === inv.room_id)?.room_number
                      : null);
                  const propName = properties.find(
                    (p) => p.id === inv.property_id,
                  )?.name;
                  const targetLabel =
                    resName ?? (rmNum ? `Room ${rmNum}` : propName) ?? '—';
                  return (
                  <TableRow key={inv.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {inv.invoice_no}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="secondary">{inv.billing_scope}</Badge>
                        <span className="text-xs font-medium text-slate-700">
                          {targetLabel}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {inv.issue_date?.slice(0, 10)} →{' '}
                      {inv.due_date?.slice(0, 10)}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      ₹{inv.total_amount}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-amber-700">
                      ₹{inv.outstanding}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={inv.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {Number(inv.outstanding) > 0 && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setPayTarget(inv);
                              setPayResId(
                                inv.resident_id ?? residents[0]?.id ?? '',
                              );
                              setPayAmt(String(inv.outstanding));
                              setPayIdemKey(`idem-pay-${Date.now()}`);
                            }}
                          >
                            <Wallet className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                            Pay
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setCnTarget(inv);
                            setCnNo(`CN-${Date.now().toString().slice(-5)}`);
                            setCnAmount('500');
                            setCnReason('');
                          }}
                        >
                          <FileMinus className="mr-1 h-3.5 w-3.5" />
                          Credit Note
                        </Button>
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

      {/* Issue Invoice Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Issue Invoice</DialogTitle>
            <DialogDescription>
              Create and issue a RESIDENT-wise or ROOM-wise invoice.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateInvoice} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Property</Label>
                <Select
                  value={propId}
                  onValueChange={(v) => {
                    if (v) {
                      setPropId(v);
                      void loadRooms(v);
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
                <Label>Billing Scope</Label>
                <Select
                  value={billingScope}
                  onValueChange={(v) => {
                    if (v) setBillingScope(v as 'RESIDENT' | 'ROOM');
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(options.billingScopes.length > 0
                      ? options.billingScopes
                      : [
                          { value: 'RESIDENT', label: 'Resident-wise' },
                          { value: 'ROOM', label: 'Room-wise' },
                        ]
                    ).map((b) => (
                      <SelectItem key={b.value} value={b.value}>
                        {b.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {billingScope === 'RESIDENT' ? (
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
            ) : (
              <div className="space-y-1.5">
                <Label>Room</Label>
                <Select
                  value={roomId}
                  onValueChange={(v) => {
                    if (v) setRoomId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select room" />
                  </SelectTrigger>
                  <SelectContent>
                    {rooms.map((rm) => (
                      <SelectItem key={rm.id} value={rm.id}>
                        Room {rm.room_number} ({rm.building_name})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="invNo">Invoice No</Label>
                <Input
                  id="invNo"
                  value={invoiceNo}
                  onChange={(e) => setInvoiceNo(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="issDate">Issue Date</Label>
                <Input
                  id="issDate"
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dueDate">Due Date</Label>
                <Input
                  id="dueDate"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Line Items</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setItems((prev) => [
                      ...prev,
                      {
                        feeTypeId: feeTypes[0]?.id ?? '',
                        description: '',
                        quantity: 1,
                        unitRate: 0,
                        amount: 0,
                      },
                    ])
                  }
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add Line
                </Button>
              </div>

              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 rounded-lg border border-slate-200 p-2.5 sm:grid-cols-12"
                >
                  <div className="sm:col-span-3">
                    <Select
                      value={item.feeTypeId}
                      onValueChange={(v) => {
                        if (v) updateLineItem(idx, { feeTypeId: v });
                      }}
                    >
                      <SelectTrigger className="text-xs">
                        <SelectValue placeholder="Fee Type" />
                      </SelectTrigger>
                      <SelectContent>
                        {feeTypes.map((ft) => (
                          <SelectItem key={ft.id} value={ft.id}>
                            {ft.code}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-4">
                    <Input
                      placeholder="Description"
                      className="text-xs"
                      value={item.description}
                      onChange={(e) =>
                        updateLineItem(idx, { description: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      type="number"
                      placeholder="Qty"
                      className="text-xs"
                      value={item.quantity}
                      onChange={(e) =>
                        updateLineItem(idx, {
                          quantity: Number(e.target.value),
                        })
                      }
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      type="number"
                      placeholder="Rate"
                      className="text-xs"
                      value={item.unitRate}
                      onChange={(e) =>
                        updateLineItem(idx, {
                          unitRate: Number(e.target.value),
                        })
                      }
                      required
                    />
                  </div>
                  <div className="flex items-center justify-end sm:col-span-1">
                    {items.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-500" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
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
                Issue Invoice
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Credit Note Dialog */}
      <Dialog
        open={Boolean(cnTarget)}
        onOpenChange={(o) => {
          if (!o) setCnTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Issue Credit Note</DialogTitle>
            <DialogDescription>
              Adjust issued invoice {cnTarget?.invoice_no}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleIssueCreditNote} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cnNo">Credit Note No</Label>
              <Input
                id="cnNo"
                value={cnNo}
                onChange={(e) => setCnNo(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cnAmt">Amount (₹)</Label>
              <Input
                id="cnAmt"
                type="number"
                min={1}
                value={cnAmount}
                onChange={(e) => setCnAmount(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cnReason">Reason</Label>
              <Input
                id="cnReason"
                placeholder="Goodwill discount adjustment"
                value={cnReason}
                onChange={(e) => setCnReason(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCnTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={issuingCn}>
                {issuingCn && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Issue Credit Note
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Record Payment Dialog */}
      <Dialog
        open={Boolean(payTarget)}
        onOpenChange={(o) => {
          if (!o) setPayTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>
              Invoice {payTarget?.invoice_no} (Due: ₹{payTarget?.outstanding})
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRecordInvoicePayment} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Resident</Label>
              <Select
                value={payResId}
                onValueChange={(v) => {
                  if (v) setPayResId(v);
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
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ipAmt">Amount (₹)</Label>
                <Input
                  id="ipAmt"
                  type="number"
                  min={1}
                  value={payAmt}
                  onChange={(e) => setPayAmt(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Method</Label>
                <Select
                  value={payMethod}
                  onValueChange={(v) => {
                    if (v) setPayMethod(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(options.paymentMethods.length > 0
                      ? options.paymentMethods
                      : ['UPI', 'CASH', 'BANK', 'GATEWAY', 'CHEQUE']
                    ).map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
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
                onClick={() => setPayTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={recordingPay}>
                {recordingPay && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Record Payment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function InvoicesPage() {
  return (
    <OrgShell>
      <InvoicesContent />
    </OrgShell>
  );
}
