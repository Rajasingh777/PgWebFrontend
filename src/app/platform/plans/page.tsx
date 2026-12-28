'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Check, RefreshCw, X } from 'lucide-react';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { SubscriptionPlan } from '@/types/api';
import { PageHeader, StatusBadge } from '@/components/shared-ui';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function PlatformPlansPage() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription Plans"
        description="Available StaySphere SaaS tiers and feature limits."
        actions={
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
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
