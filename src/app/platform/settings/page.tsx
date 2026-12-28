'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, RefreshCw, Save } from 'lucide-react';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { PlatformSettingItem } from '@/types/api';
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
import { Textarea } from '@/components/ui/textarea';

const DEFAULT_BRANDING = JSON.stringify(
  { appName: 'StaySphere', primaryColor: '#2563EB' },
  null,
  2,
);

const DEFAULT_MODULES = JSON.stringify(
  { mess: true, gatePasses: true, utilities: true, staffAttendance: true },
  null,
  2,
);

export default function PlatformSettingsPage() {
  const [settings, setSettings] = useState<PlatformSettingItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Branding
  const [brandingJson, setBrandingJson] = useState(DEFAULT_BRANDING);
  const [brandingReason, setBrandingReason] = useState('');
  const [savingBranding, setSavingBranding] = useState(false);

  // Global Modules
  const [modulesJson, setModulesJson] = useState(DEFAULT_MODULES);
  const [modulesReason, setModulesReason] = useState('');
  const [savingModules, setSavingModules] = useState(false);

  // Custom key
  const [customKey, setCustomKey] = useState('');
  const [customJson, setCustomJson] = useState('{}');
  const [customReason, setCustomReason] = useState('');
  const [savingCustom, setSavingCustom] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<PlatformSettingItem[]>(
        '/platform/settings',
      );
      setSettings(data);

      const branding = data.find((s) => s.key === 'branding');
      if (branding) setBrandingJson(JSON.stringify(branding.value, null, 2));

      const mods = data.find((s) => s.key === 'global_modules');
      if (mods) setModulesJson(JSON.stringify(mods.value, null, 2));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load platform settings'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadSettings();
    }, 0);
    return () => clearTimeout(id);
  }, [loadSettings]);

  async function saveSetting(
    key: string,
    jsonText: string,
    reason: string,
    setBusy: (b: boolean) => void,
    clearReason: () => void,
  ) {
    if (!key.trim() || !reason.trim()) {
      toast.error('Setting key and audit reason are mandatory.');
      return;
    }
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      toast.error(`Invalid JSON for "${key}".`);
      return;
    }

    setBusy(true);
    try {
      await apiRequest('/platform/settings', {
        method: 'PUT',
        body: {
          key: key.trim(),
          value: parsed,
          reason: reason.trim(),
        },
      });
      toast.success(`Updated "${key}" setting`);
      clearReason();
      await loadSettings();
    } catch (err) {
      toast.error(getErrorMessage(err, `Failed to update "${key}"`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Global Settings & Modules"
        description="Configure platform-wide branding, feature module flags, and custom settings."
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

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Branding */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Platform Branding (`branding`)
              </CardTitle>
              <CardDescription>
                Last updated:{' '}
                {formatDateTime(
                  settings.find((s) => s.key === 'branding')?.updated_at,
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void saveSetting(
                    'branding',
                    brandingJson,
                    brandingReason,
                    setSavingBranding,
                    () => setBrandingReason(''),
                  );
                }}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="bJson">JSON Value</Label>
                  <Textarea
                    id="bJson"
                    rows={6}
                    className="font-mono text-xs"
                    value={brandingJson}
                    onChange={(e) => setBrandingJson(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bReason">Audit Reason (Mandatory)</Label>
                  <Input
                    id="bReason"
                    placeholder="Updated platform branding"
                    value={brandingReason}
                    onChange={(e) => setBrandingReason(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" disabled={savingBranding}>
                  {savingBranding ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Save Branding
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Global Modules */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Global Modules (`global_modules`)
              </CardTitle>
              <CardDescription>
                Last updated:{' '}
                {formatDateTime(
                  settings.find((s) => s.key === 'global_modules')?.updated_at,
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void saveSetting(
                    'global_modules',
                    modulesJson,
                    modulesReason,
                    setSavingModules,
                    () => setModulesReason(''),
                  );
                }}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="mJson">JSON Value</Label>
                  <Textarea
                    id="mJson"
                    rows={6}
                    className="font-mono text-xs"
                    value={modulesJson}
                    onChange={(e) => setModulesJson(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mReason">Audit Reason (Mandatory)</Label>
                  <Input
                    id="mReason"
                    placeholder="Updated global module flags"
                    value={modulesReason}
                    onChange={(e) => setModulesReason(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" disabled={savingModules}>
                  {savingModules ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Save Modules
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Custom Setting Upsert */}
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="text-base">Custom Platform Setting</CardTitle>
          <CardDescription>
            Create or update any platform setting key.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void saveSetting(
                customKey,
                customJson,
                customReason,
                setSavingCustom,
                () => {
                  setCustomKey('');
                  setCustomJson('{}');
                  setCustomReason('');
                },
              );
            }}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cKey">Setting Key</Label>
                <Input
                  id="cKey"
                  className="font-mono text-xs"
                  placeholder="maintenance_mode"
                  value={customKey}
                  onChange={(e) => setCustomKey(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cReason">Audit Reason (Mandatory)</Label>
                <Input
                  id="cReason"
                  placeholder="Updated custom setting"
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cJson">JSON Value</Label>
              <Textarea
                id="cJson"
                rows={4}
                className="font-mono text-xs"
                value={customJson}
                onChange={(e) => setCustomJson(e.target.value)}
                required
              />
            </div>
            <Button type="submit" disabled={savingCustom}>
              {savingCustom ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Save Setting
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
