'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  BedDouble,
  Building2,
  Home,
  Loader2,
  RefreshCw,
  Save,
  Shield,
  Users,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { TenantProfile, TenantSubscriptionResponse } from '@/types/api';
import {
  formatDateTime,
  PageHeader,
  StatusBadge,
} from '@/components/shared-ui';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';

export default function OrgOverviewPage() {
  const { selectedTenantId, refreshTenantProfile } = useAuth();
  const [profile, setProfile] = useState<TenantProfile | null>(null);
  const [subData, setSubData] = useState<TenantSubscriptionResponse | null>(
    null,
  );
  const [orgName, setOrgName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const [p, s] = await Promise.all([
        apiRequest<TenantProfile>('/tenant/profile'),
        apiRequest<TenantSubscriptionResponse>('/tenant/subscription').catch(
          () => null,
        ),
      ]);
      setProfile(p);
      setOrgName(p.name);
      setSubData(s);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load organization profile'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!orgName.trim()) {
      toast.error('Organization name cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      const updated = await apiRequest<TenantProfile>('/tenant/profile', {
        method: 'PATCH',
        body: { name: orgName.trim() },
      });
      setProfile(updated);
      await refreshTenantProfile();
      toast.success('Organization profile updated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Workspace"
        description="Manage your organization identity, live usage, and team access."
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
                {subData?.usage.properties_used ?? '—'}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Active Beds
            </CardTitle>
            <BedDouble className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-14" />
            ) : (
              <div className="text-2xl font-bold">
                {subData?.usage.beds_used ?? '—'}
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
                {subData?.usage.members_used ?? '—'}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4" />
              Organization Profile
            </CardTitle>
            <CardDescription>
              Update your organization display name.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-1/2" />
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="orgName">Organization Name</Label>
                  <Input
                    id="orgName"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">Slug</p>
                    <p className="mt-1 font-mono text-sm font-medium">
                      {profile?.slug ?? '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Status</p>
                    <div className="mt-1">
                      <StatusBadge status={profile?.status} />
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-500">
                  Created: {formatDateTime(profile?.created_at)}
                </div>
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Save Profile
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4" />
              Quick Navigation
            </CardTitle>
            <CardDescription>
              Jump directly to key organization management modules.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/properties"
              className={buttonVariants({ variant: 'outline', className: 'justify-start' })}
            >
              <Home className="mr-2 h-4 w-4" />
              Properties &amp; Beds
            </Link>
            <Link
              href="/org/members"
              className={buttonVariants({ variant: 'outline', className: 'justify-start' })}
            >
              <Users className="mr-2 h-4 w-4" />
              Team Members
            </Link>
            <Link
              href="/org/roles"
              className={buttonVariants({ variant: 'outline', className: 'justify-start' })}
            >
              <Shield className="mr-2 h-4 w-4" />
              Roles &amp; Permissions
            </Link>
            <Link
              href="/org/subscription"
              className={buttonVariants({ variant: 'outline', className: 'justify-start' })}
            >
              <BedDouble className="mr-2 h-4 w-4" />
              Subscription &amp; Usage
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
