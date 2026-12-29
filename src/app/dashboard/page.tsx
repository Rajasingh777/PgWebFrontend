'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertCircle,
  BedDouble,
  Home,
  IndianRupee,
  Megaphone,
  Receipt,
  RefreshCw,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { PropertyItem, ReportsOverview } from '@/types/api';
import { OrgShell } from '@/components/org-shell';
import { PageHeader } from '@/components/shared-ui';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

function DashboardContent() {
  const { selectedTenantId, selectedPropertyId, setSelectedPropertyId } =
    useAuth();
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const propertyFilter = selectedPropertyId;
  const setPropertyFilter = setSelectedPropertyId;
  const [overview, setOverview] = useState<ReportsOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const qs =
        propertyFilter !== 'ALL'
          ? `?propertyId=${encodeURIComponent(propertyFilter)}`
          : '';
      const [props, ov] = await Promise.all([
        apiRequest<PropertyItem[]>('/properties').catch(() => []),
        apiRequest<ReportsOverview>(`/reports/overview${qs}`),
      ]);
      setProperties(props);
      setOverview(ov);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load dashboard overview'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, propertyFilter]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  const occupancyPct =
    overview && overview.total_beds > 0
      ? Math.round((overview.occupied_beds / overview.total_beds) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics Dashboard"
        description="Real-time occupancy, collections, outstanding dues, expenses, and open complaints."
        actions={
          <>
            <Select
              value={propertyFilter}
              onValueChange={(v) => {
                if (v) setPropertyFilter(v);
              }}
            >
              <SelectTrigger className="w-52 bg-white">
                <SelectValue placeholder="Filter by property" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Authorized Properties</SelectItem>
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
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Total Properties
            </CardTitle>
            <Home className="h-4 w-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">
                {overview?.total_properties ?? 0}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Bed Occupancy
            </CardTitle>
            <BedDouble className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <div>
                <div className="text-2xl font-bold">
                  {overview?.occupied_beds ?? 0} / {overview?.total_beds ?? 0}
                </div>
                <p className="text-xs text-slate-500">
                  {occupancyPct}% occupied
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Total Collected
            </CardTitle>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <div className="text-2xl font-bold text-emerald-700">
                ₹{overview?.total_collected ?? '0.00'}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Outstanding Dues
            </CardTitle>
            <IndianRupee className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <div className="text-2xl font-bold text-amber-700">
                ₹{overview?.total_outstanding ?? '0.00'}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Approved Expenses
            </CardTitle>
            <Receipt className="h-4 w-4 text-rose-600" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <div className="text-2xl font-bold text-slate-900">
                ₹{overview?.total_approved_expenses ?? '0.00'}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Open Complaints
            </CardTitle>
            <AlertCircle className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold text-slate-900">
                {overview?.open_complaints ?? 0}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quick Actions</CardTitle>
          <CardDescription>
            Jump directly to daily PG/Hostel workflows.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4">
          <Link
            href="/residents"
            className={buttonVariants({ variant: 'outline', className: 'justify-start' })}
          >
            <UserCheck className="mr-2 h-4 w-4" />
            Onboard Resident
          </Link>
          <Link
            href="/finance/invoices"
            className={buttonVariants({ variant: 'outline', className: 'justify-start' })}
          >
            <Receipt className="mr-2 h-4 w-4" />
            Issue Invoice
          </Link>
          <Link
            href="/expenses"
            className={buttonVariants({ variant: 'outline', className: 'justify-start' })}
          >
            <Wallet className="mr-2 h-4 w-4" />
            Record Expense
          </Link>
          <Link
            href="/announcements"
            className={buttonVariants({ variant: 'outline', className: 'justify-start' })}
          >
            <Megaphone className="mr-2 h-4 w-4" />
            Post Announcement
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <OrgShell>
      <DashboardContent />
    </OrgShell>
  );
}
