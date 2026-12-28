'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { BedDouble, CreditCard, Home, RefreshCw, Users } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { TenantSubscriptionResponse } from '@/types/api';
import {
  formatDateTime,
  PageHeader,
  StatusBadge,
} from '@/components/shared-ui';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function OrgSubscriptionPage() {
  const { selectedTenantId } = useAuth();
  const [data, setData] = useState<TenantSubscriptionResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSubscription = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const res = await apiRequest<TenantSubscriptionResponse>(
        '/tenant/subscription',
      );
      setData(res);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load subscription details'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadSubscription();
    }, 0);
    return () => clearTimeout(id);
  }, [loadSubscription]);

  const sub = data?.subscription ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription & Usage"
        description="Active organization plan and real-time resource consumption."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadSubscription()}
            disabled={loading}
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
            />
            Refresh
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-slate-700" />
              <CardTitle>Current Plan</CardTitle>
            </div>
            {sub && <StatusBadge status={sub.status} />}
          </div>
          <CardDescription>
            Billing tier and validity for this organization.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-20 w-full" />
          ) : !sub ? (
            <p className="text-sm text-amber-600">
              No active subscription found for this organization.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">Plan</p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {sub.plan_name}{' '}
                  <span className="font-mono text-xs font-normal text-slate-500">
                    ({sub.plan_code})
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Monthly Price</p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {sub.monthly_price !== null
                    ? `${sub.currency ?? 'INR'} ${sub.monthly_price}`
                    : 'Custom'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Started At</p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {formatDateTime(sub.starts_at)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Ends At</p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {formatDateTime(sub.ends_at)}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Properties Used
            </CardTitle>
            <Home className="h-4 w-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-14" />
            ) : (
              <div className="text-2xl font-bold">
                {data?.usage.properties_used ?? 0}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Beds Used
            </CardTitle>
            <BedDouble className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-14" />
            ) : (
              <div className="text-2xl font-bold">
                {data?.usage.beds_used ?? 0}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Active Members
            </CardTitle>
            <Users className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-14" />
            ) : (
              <div className="text-2xl font-bold">
                {data?.usage.members_used ?? 0}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
