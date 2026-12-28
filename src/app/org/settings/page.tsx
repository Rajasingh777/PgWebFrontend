'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, RefreshCw, Save } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { TenantSettings } from '@/types/api';
import { formatDateTime, PageHeader } from '@/components/shared-ui';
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
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

export default function OrgSettingsPage() {
  const { selectedTenantId } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [currency, setCurrency] = useState('INR');
  const [agreementRequired, setAgreementRequired] = useState(true);
  const [extraJson, setExtraJson] = useState('{}');
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();

  const loadSettings = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const data = await apiRequest<TenantSettings | null>('/tenant/settings');
      if (data) {
        setTimezone(data.timezone ?? 'Asia/Kolkata');
        setCurrency(data.currency ?? 'INR');
        setAgreementRequired(Boolean(data.agreement_required));
        setExtraJson(JSON.stringify(data.settings ?? {}, null, 2));
        setUpdatedAt(data.updated_at);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load settings'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadSettings();
    }, 0);
    return () => clearTimeout(id);
  }, [loadSettings]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    let parsedExtra: Record<string, unknown> = {};
    try {
      parsedExtra = extraJson.trim() ? JSON.parse(extraJson) : {};
    } catch {
      toast.error('Custom settings must be valid JSON.');
      return;
    }

    setSaving(true);
    try {
      const updated = await apiRequest<TenantSettings>('/tenant/settings', {
        method: 'PATCH',
        body: {
          timezone: timezone.trim(),
          currency: currency.trim(),
          agreementRequired,
          settings: parsedExtra,
        },
      });
      setUpdatedAt(updated?.updated_at);
      toast.success('Organization settings saved');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save settings'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Settings"
        description="Configure regional defaults, agreement enforcement, and custom JSON preferences."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadSettings()}
            disabled={loading}
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
            />
            Refresh
          </Button>
        }
      />

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>General Preferences</CardTitle>
          <CardDescription>
            Last updated: {formatDateTime(updatedAt)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="timezone">Timezone</Label>
                  <Input
                    id="timezone"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    placeholder="Asia/Kolkata"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="currency">Currency</Label>
                  <Input
                    id="currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    placeholder="INR"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5">
                <div>
                  <Label htmlFor="agreementRequired" className="text-sm">
                    Require Resident Agreement
                  </Label>
                  <p className="text-xs text-slate-500">
                    Enforce signed rental/PG agreement during resident check-in.
                  </p>
                </div>
                <Switch
                  id="agreementRequired"
                  checked={agreementRequired}
                  onCheckedChange={setAgreementRequired}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="extraJson">Extended Settings (JSON)</Label>
                <Textarea
                  id="extraJson"
                  rows={5}
                  className="font-mono text-xs"
                  value={extraJson}
                  onChange={(e) => setExtraJson(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                Save Settings
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
