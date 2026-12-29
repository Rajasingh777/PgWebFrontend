'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Eye, RefreshCw, Search } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { TenantAuditLog, TenantMember } from '@/types/api';
import { formatDateTime, PageHeader } from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

function OrgAuditLogsContent() {
  const {
    selectedTenantId,
    selectTenant,
    memberships,
    tenantProfile,
    orgProperties,
  } = useAuth();
  const [logs, setLogs] = useState<TenantAuditLog[]>([]);
  const [members, setMembers] = useState<TenantMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [propertyFilter, setPropertyFilter] = useState('ALL');
  const [detailLog, setDetailLog] = useState<TenantAuditLog | null>(null);

  const propertyMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of orgProperties) map.set(p.id, `${p.name} (${p.code})`);
    return map;
  }, [orgProperties]);

  const actorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) {
      map.set(m.user_id, m.full_name || m.email || m.phone || m.user_id);
    }
    return map;
  }, [members]);

  const loadLogs = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const [data, mems] = await Promise.all([
        apiRequest<TenantAuditLog[]>('/tenant/audit-logs'),
        apiRequest<TenantMember[]>('/tenant/members').catch(() => []),
      ]);
      setLogs(data);
      setMembers(mems);
    } catch (err) {
      toast.error(
        getErrorMessage(err, 'Failed to load organization audit logs'),
      );
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadLogs();
    }, 0);
    return () => clearTimeout(id);
  }, [loadLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (propertyFilter === 'ORG_WIDE' && l.property_id !== null) {
        return false;
      }
      if (
        propertyFilter !== 'ALL' &&
        propertyFilter !== 'ORG_WIDE' &&
        l.property_id !== propertyFilter
      ) {
        return false;
      }
      if (!q) return true;
      const actorName = (
        (l.actor_id ? actorMap.get(l.actor_id) : '') ?? ''
      ).toLowerCase();
      const propName = (
        (l.property_id ? propertyMap.get(l.property_id) : '') ?? ''
      ).toLowerCase();
      return (
        (l.action ?? '').toLowerCase().includes(q) ||
        (l.resource_type ?? '').toLowerCase().includes(q) ||
        actorName.includes(q) ||
        propName.includes(q) ||
        (l.actor_id ?? '').toLowerCase().includes(q)
      );
    });
  }, [logs, search, propertyFilter, actorMap, propertyMap]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Audit Logs"
        description={
          tenantProfile?.name
            ? `Activity & security trail for ${tenantProfile.name}.`
            : 'Track security, RBAC, property, resident, and billing changes across your selected organization.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {memberships.length > 1 && selectedTenantId && (
              <Select
                value={selectedTenantId}
                onValueChange={(v) => {
                  if (v) void selectTenant(v);
                }}
              >
                <SelectTrigger className="w-[210px] bg-white">
                  <SelectValue placeholder="Select Organization" />
                </SelectTrigger>
                <SelectContent>
                  {memberships.map((m, idx) => (
                    <SelectItem key={m.tenant_id} value={m.tenant_id}>
                      {m.tenant_id === selectedTenantId && tenantProfile?.name
                        ? tenantProfile.name
                        : `Organization ${idx + 1} (${m.is_owner ? 'Owner' : 'Member'})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select
              value={propertyFilter}
              onValueChange={(v) => {
                if (v) setPropertyFilter(v);
              }}
            >
              <SelectTrigger className="w-[200px] bg-white">
                <SelectValue placeholder="All Organization Logs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Organization Logs</SelectItem>
                <SelectItem value="ORG_WIDE">Organization-Wide Only</SelectItem>
                {orgProperties.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadLogs()}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
          </div>
        }
      />

      <div className="flex items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="bg-white pl-9"
            placeholder="Filter by action, resource, actor, property..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <span className="text-xs text-slate-500">
          {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70">
                <TableHead>Action</TableHead>
                <TableHead>Resource Type</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Property</TableHead>
                <TableHead>New Values</TableHead>
                <TableHead>Created At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={6}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No audit logs found for this selection.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((l) => {
                  const hasNewValues =
                    l.new_values !== null &&
                    l.new_values !== undefined &&
                    Object.keys(
                      typeof l.new_values === 'object' ? l.new_values : {},
                    ).length > 0;
                  const newValText = hasNewValues
                    ? JSON.stringify(l.new_values)
                    : '—';
                  const actorLabel = l.actor_id
                    ? actorMap.get(l.actor_id) || `${l.actor_id.slice(0, 8)}…`
                    : 'System';
                  return (
                    <TableRow key={l.id} className="hover:bg-slate-50/60">
                      <TableCell>
                        <Badge variant="secondary" className="font-mono text-xs">
                          {l.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-700">
                        {l.resource_type}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-slate-800">
                        {actorLabel}
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">
                        {l.property_id
                          ? propertyMap.get(l.property_id) || l.property_id
                          : 'Organization-Wide'}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="max-w-[220px] truncate font-mono text-xs text-slate-600">
                            {newValText}
                          </span>
                          {hasNewValues && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              title="View Payload"
                              onClick={() => setDetailLog(l)}
                            >
                              <Eye className="h-3.5 w-3.5 text-slate-500" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatDateTime(l.created_at)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(detailLog)}
        onOpenChange={(o) => {
          if (!o) setDetailLog(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Audit Payload — {detailLog?.action}</DialogTitle>
          </DialogHeader>
          <pre className="max-h-96 overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-xs text-slate-100">
            {JSON.stringify(detailLog?.new_values ?? {}, null, 2)}
          </pre>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function OrgAuditLogsPage() {
  return <OrgAuditLogsContent />;
}
