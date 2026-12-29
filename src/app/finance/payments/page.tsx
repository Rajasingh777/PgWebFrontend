'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useMetadata } from '@/contexts/metadata-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  InvoiceItem,
  PaymentMethod,
  PaymentResponse,
  PropertyItem,
  ResidentItem,
} from '@/types/api';
import { OrgShell } from '@/components/org-shell';
import {
  formatCurrency,
  formatDateTime,
  PageHeader,
  StatusBadge,
} from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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

const METHODS: PaymentMethod[] = ['UPI', 'CASH', 'BANK', 'GATEWAY', 'CHEQUE'];

function PaymentsContent() {
  const { selectedTenantId, selectedPropertyId } = useAuth();
  const { options } = useMetadata();
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [residents, setResidents] = useState<ResidentItem[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [payments, setPayments] = useState<PaymentResponse[]>([]);
  const [activeTab, setActiveTab] = useState<'history' | 'payment' | 'refund'>(
    'history',
  );
  const [loading, setLoading] = useState(true);

  // Payment form
  const [payPropId, setPayPropId] = useState('');
  const [payResidentId, setPayResidentId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payInvoiceId, setPayInvoiceId] = useState('NONE');
  const [payIdemKey, setPayIdemKey] = useState(() => crypto.randomUUID());
  const [recordingPay, setRecordingPay] = useState(false);
  const [lastPayment, setLastPayment] = useState<PaymentResponse | null>(null);

  // Refund form
  const [refPaymentId, setRefPaymentId] = useState('');
  const [refAmount, setRefAmount] = useState('');
  const [refReason, setRefReason] = useState('');
  const [refIdemKey, setRefIdemKey] = useState(() => crypto.randomUUID());
  const [recordingRef, setRecordingRef] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const qs =
        selectedPropertyId !== 'ALL'
          ? `?propertyId=${encodeURIComponent(selectedPropertyId)}`
          : '';
      const [props, resList, invs, payList] = await Promise.all([
        apiRequest<PropertyItem[]>('/properties').catch(() => []),
        apiRequest<ResidentItem[]>(`/residents${qs}`).catch(() => []),
        apiRequest<InvoiceItem[]>(`/finance/invoices${qs}`).catch(() => []),
        apiRequest<PaymentResponse[]>(`/finance/payments${qs}`).catch(() => []),
      ]);
      setProperties(props);
      setResidents(resList);
      setInvoices(invs);
      setPayments(payList);
      if (selectedPropertyId !== 'ALL') {
        setPayPropId(selectedPropertyId);
      } else if (props.length > 0 && !payPropId) {
        setPayPropId(props[0].id);
      }
      if (resList.length > 0 && !payResidentId) setPayResidentId(resList[0].id);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load payment references'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, selectedPropertyId, payPropId, payResidentId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payPropId || !payResidentId || !payAmount || !payIdemKey.trim()) {
      toast.error('Please complete all required payment fields.');
      return;
    }
    setRecordingPay(true);
    try {
      const res = await apiRequest<PaymentResponse>('/finance/payments', {
        method: 'POST',
        body: {
          propertyId: payPropId,
          residentId: payResidentId,
          amount: Number(payAmount),
          method: payMethod,
          idempotencyKey: payIdemKey.trim(),
          invoiceId: payInvoiceId === 'NONE' ? undefined : payInvoiceId,
        },
      });
      setLastPayment(res);
      setRefPaymentId(res.id);
      toast.success(`Payment ₹${res.amount} recorded via ${res.method}`);
      setPayIdemKey(crypto.randomUUID());
      setPayAmount('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to record payment'));
    } finally {
      setRecordingPay(false);
    }
  }

  async function handleRefund(e: React.FormEvent) {
    e.preventDefault();
    if (!refPaymentId.trim() || !refAmount || !refReason.trim()) {
      toast.error('Payment ID, amount, and reason are required.');
      return;
    }
    setRecordingRef(true);
    try {
      await apiRequest('/finance/refunds', {
        method: 'POST',
        body: {
          paymentId: refPaymentId.trim(),
          amount: Number(refAmount),
          reason: refReason.trim(),
          idempotencyKey: refIdemKey.trim(),
        },
      });
      toast.success('Refund issued successfully');
      setRefAmount('');
      setRefReason('');
      setRefIdemKey(crypto.randomUUID());
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to issue refund'));
    } finally {
      setRecordingRef(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments & Refunds"
        description="Record idempotent resident payments with optional invoice allocation, and issue refunds."
        actions={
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
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) =>
          setActiveTab(v as 'history' | 'payment' | 'refund')
        }
        className="space-y-4"
      >
        <TabsList>
          <TabsTrigger value="history">
            Payments History ({payments.length})
          </TabsTrigger>
          <TabsTrigger value="payment">Record Payment</TabsTrigger>
          <TabsTrigger value="refund">Issue Refund</TabsTrigger>
        </TabsList>

        <TabsContent value="history">
          <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/70">
                    <TableHead>Resident</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Gateway</TableHead>
                    <TableHead>Gateway Ref</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Paid At</TableHead>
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
                  ) : payments.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="py-10 text-center text-sm text-slate-500"
                      >
                        No payments recorded yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    payments.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <div className="font-medium text-slate-900">
                            {p.resident_name || 'Resident'}
                          </div>
                          {p.resident_phone && (
                            <div className="font-mono text-xs text-slate-500">
                              {p.resident_phone}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-sm font-semibold text-slate-900">
                          {formatCurrency(p.amount)}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{p.method}</Badge>
                        </TableCell>
                        <TableCell className="text-xs text-slate-600">
                          {p.gateway || '—'}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-slate-600">
                          {p.gateway_payment_id || '—'}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={p.status} />
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">
                          {formatDateTime(p.paid_at)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setRefPaymentId(p.id);
                              setActiveTab('refund');
                            }}
                          >
                            Refund
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payment" className="max-w-2xl">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Record Payment</CardTitle>
              <CardDescription>
                Protected by `idempotencyKey` to prevent duplicate entries.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleRecordPayment} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Property</Label>
                    <Select
                      value={payPropId}
                      onValueChange={(v) => {
                        if (v) setPayPropId(v);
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
                      value={payResidentId}
                      onValueChange={(v) => {
                        if (v) setPayResidentId(v);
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

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="payAmt">Amount (₹)</Label>
                    <Input
                      id="payAmt"
                      type="number"
                      min={1}
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Method</Label>
                    <Select
                      value={payMethod}
                      onValueChange={(v) => {
                        if (v) setPayMethod(v as PaymentMethod);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(options.paymentMethods.length > 0
                          ? options.paymentMethods
                          : METHODS
                        ).map((m) => (
                          <SelectItem key={m} value={m}>
                            {m}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Auto-Allocate Invoice (optional)</Label>
                  <Select
                    value={payInvoiceId}
                    onValueChange={(v) => {
                      if (v) setPayInvoiceId(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">Unallocated</SelectItem>
                      {invoices
                        .filter((i) => Number(i.outstanding) > 0)
                        .map((inv) => (
                          <SelectItem key={inv.id} value={inv.id}>
                            {inv.invoice_no} (Due: ₹{inv.outstanding})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button type="submit" disabled={recordingPay}>
                  {recordingPay && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Record Payment
                </Button>
              </form>

              {lastPayment && (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-semibold">
                      Payment Recorded: ₹{lastPayment.amount} (
                      {lastPayment.method})
                    </p>
                    <p className="text-emerald-700">
                      Status: {lastPayment.status}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="refund">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Issue Refund</CardTitle>
              <CardDescription>
                Refund unallocated successful payment funds.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRefund} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="refPayId">Payment UUID</Label>
                  <Input
                    id="refPayId"
                    className="font-mono text-xs"
                    placeholder="Paste payment UUID"
                    value={refPaymentId}
                    onChange={(e) => setRefPaymentId(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="refAmt">Refund Amount (₹)</Label>
                  <Input
                    id="refAmt"
                    type="number"
                    min={1}
                    value={refAmount}
                    onChange={(e) => setRefAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="refReason">Reason</Label>
                  <Input
                    id="refReason"
                    placeholder="Duplicate excess payment refund"
                    value={refReason}
                    onChange={(e) => setRefReason(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" disabled={recordingRef}>
                  {recordingRef && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Issue Refund
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function PaymentsPage() {
  return (
    <OrgShell>
      <PaymentsContent />
    </OrgShell>
  );
}
