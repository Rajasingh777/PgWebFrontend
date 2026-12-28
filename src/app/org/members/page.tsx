'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { RefreshCw, Shield } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { TenantMember } from '@/types/api';
import {
  formatDateTime,
  PageHeader,
  StatusBadge,
} from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import Link from 'next/link';

export default function OrgMembersPage() {
  const { selectedTenantId } = useAuth();
  const [members, setMembers] = useState<TenantMember[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMembers = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const data = await apiRequest<TenantMember[]>('/tenant/members');
      setMembers(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load organization members'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadMembers();
    }, 0);
    return () => clearTimeout(id);
  }, [loadMembers]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Members"
        description="View active staff and owners in this organization."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadMembers()}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
            <Link href="/org/roles" className={buttonVariants({ size: 'sm' })}>
              <Shield className="mr-2 h-4 w-4" />
              Assign Roles
            </Link>
          </>
        }
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Authority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Joined</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <TableRow key={idx}>
                    <TableCell colSpan={5}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : members.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No members found.
                  </TableCell>
                </TableRow>
              ) : (
                members.map((m) => (
                  <TableRow key={m.membership_id}>
                    <TableCell>
                      <div className="font-medium text-slate-900">
                        {m.full_name || 'Unnamed User'}
                      </div>
                      <div className="font-mono text-xs text-slate-500">
                        {m.membership_id.slice(0, 8)}…
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-700">
                      <div>{m.email ?? '—'}</div>
                      {m.phone && (
                        <div className="text-slate-500">{m.phone}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      {m.is_owner ? (
                        <Badge className="bg-indigo-600 text-white hover:bg-indigo-600">
                          Owner
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Custom Role</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={m.status} />
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDateTime(m.created_at)}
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
