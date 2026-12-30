'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  BedDouble,
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  Home,
  IndianRupee,
  Receipt,
  RefreshCw,
  Sliders,
  UserCog,
  Users,
} from 'lucide-react';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { PlatformDashboard } from '@/types/api';
import { PageHeader } from '@/components/shared-ui';
import { SystemHealthMonitor } from '@/components/platform/system-health-monitor';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function PlatformDashboardPage() {
  const [stats, setStats] = useState<PlatformDashboard | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<PlatformDashboard>('/platform/dashboard');
      setStats(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load platform analytics'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void fetchStats();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchStats]);

  const kpis = [
    {
      label: 'Total Organizations',
      value: stats?.total_tenants ?? 0,
      icon: Building2,
      color: 'text-slate-700',
    },
    {
      label: 'Active Organizations',
      value: stats?.active_tenants ?? 0,
      icon: CheckCircle2,
      color: 'text-emerald-600',
    },
    {
      label: 'Total Properties',
      value: stats?.total_properties ?? 0,
      icon: Home,
      color: 'text-indigo-600',
    },
    {
      label: 'Total Beds',
      value: stats?.total_beds ?? 0,
      icon: BedDouble,
      color: 'text-blue-600',
    },
    {
      label: 'Total Residents',
      value: stats?.total_residents ?? 0,
      icon: Users,
      color: 'text-violet-600',
    },
    {
      label: 'SaaS Revenue',
      value: `₹${stats?.total_subscription_revenue ?? '0.00'}`,
      icon: IndianRupee,
      color: 'text-emerald-700',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Dashboard"
        description="Global StaySphere analytics across all organizations and properties."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchStats()}
            disabled={loading}
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
            />
            Refresh
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-slate-500">
                  {kpi.label}
                </CardTitle>
                <Icon className={`h-4 w-4 ${kpi.color}`} />
              </CardHeader>
              <CardContent>
                {loading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <div className="text-2xl font-bold text-slate-900">
                    {kpi.value}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4 text-slate-700" />
              Organizations
            </CardTitle>
            <CardDescription>
              Onboard new PG/hostel organizations or suspend/activate tenants.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/platform/tenants"
              className={buttonVariants({ variant: 'secondary', className: 'w-full' })}
            >
              Manage Organizations
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="h-4 w-4 text-slate-700" />
              Subscription Plans
            </CardTitle>
            <CardDescription>
              Inspect Starter, Growth, Business, and Enterprise feature limits.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/platform/plans"
              className={buttonVariants({ variant: 'secondary', className: 'w-full' })}
            >
              View Plans
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Receipt className="h-4 w-4 text-slate-700" />
              SaaS Billing
            </CardTitle>
            <CardDescription>
              Manage tenant subscriptions, issue SaaS invoices, and record payments.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/platform/subscriptions"
              className={buttonVariants({ variant: 'secondary', className: 'w-full' })}
            >
              Manage Subscriptions
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserCog className="h-4 w-4 text-slate-700" />
              Platform Users
            </CardTitle>
            <CardDescription>
              Onboard and manage non-root platform support staff accounts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/platform/users"
              className={buttonVariants({ variant: 'secondary', className: 'w-full' })}
            >
              Manage Platform Users
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sliders className="h-4 w-4 text-slate-700" />
              Global Settings
            </CardTitle>
            <CardDescription>
              Configure platform branding and global feature module flags.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/platform/settings"
              className={buttonVariants({ variant: 'secondary', className: 'w-full' })}
            >
              Configure Settings
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4 text-slate-700" />
              Platform Audit Logs
            </CardTitle>
            <CardDescription>
              Review mandatory root-level audit trail for reads and mutations.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/platform/audit-logs"
              className={buttonVariants({ variant: 'secondary', className: 'w-full' })}
            >
              Inspect Audit Logs
            </Link>
          </CardContent>
        </Card>
      </div>
      <SystemHealthMonitor embedded />
    </div>
  );
}
