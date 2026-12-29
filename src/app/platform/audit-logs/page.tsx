'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { RefreshCw, Search } from 'lucide-react';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { PlatformAuditLog, PlatformTenant } from '@/types/api';
import { formatDateTime, PageHeader } from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export default function PlatformAuditLogsPage() {
  const [logs, setLogs] = useState<PlatformAuditLog[]>([]);
  const [tenants, setTenants] = useState<PlatformTenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [tenantFilter, setTenantFilter] = useState('');

  const loadLogs = useCallback(async (tenantId?: string) => {
    setLoading(true);
    try {
      const qs = tenantId?.trim()
        ? `?tenantId=${encodeURIComponent(tenantId.trim())}`
        : '';
      const [data, tenantList] = await Promise.all([
        apiRequest<PlatformAuditLog[]>(`/platform/audit-logs${qs}`),
        apiRequest<PlatformTenant[]>('/platform/tenants').catch(() => []),
      ]);
      setLogs(data);
      setTenants(tenantList);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load audit logs'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadLogs();
    }, 0);
    return () => clearTimeout(id);
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Audit Logs"
        description="Immutable audit trail of Root Platform reads and administrative actions."
        actions={
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadLogs(tenantFilter);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Filter by Tenant UUID"
                className="h-9 w-56 pl-8 text-xs"
                value={tenantFilter}
                onChange={(e) => setTenantFilter(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary" size="sm">
              Filter
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setTenantFilter('');
                void loadLogs('');
              }}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
          </form>
        }
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Resource</TableHead>
                <TableHead>Organization</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={idx}>
                    <TableCell colSpan={6}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No audit log entries found.
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap text-xs text-slate-500">
                      {formatDateTime(log.created_at)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-xs">
                        {log.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-slate-700">
                      {log.resource_type}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-slate-700">
                      {log.tenant_id
                        ? tenants.find((t) => t.id === log.tenant_id)?.name ??
                          'Organization'
                        : 'Platform-Wide'}
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-slate-700">
                      {log.reason ?? '—'}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-500">
                      {log.ip ?? '—'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
