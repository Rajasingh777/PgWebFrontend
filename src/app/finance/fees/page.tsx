'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useMetadata } from '@/contexts/metadata-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  FeeFrequency,
  FeePlanItem,
  FeeTypeItem,
  PropertyItem,
} from '@/types/api';
import { OrgShell } from '@/components/org-shell';
import { PageHeader } from '@/components/shared-ui';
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

const FREQUENCIES: FeeFrequency[] = [
  'MONTHLY',
  'ONE_TIME',
  'QUARTERLY',
  'YEARLY',
];

function FeesContent() {
  const { selectedTenantId, selectedPropertyId } = useAuth();
  const { options } = useMetadata();
  const [feeTypes, setFeeTypes] = useState<FeeTypeItem[]>([]);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [createdPlans, setCreatedPlans] = useState<FeePlanItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Fee Type form
  const [ftCode, setFtCode] = useState('');
  const [ftName, setFtName] = useState('');
  const [savingFt, setSavingFt] = useState(false);

  // Fee Plan form
  const [fpPropId, setFpPropId] = useState('');
  const [fpTypeId, setFpTypeId] = useState('');
  const [fpName, setFpName] = useState('');
  const [fpAmount, setFpAmount] = useState('');
  const [fpFreq, setFpFreq] = useState<FeeFrequency>('MONTHLY');
  const [savingFp, setSavingFp] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const qs =
        selectedPropertyId !== 'ALL'
          ? `?propertyId=${encodeURIComponent(selectedPropertyId)}`
          : '';
      const [fts, props, plans] = await Promise.all([
        apiRequest<FeeTypeItem[]>('/finance/fee-types'),
        apiRequest<PropertyItem[]>('/properties').catch(() => []),
        apiRequest<FeePlanItem[]>(`/finance/fee-plans${qs}`).catch(() => []),
      ]);
      setFeeTypes(fts);
      setProperties(props);
      setCreatedPlans(plans);
      if (selectedPropertyId !== 'ALL') {
        setFpPropId(selectedPropertyId);
      } else if (props.length > 0 && !fpPropId) {
        setFpPropId(props[0].id);
      }
      if (fts.length > 0 && !fpTypeId) setFpTypeId(fts[0].id);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load fee types'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, selectedPropertyId, fpPropId, fpTypeId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleCreateFeeType(e: React.FormEvent) {
    e.preventDefault();
    if (!ftCode.trim() || !ftName.trim()) return;
    setSavingFt(true);
    try {
      const created = await apiRequest<FeeTypeItem>('/finance/fee-types', {
        method: 'POST',
        body: { code: ftCode.trim().toUpperCase(), name: ftName.trim() },
      });
      toast.success(`Fee type "${created.code}" created`);
      setFtCode('');
      setFtName('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create fee type'));
    } finally {
      setSavingFt(false);
    }
  }

  async function handleCreateFeePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!fpPropId || !fpTypeId || !fpName.trim() || !fpAmount) {
      toast.error('Please fill all fee plan fields.');
      return;
    }
    setSavingFp(true);
    try {
      const plan = await apiRequest<FeePlanItem>('/finance/fee-plans', {
        method: 'POST',
        body: {
          propertyId: fpPropId,
          feeTypeId: fpTypeId,
          name: fpName.trim(),
          amount: Number(fpAmount),
          frequency: fpFreq,
        },
      });
      setCreatedPlans((prev) => [plan, ...prev]);
      toast.success(`Fee plan "${plan.name}" created`);
      setFpName('');
      setFpAmount('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create fee plan'));
    } finally {
      setSavingFp(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee Types & Plans"
        description="Define organization-wide fee categories and property-specific pricing plans."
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Fee Types</CardTitle>
            <CardDescription>
              e.g. RENT, ELECTRICITY, FOOD, MAINTENANCE
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleCreateFeeType} className="flex gap-2">
              <Input
                placeholder="Code (RENT)"
                value={ftCode}
                onChange={(e) => setFtCode(e.target.value)}
                className="w-32"
                required
              />
              <Input
                placeholder="Name (Monthly Rent)"
                value={ftName}
                onChange={(e) => setFtName(e.target.value)}
                required
              />
              <Button type="submit" disabled={savingFt}>
                {savingFt ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
              </Button>
            </form>

            {loading ? (
              <Skeleton className="h-24 w-full" />
            ) : feeTypes.length === 0 ? (
              <p className="text-sm text-slate-500">No fee types yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {feeTypes.map((ft) => (
                  <Badge key={ft.id} variant="secondary" className="px-3 py-1">
                    <span className="font-mono font-semibold">{ft.code}</span>
                    <span className="ml-1.5 text-slate-600">{ft.name}</span>
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create Fee Plan</CardTitle>
            <CardDescription>
              Attach a recurring or one-time fee amount to a property.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateFeePlan} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Property</Label>
                  <Select
                    value={fpPropId}
                    onValueChange={(v) => {
                      if (v) setFpPropId(v);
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
                  <Label>Fee Type</Label>
                  <Select
                    value={fpTypeId}
                    onValueChange={(v) => {
                      if (v) setFpTypeId(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select fee type" />
                    </SelectTrigger>
                    <SelectContent>
                      {feeTypes.map((ft) => (
                        <SelectItem key={ft.id} value={ft.id}>
                          {ft.code} - {ft.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fpName">Plan Name</Label>
                <Input
                  id="fpName"
                  placeholder="Twin AC Monthly Rent"
                  value={fpName}
                  onChange={(e) => setFpName(e.target.value)}
                  required
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="fpAmt">Amount (₹)</Label>
                  <Input
                    id="fpAmt"
                    type="number"
                    min={0}
                    placeholder="9500"
                    value={fpAmount}
                    onChange={(e) => setFpAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Frequency</Label>
                  <Select
                    value={fpFreq}
                    onValueChange={(v) => {
                      if (v) setFpFreq(v as FeeFrequency);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(options.feeFrequencies.length > 0
                        ? options.feeFrequencies
                        : FREQUENCIES
                      ).map((f) => (
                        <SelectItem key={f} value={f}>
                          {f}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button type="submit" disabled={savingFp}>
                {savingFp && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Fee Plan
              </Button>
            </form>

            {createdPlans.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold text-slate-500">
                  Property Fee Plans ({createdPlans.length})
                </p>
                {createdPlans.map((pl) => (
                  <div
                    key={pl.id}
                    className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-xs"
                  >
                    <span className="font-medium">{pl.name}</span>
                    <span className="font-mono">
                      ₹{pl.amount} / {pl.frequency}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function FeesPage() {
  return (
    <OrgShell>
      <FeesContent />
    </OrgShell>
  );
}
