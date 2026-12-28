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
import { PageHeader } from '@/components/shared-ui';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const METHODS: PaymentMethod[] = ['UPI', 'CASH', 'BANK', 'GATEWAY', 'CHEQUE'];

function PaymentsContent() {
  const { selectedTenantId } = useAuth();
  const { options } = useMetadata();
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [residents, setResidents] = useState<ResidentItem[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Payment form
  const [payPropId, setPayPropId] = useState('');
  const [payResidentId, setPayResidentId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payInvoiceId, setPayInvoiceId] = useState('NONE');
  const [payIdemKey, setPayIdemKey] = useState(() => `idem-pay-${Date.now()}`);
  const [recordingPay, setRecordingPay] = useState(false);
  const [lastPayment, setLastPayment] = useState<PaymentResponse | null>(null);

  // Refund form
  const [refPaymentId, setRefPaymentId] = useState('');
  const [refAmount, setRefAmount] = useState('');
  const [refReason, setRefReason] = useState('');
  const [refIdemKey, setRefIdemKey] = useState(() => `idem-ref-${Date.now()}`);
  const [recordingRef, setRecordingRef] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const [props, resList, invs] = await Promise.all([
        apiRequest<PropertyItem[]>('/properties').catch(() => []),
        apiRequest<ResidentItem[]>('/residents').catch(() => []),
        apiRequest<InvoiceItem[]>('/finance/invoices').catch(() => []),
      ]);
      setProperties(props);
      setResidents(resList);
      setInvoices(invs);
      if (props.length > 0 && !payPropId) setPayPropId(props[0].id);
      if (resList.length > 0 && !payResidentId) setPayResidentId(resList[0].id);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load payment references'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, payPropId, payResidentId]);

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
      toast.success(`Payment ₹${res.amount} recorded (${res.id.slice(0, 8)})`);
      setPayIdemKey(`idem-pay-${Date.now()}`);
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
      setRefIdemKey(`idem-ref-${Date.now()}`);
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

      <Tabs defaultValue="payment" className="max-w-2xl space-y-4">
        <TabsList>
          <TabsTrigger value="payment">Record Payment</TabsTrigger>
          <TabsTrigger value="refund">Issue Refund</TabsTrigger>
        </TabsList>

        <TabsContent value="payment">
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

                <div className="grid gap-4 sm:grid-cols-2">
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
                  <div className="space-y-1.5">
                    <Label htmlFor="payIdem">Idempotency Key</Label>
                    <Input
                      id="payIdem"
                      className="font-mono text-xs"
                      value={payIdemKey}
                      onChange={(e) => setPayIdemKey(e.target.value)}
                      required
                    />
                  </div>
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
                    <p className="font-mono text-emerald-700">
                      ID: {lastPayment.id}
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
                <div className="grid gap-4 sm:grid-cols-2">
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
                    <Label htmlFor="refIdem">Idempotency Key</Label>
                    <Input
                      id="refIdem"
                      className="font-mono text-xs"
                      value={refIdemKey}
                      onChange={(e) => setRefIdemKey(e.target.value)}
                      required
                    />
                  </div>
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
