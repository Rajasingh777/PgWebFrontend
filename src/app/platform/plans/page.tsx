'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Check,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { PlanFeature, SubscriptionPlan } from '@/types/api';
import { PageHeader, StatusBadge } from '@/components/shared-ui';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

interface EditableFeature {
  featureKey: string;
  enabled: boolean;
  limitValue: string;
}

export default function PlatformPlansPage() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);

  // Upsert Plan dialog
  const [planOpen, setPlanOpen] = useState(false);
  const [planCode, setPlanCode] = useState('');
  const [planName, setPlanName] = useState('');
  const [planPrice, setPlanPrice] = useState('');
  const [planActive, setPlanActive] = useState(true);
  const [planReason, setPlanReason] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);

  // Configure Features dialog
  const [featTarget, setFeatTarget] = useState<SubscriptionPlan | null>(null);
  const [featRows, setFeatRows] = useState<EditableFeature[]>([]);
  const [featReason, setFeatReason] = useState('');
  const [savingFeat, setSavingFeat] = useState(false);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<SubscriptionPlan[]>(
        '/platform/subscription-plans',
      );
      setPlans(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load subscription plans'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadPlans();
    }, 0);
    return () => clearTimeout(id);
  }, [loadPlans]);

  function openNewPlan() {
    setPlanCode('');
    setPlanName('');
    setPlanPrice('');
    setPlanActive(true);
    setPlanReason('');
    setPlanOpen(true);
  }

  function openEditPlan(plan: SubscriptionPlan) {
    setPlanCode(plan.code);
    setPlanName(plan.name);
    setPlanPrice(
      plan.monthly_price !== null ? String(plan.monthly_price) : '',
    );
    setPlanActive(Boolean(plan.is_active));
    setPlanReason('');
    setPlanOpen(true);
  }

  async function handleUpsertPlan(e: React.FormEvent) {
    e.preventDefault();
    if (!planCode.trim() || !planName.trim() || !planReason.trim()) {
      toast.error('Plan code, name, and audit reason are required.');
      return;
    }
    setSavingPlan(true);
    try {
      await apiRequest('/platform/subscription-plans', {
        method: 'POST',
        body: {
          code: planCode.trim().toUpperCase(),
          name: planName.trim(),
          monthlyPrice: planPrice.trim() ? Number(planPrice) : undefined,
          isActive: planActive,
          reason: planReason.trim(),
        },
      });
      toast.success(`Plan "${planCode.toUpperCase()}" saved`);
      setPlanOpen(false);
      await loadPlans();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save subscription plan'));
    } finally {
      setSavingPlan(false);
    }
  }

  function openFeaturesDialog(plan: SubscriptionPlan) {
    setFeatTarget(plan);
    const existing: EditableFeature[] = (plan.features ?? []).map(
      (f: PlanFeature) => ({
        featureKey: f.featureKey,
        enabled: f.enabled,
        limitValue: f.limitValue !== null ? String(f.limitValue) : '',
      }),
    );
    setFeatRows(
      existing.length > 0
        ? existing
        : [
            { featureKey: 'property_limit', enabled: true, limitValue: '10' },
            { featureKey: 'bed_limit', enabled: true, limitValue: '500' },
            { featureKey: 'staff_limit', enabled: true, limitValue: '25' },
          ],
    );
    setFeatReason('');
  }

  async function handleSaveFeatures(e: React.FormEvent) {
    e.preventDefault();
    if (!featTarget || !featReason.trim()) {
      toast.error('Audit reason is mandatory.');
      return;
    }
    const cleanFeatures = featRows
      .filter((r) => r.featureKey.trim().length > 0)
      .map((r) => ({
        featureKey: r.featureKey.trim(),
        enabled: r.enabled,
        limitValue: r.limitValue.trim() ? Number(r.limitValue) : undefined,
      }));
    if (cleanFeatures.length === 0) {
      toast.error('Add at least one feature key.');
      return;
    }
    setSavingFeat(true);
    try {
      await apiRequest(
        `/platform/subscription-plans/${featTarget.id}/features`,
        {
          method: 'PUT',
          body: {
            features: cleanFeatures,
            reason: featReason.trim(),
          },
        },
      );
      toast.success(`Features updated for "${featTarget.name}"`);
      setFeatTarget(null);
      await loadPlans();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update plan features'));
    } finally {
      setSavingFeat(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription Plans & Feature Limits"
        description="Create or update SaaS tiers and configure per-plan entitlements."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadPlans()}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
            <Button size="sm" onClick={openNewPlan}>
              <Plus className="mr-2 h-4 w-4" />
              Create / Update Plan
            </Button>
          </>
        }
      />

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => (
            <Card key={plan.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  <StatusBadge
                    status={plan.is_active ? 'ACTIVE' : 'CANCELLED'}
                  />
                </div>
                <CardDescription className="font-mono text-xs">
                  {plan.code}
                </CardDescription>
                <div className="pt-2 text-2xl font-bold text-slate-900">
                  {plan.monthly_price !== null
                    ? `${plan.currency ?? 'INR'} ${plan.monthly_price}/mo`
                    : 'Custom Pricing'}
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-2 border-t border-slate-100 pt-4">
                {plan.features.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No feature overrides configured.
                  </p>
                ) : (
                  plan.features.map((feat) => (
                    <div
                      key={feat.featureKey}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="flex items-center gap-1.5 text-slate-700">
                        {feat.enabled ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <X className="h-3.5 w-3.5 text-slate-400" />
                        )}
                        <span className="font-mono">{feat.featureKey}</span>
                      </span>
                      <span className="font-medium text-slate-900">
                        {feat.limitValue !== null
                          ? String(feat.limitValue)
                          : feat.enabled
                            ? 'Unlimited'
                            : 'Disabled'}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
              <CardFooter className="flex gap-2 border-t border-slate-100 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => openEditPlan(plan)}
                >
                  <Pencil className="mr-1.5 h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  onClick={() => openFeaturesDialog(plan)}
                >
                  <Sliders className="mr-1.5 h-3.5 w-3.5" />
                  Features
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Upsert Plan Dialog */}
      <Dialog open={planOpen} onOpenChange={setPlanOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create / Update Subscription Plan</DialogTitle>
            <DialogDescription>
              Upserts by plan code and records a mandatory platform audit log.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpsertPlan} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pCode">Plan Code</Label>
                <Input
                  id="pCode"
                  placeholder="PRO_PLUS"
                  value={planCode}
                  onChange={(e) => setPlanCode(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pName">Plan Name</Label>
                <Input
                  id="pName"
                  placeholder="Pro Plus"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pPrice">Monthly Price (optional)</Label>
              <Input
                id="pPrice"
                type="number"
                min={0}
                placeholder="7999"
                value={planPrice}
                onChange={(e) => setPlanPrice(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
              <Label htmlFor="pActive">Plan Active</Label>
              <Switch
                id="pActive"
                checked={planActive}
                onCheckedChange={setPlanActive}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pReason">Audit Reason (Mandatory)</Label>
              <Textarea
                id="pReason"
                placeholder="Root Owner plan update"
                value={planReason}
                onChange={(e) => setPlanReason(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPlanOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingPlan}>
                {savingPlan && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Plan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Configure Features Dialog */}
      <Dialog
        open={Boolean(featTarget)}
        onOpenChange={(o) => {
          if (!o) setFeatTarget(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Configure Plan Features</DialogTitle>
            <DialogDescription>
              Set feature flags and numeric limits for{' '}
              <span className="font-semibold text-slate-900">
                {featTarget?.name}
              </span>
              .
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveFeatures} className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Features &amp; Limits</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setFeatRows((prev) => [
                      ...prev,
                      { featureKey: '', enabled: true, limitValue: '' },
                    ])
                  }
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add Feature
                </Button>
              </div>

              {featRows.map((row, idx) => (
                <div
                  key={idx}
                  className="grid items-center gap-2 rounded-lg border border-slate-200 p-2.5 sm:grid-cols-12"
                >
                  <div className="sm:col-span-5">
                    <Input
                      placeholder="property_limit"
                      className="font-mono text-xs"
                      value={row.featureKey}
                      onChange={(e) =>
                        setFeatRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, featureKey: e.target.value } : r,
                          ),
                        )
                      }
                      required
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <Input
                      type="number"
                      placeholder="Limit (optional)"
                      className="text-xs"
                      value={row.limitValue}
                      onChange={(e) =>
                        setFeatRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, limitValue: e.target.value } : r,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="flex items-center justify-center sm:col-span-2">
                    <Switch
                      checked={row.enabled}
                      onCheckedChange={(checked) =>
                        setFeatRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, enabled: checked } : r,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="flex justify-end sm:col-span-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        setFeatRows((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-500" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fReason">Audit Reason (Mandatory)</Label>
              <Textarea
                id="fReason"
                placeholder="Configured plan entitlements"
                value={featReason}
                onChange={(e) => setFeatReason(e.target.value)}
                required
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFeatTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingFeat}>
                {savingFeat && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Features
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
