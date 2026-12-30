'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Layers,
  RefreshCw,
  ServerCrash,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { PlatformHealthResponse } from '@/types/api';
import { formatDateTime } from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

function formatUptime(seconds: number | undefined): string {
  if (seconds === undefined || Number.isNaN(seconds)) return '—';
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const parts: string[] = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0 || d > 0) parts.push(`${h}h`);
  if (m > 0 || h > 0 || d > 0) parts.push(`${m}m`);
  parts.push(`${rem}s`);
  return parts.join(' ');
}

export function SystemHealthMonitor({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const { platformUser } = useAuth();
  const isRootOwner = Boolean(platformUser?.is_root);

  const [health, setHealth] = useState<PlatformHealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedModules, setExpandedModules] = useState<
    Record<string, boolean>
  >({});

  const loadHealth = useCallback(async () => {
    if (!isRootOwner) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest<PlatformHealthResponse>('/platform/health');
      setHealth(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load system health'));
    } finally {
      setLoading(false);
    }
  }, [isRootOwner]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadHealth();
    }, 0);
    return () => clearTimeout(id);
  }, [loadHealth]);

  function toggleModule(modName: string) {
    setExpandedModules((prev) => ({
      ...prev,
      [modName]: !prev[modName],
    }));
  }

  const isUp = health?.overallStatus?.toLowerCase() === 'up';
  const downCount = health?.downModulesCount ?? 0;

  if (!isRootOwner) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            System &amp; API Health Monitor
          </h2>
          <p className="text-xs text-slate-500">
            Real-time module availability, response latency, and endpoint status.
            {health?.checkedAt && (
              <span className="ml-2 font-mono text-slate-400">
                Last checked: {formatDateTime(health.checkedAt)}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {embedded && (
            <Link
              href="/platform/health"
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              Full Health View
            </Link>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadHealth()}
            disabled={loading}
          >
            <RefreshCw
              className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            Refresh Health
          </Button>
        </div>
      </div>

      {/* Prominent Down Modules Alert */}
      {!loading && downCount > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-rose-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold">
              {downCount} {downCount === 1 ? 'module is' : 'modules are'}{' '}
              currently down or degraded
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(health?.downModules ?? []).map((mod) => (
                <Badge
                  key={mod}
                  className="bg-rose-600 text-white hover:bg-rose-600"
                >
                  {mod}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Overall Status
            </CardTitle>
            {isUp ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <ServerCrash className="h-4 w-4 text-rose-600" />
            )}
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <Badge
                className={
                  isUp
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50'
                    : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-50'
                }
              >
                {(health?.overallStatus ?? 'unknown').toUpperCase()}
              </Badge>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Total Modules
            </CardTitle>
            <Layers className="h-4 w-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <div className="font-mono text-2xl font-bold text-slate-900">
                {health?.totalModules ?? 0}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Down Modules
            </CardTitle>
            <Activity
              className={`h-4 w-4 ${downCount > 0 ? 'text-rose-600' : 'text-emerald-600'}`}
            />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <div
                className={`font-mono text-2xl font-bold ${
                  downCount > 0 ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                {downCount}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Server Uptime
            </CardTitle>
            <Clock className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-7 w-28" />
            ) : (
              <div>
                <div className="font-mono text-xl font-bold text-slate-900">
                  {formatUptime(health?.uptimeSeconds)}
                </div>
                <div className="font-mono text-[11px] text-slate-400">
                  {health?.uptimeSeconds ?? 0}s
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Module Health List */}
      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 py-3">
          <CardTitle className="text-base font-semibold text-slate-900">
            Module &amp; Endpoint Health
          </CardTitle>
          <CardDescription className="text-xs">
            Click any module to inspect individual API endpoint status.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100 p-0">
          {loading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : (health?.modules ?? []).length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No module health telemetry returned.
            </div>
          ) : (
            (health?.modules ?? []).map((mod) => {
              const expanded = Boolean(expandedModules[mod.module]);
              const modUp = mod.status?.toLowerCase() === 'up';
              return (
                <div key={mod.module} className="bg-white">
                  <button
                    type="button"
                    onClick={() => toggleModule(mod.module)}
                    className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-slate-50/70"
                  >
                    <div className="flex items-center gap-2.5">
                      {expanded ? (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      )}
                      <span className="font-semibold capitalize text-slate-900">
                        {mod.module.replace(/_/g, ' ')}
                      </span>
                      <Badge
                        className={
                          modUp
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50'
                            : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-50'
                        }
                      >
                        {mod.status.toUpperCase()}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-slate-600">
                      <span className="font-mono">{mod.latencyMs} ms</span>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {mod.endpointsCount}{' '}
                        {mod.endpointsCount === 1 ? 'endpoint' : 'endpoints'}
                      </Badge>
                    </div>
                  </button>

                  {expanded && (
                    <div className="border-t border-slate-100 bg-slate-50/60 px-6 py-3">
                      {(mod.endpoints ?? []).length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No endpoints listed for this module.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {mod.endpoints.map((ep, idx) => {
                            const epUp = ep.status?.toLowerCase() === 'up';
                            return (
                              <div
                                key={`${ep.method}-${ep.path}-${idx}`}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                              >
                                <div className="flex items-center gap-2.5">
                                  <Badge
                                    variant="secondary"
                                    className="w-16 justify-center font-mono text-[10px] font-bold"
                                  >
                                    {ep.method}
                                  </Badge>
                                  <span className="font-mono text-slate-800">
                                    {ep.path}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  {ep.latencyMs !== undefined && (
                                    <span className="font-mono text-[11px] text-slate-500">
                                      {ep.latencyMs} ms
                                    </span>
                                  )}
                                  <span
                                    className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold ${
                                      epUp
                                        ? 'text-emerald-700'
                                        : 'text-rose-700'
                                    }`}
                                  >
                                    <span
                                      className={`h-2 w-2 rounded-full ${
                                        epUp ? 'bg-emerald-500' : 'bg-rose-500'
                                      }`}
                                    />
                                    {ep.status.toUpperCase()}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
