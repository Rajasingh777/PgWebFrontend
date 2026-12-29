'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  CreditCard,
  FileText,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useMetadata } from '@/contexts/metadata-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  PlatformSubscriptionInvoice,
  PlatformSubscriptionItem,
  SaasSubscriptionStatus,
} from '@/types/api';
import {
  formatDateTime,
  PageHeader,
  StatusBadge,
} from '@/components/shared-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Textarea } from '@/components/ui/textarea';

const SUB_STATUSES: SaasSubscriptionStatus[] = [
  'TRIAL',
  'ACTIVE',
  'PAST_DUE',
  'GRACE_PERIOD',
  'RESTRICTED',
  'SUSPENDED',
  'CANCELLED',
  'EXPIRED',
];

export default function PlatformSubscriptionsPage() {
  const { options } = useMetadata();
  const [subs, setSubs] = useState<PlatformSubscriptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [issuedInvoices, setIssuedInvoices] = useState<
    PlatformSubscriptionInvoice[]
  >([]);

  // Override status dialog
  const [statusTarget, setStatusTarget] =
    useState<PlatformSubscriptionItem | null>(null);
  const [nextStatus, setNextStatus] =
    useState<SaasSubscriptionStatus>('ACTIVE');
  const [statusReason, setStatusReason] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Issue SaaS invoice dialog
  const [invTarget, setInvTarget] = useState<PlatformSubscriptionItem | null>(
    null,
  );
  const [invoiceNo, setInvoiceNo] = useState('');
  const [periodStart, setPeriodStart] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [periodEnd, setPeriodEnd] = useState(() =>
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  );
  const [invAmount, setInvAmount] = useState('4999');
  const [invReason, setInvReason] = useState('');
  const [issuingInv, setIssuingInv] = useState(false);

  // Record SaaS payment dialog
  const [payOpen, setPayOpen] = useState(false);
  const [payTenantId, setPayTenantId] = useState('');
  const [payInvoiceId, setPayInvoiceId] = useState('');
  const [payGateway, setPayGateway] = useState('razorpay');
  const [payGatewayId, setPayGatewayId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payReason, setPayReason] = useState('');
  const [recordingPay, setRecordingPay] = useState(false);

  const loadSubs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<PlatformSubscriptionItem[]>(
        '/platform/subscriptions',
      );
      setSubs(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load subscriptions'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadSubs();
    }, 0);
    return () => clearTimeout(id);
  }, [loadSubs]);

  async function handleOverrideStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!statusTarget || !statusReason.trim()) {
      toast.error('Audit reason is mandatory.');
      return;
    }
    setUpdatingStatus(true);
    try {
      await apiRequest(
        `/platform/subscriptions/${statusTarget.id}/status`,
        {
          method: 'PATCH',
          body: { status: nextStatus, reason: statusReason.trim() },
        },
      );
      toast.success(
        `Updated subscription for ${statusTarget.tenant_name} to ${nextStatus}`,
      );
      setStatusTarget(null);
      setStatusReason('');
      await loadSubs();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to override status'));
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleIssueInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!invTarget || !invReason.trim()) {
      toast.error('Audit reason is mandatory.');
      return;
    }
    setIssuingInv(true);
    try {
      const created = await apiRequest<PlatformSubscriptionInvoice>(
        '/platform/subscriptions/invoices',
        {
          method: 'POST',
          body: {
            tenantId: invTarget.tenant_id,
            subscriptionId: invTarget.id,
            invoiceNo: invoiceNo.trim(),
            periodStart,
            periodEnd,
            amount: Number(invAmount),
            reason: invReason.trim(),
          },
        },
      );
      setIssuedInvoices((prev) => [created, ...prev]);
      toast.success(`SaaS invoice ${created.invoice_no} issued`);
      setInvTarget(null);
      setInvReason('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to issue SaaS invoice'));
    } finally {
      setIssuingInv(false);
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (
      !payTenantId ||
      !payInvoiceId.trim() ||
      !payGateway.trim() ||
      !payGatewayId.trim() ||
      !payReason.trim()
    ) {
      toast.error('All payment fields and audit reason are required.');
      return;
    }
    setRecordingPay(true);
    try {
      await apiRequest('/platform/subscriptions/payments', {
        method: 'POST',
        body: {
          tenantId: payTenantId,
          subscriptionInvoiceId: payInvoiceId.trim(),
          gateway: payGateway.trim(),
          gatewayPaymentId: payGatewayId.trim(),
          amount: Number(payAmount),
          reason: payReason.trim(),
        },
      });
      setIssuedInvoices((prev) =>
        prev.map((inv) =>
          inv.id === payInvoiceId.trim() ? { ...inv, status: 'PAID' } : inv,
        ),
      );
      toast.success('SaaS subscription payment recorded');
      setPayOpen(false);
      setPayReason('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to record SaaS payment'));
    } finally {
      setRecordingPay(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscriptions & SaaS Billing"
        description="Override tenant subscription statuses, issue SaaS invoices, and record SaaS payments."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadSubs()}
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
                setPayTenantId(subs[0]?.tenant_id ?? '');
                setPayInvoiceId(issuedInvoices[0]?.id ?? '');
                setPayAmount(
                  issuedInvoices[0] ? String(issuedInvoices[0].amount) : '4999',
                );
                setPayGatewayId(`pay_sub_${Date.now()}`);
                setPayReason('');
                setPayOpen(true);
              }}
            >
              <CreditCard className="mr-2 h-4 w-4" />
              Record SaaS Payment
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Organization</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Started</TableHead>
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
              ) : subs.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No organization subscriptions found.
                  </TableCell>
                </TableRow>
              ) : (
                subs.map((sub) => (
                  <TableRow key={sub.id}>
                    <TableCell>
                      <div className="font-medium text-slate-900">
                        {sub.tenant_name}
                      </div>
                      <div className="font-mono text-xs text-slate-500">
                        {sub.tenant_slug}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{sub.plan_name}</div>
                      <div className="font-mono text-xs text-slate-500">
                        {sub.plan_code}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={sub.status} />
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDateTime(sub.starts_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setInvTarget(sub);
                            setInvoiceNo(
                              `SUB-INV-${Date.now().toString().slice(-6)}`,
                            );
                            setInvAmount('4999');
                            setInvReason('');
                          }}
                        >
                          <FileText className="mr-1.5 h-3.5 w-3.5" />
                          Issue Invoice
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setStatusTarget(sub);
                            setNextStatus(sub.status);
                            setStatusReason('');
                          }}
                        >
                          <ShieldAlert className="mr-1.5 h-3.5 w-3.5" />
                          Override Status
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

      {issuedInvoices.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Recently Issued SaaS Invoices
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {issuedInvoices.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold">
                    {inv.invoice_no}
                  </span>
                  <span className="ml-2 text-slate-500">
                    {subs.find((s) => s.tenant_id === inv.tenant_id)
                      ?.tenant_name ?? 'Organization'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">₹{inv.amount}</span>
                  <StatusBadge status={inv.status} />
                  {inv.status !== 'PAID' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setPayTenantId(inv.tenant_id);
                        setPayInvoiceId(inv.id);
                        setPayAmount(String(inv.amount));
                        setPayGatewayId(`pay_sub_${Date.now()}`);
                        setPayReason('');
                        setPayOpen(true);
                      }}
                    >
                      Record Payment
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Override Status Dialog */}
      <Dialog
        open={Boolean(statusTarget)}
        onOpenChange={(o) => {
          if (!o) setStatusTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Override Subscription Status</DialogTitle>
            <DialogDescription>
              {statusTarget?.tenant_name} ({statusTarget?.plan_code})
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleOverrideStatus} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Subscription Status</Label>
              <Select
                value={nextStatus}
                onValueChange={(v) => {
                  if (v) setNextStatus(v as SaasSubscriptionStatus);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(options.subscriptionStatuses.length > 0
                    ? options.subscriptionStatuses
                    : SUB_STATUSES
                  ).map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="subReason">Audit Reason (Mandatory)</Label>
              <Textarea
                id="subReason"
                placeholder="Manual subscription status override"
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                required
              />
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
                Update Status
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Issue SaaS Invoice Dialog */}
      <Dialog
        open={Boolean(invTarget)}
        onOpenChange={(o) => {
          if (!o) setInvTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Issue SaaS Invoice</DialogTitle>
            <DialogDescription>
              Bill {invTarget?.tenant_name} for {invTarget?.plan_name}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleIssueInvoice} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sInvNo">Invoice No</Label>
                <Input
                  id="sInvNo"
                  value={invoiceNo}
                  onChange={(e) => setInvoiceNo(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sInvAmt">Amount (₹)</Label>
                <Input
                  id="sInvAmt"
                  type="number"
                  min={1}
                  value={invAmount}
                  onChange={(e) => setInvAmount(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sPerStart">Period Start</Label>
                <Input
                  id="sPerStart"
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sPerEnd">Period End</Label>
                <Input
                  id="sPerEnd"
                  type="date"
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sInvReason">Audit Reason (Mandatory)</Label>
              <Textarea
                id="sInvReason"
                placeholder="Monthly SaaS billing invoice"
                value={invReason}
                onChange={(e) => setInvReason(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setInvTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={issuingInv}>
                {issuingInv && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Issue Invoice
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Record SaaS Payment Dialog */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record SaaS Subscription Payment</DialogTitle>
            <DialogDescription>
              Settle an issued SaaS subscription invoice.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Organization</Label>
              <Select
                value={payTenantId}
                onValueChange={(v) => {
                  if (v) setPayTenantId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select organization" />
                </SelectTrigger>
                <SelectContent>
                  {subs.map((s) => (
                    <SelectItem key={s.id} value={s.tenant_id}>
                      {s.tenant_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sPayInvId">Subscription Invoice UUID</Label>
              <Input
                id="sPayInvId"
                className="font-mono text-xs"
                placeholder="Paste subscriptionInvoiceId UUID"
                value={payInvoiceId}
                onChange={(e) => setPayInvoiceId(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="sPayGw">Gateway</Label>
                <Input
                  id="sPayGw"
                  value={payGateway}
                  onChange={(e) => setPayGateway(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sPayGwId">Gateway Pay ID</Label>
                <Input
                  id="sPayGwId"
                  className="font-mono text-xs"
                  value={payGatewayId}
                  onChange={(e) => setPayGatewayId(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sPayAmt">Amount (₹)</Label>
                <Input
                  id="sPayAmt"
                  type="number"
                  min={1}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sPayReason">Audit Reason (Mandatory)</Label>
              <Textarea
                id="sPayReason"
                placeholder="SaaS subscription payment settled"
                value={payReason}
                onChange={(e) => setPayReason(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPayOpen(false)}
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
