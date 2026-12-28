'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useMetadata } from '@/contexts/metadata-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { DepositAccountResponse, ResidentItem } from '@/types/api';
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
import { Skeleton } from '@/components/ui/skeleton';

function DepositsContent() {
  const { selectedTenantId } = useAuth();
  const { options } = useMetadata();
  const [residents, setResidents] = useState<ResidentItem[]>([]);
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const [deposit, setDeposit] = useState<DepositAccountResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [txnType, setTxnType] = useState<'COLLECT' | 'DEDUCT' | 'REFUND'>(
    'COLLECT',
  );
  const [amount, setAmount] = useState('');
  const [requiredAmount, setRequiredAmount] = useState('');
  const [note, setNote] = useState('');
  const [idemKey, setIdemKey] = useState(() => `idem-dep-${Date.now()}`);
  const [submitting, setSubmitting] = useState(false);

  const loadDeposit = useCallback(async (resId: string) => {
    if (!resId) {
      setDeposit(null);
      return;
    }
    try {
      const data = await apiRequest<DepositAccountResponse>(
        `/finance/deposits/${resId}`,
      );
      setDeposit(data);
    } catch {
      setDeposit(null);
    }
  }, []);

  const loadResidents = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const resList = await apiRequest<ResidentItem[]>('/residents');
      setResidents(resList);
      const nextId =
        resList.find((r) => r.id === selectedResidentId)?.id ??
        resList[0]?.id ??
        '';
      setSelectedResidentId(nextId);
      if (nextId) await loadDeposit(nextId);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load residents'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, selectedResidentId, loadDeposit]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadResidents();
    }, 0);
    return () => clearTimeout(id);
  }, [loadResidents]);

  async function handleTransaction(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedResidentId || !amount || !idemKey.trim()) {
      toast.error('Resident, amount, and idempotency key are required.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/finance/deposits/transactions', {
        method: 'POST',
        body: {
          residentId: selectedResidentId,
          txnType,
          amount: Number(amount),
          requiredAmount: requiredAmount ? Number(requiredAmount) : undefined,
          note: note.trim() || undefined,
          idempotencyKey: idemKey.trim(),
        },
      });
      toast.success(`Deposit ${txnType} transaction recorded`);
      setAmount('');
      setNote('');
      setIdemKey(`idem-dep-${Date.now()}`);
      await loadDeposit(selectedResidentId);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to record deposit transaction'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security Deposits"
        description="Inspect resident security deposit balances and record collect, deduct, or refund transactions."
        actions={
          <>
            <Select
              value={selectedResidentId}
              onValueChange={(v) => {
                if (v) {
                  setSelectedResidentId(v);
                  void loadDeposit(v);
                }
              }}
            >
              <SelectTrigger className="w-60 bg-white">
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadDeposit(selectedResidentId)}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Deposit Account</CardTitle>
            <CardDescription>
              Live security deposit ledger for the selected resident.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-32 w-full" />
            ) : !deposit ? (
              <p className="text-sm text-slate-500">
                No deposit account found yet for this resident. Record a COLLECT
                transaction to initialize one.
              </p>
            ) : (
              <pre className="overflow-x-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-800">
                {JSON.stringify(deposit, null, 2)}
              </pre>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Record Deposit Transaction
            </CardTitle>
            <CardDescription>
              Collect, deduct for damages, or refund security deposit.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleTransaction} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Transaction Type</Label>
                  <Select
                    value={txnType}
                    onValueChange={(v) => {
                      if (v)
                        setTxnType(v as 'COLLECT' | 'DEDUCT' | 'REFUND');
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(options.depositTxnTypes.length > 0
                        ? options.depositTxnTypes
                        : ['COLLECT', 'DEDUCT', 'REFUND']
                      ).map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="depAmt">Amount (₹)</Label>
                  <Input
                    id="depAmt"
                    type="number"
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="depReq">
                    Required Amount (first collect)
                  </Label>
                  <Input
                    id="depReq"
                    type="number"
                    min={0}
                    placeholder="10000"
                    value={requiredAmount}
                    onChange={(e) => setRequiredAmount(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="depIdem">Idempotency Key</Label>
                  <Input
                    id="depIdem"
                    className="font-mono text-xs"
                    value={idemKey}
                    onChange={(e) => setIdemKey(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="depNote">Note (optional)</Label>
                <Input
                  id="depNote"
                  placeholder="Initial security deposit collected"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={submitting || !selectedResidentId}>
                {submitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Submit Transaction
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function DepositsPage() {
  return (
    <OrgShell>
      <DepositsContent />
    </OrgShell>
  );
}
