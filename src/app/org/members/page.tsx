'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { TenantMember } from '@/types/api';
import { ResetPasswordModal } from '@/components/reset-password-modal';
import {
  formatDateTime,
  PageHeader,
  StatusBadge,
} from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export default function OrgMembersPage() {
  const { selectedTenantId, isRootViewingOrg } = useAuth();
  const [members, setMembers] = useState<TenantMember[]>([]);
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<TenantMember | null>(null);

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

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !fullName.trim() || password.length < 8) {
      toast.error(
        'Full name, email, and password (min 8 characters) are required.',
      );
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/tenant/members', {
        method: 'POST',
        body: {
          email: email.trim(),
          fullName: fullName.trim(),
          phone: phone.trim() || undefined,
          password,
        },
      });
      toast.success(`Member "${fullName}" added to organization`);
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setAddOpen(false);
      await loadMembers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to add member'));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleMemberStatus(member: TenantMember) {
    const nextStatus = member.status === 'ACTIVE' ? 'REVOKED' : 'ACTIVE';
    setTogglingId(member.membership_id);
    try {
      await apiRequest(`/tenant/members/${member.membership_id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      toast.success(
        `Member ${member.full_name || member.email || ''} ${nextStatus === 'ACTIVE' ? 'activated' : 'deactivated'}`,
      );
      await loadMembers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update member status'));
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Members"
        description="Onboard staff members and view active owners in this organization."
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
            <Link
              href="/org/roles"
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              <Shield className="mr-2 h-4 w-4" />
              Assign Roles
            </Link>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Member
            </Button>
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
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <TableRow key={idx}>
                    <TableCell colSpan={6}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : members.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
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
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {!m.is_owner &&
                          (m.status === 'ACTIVE' || m.status === 'REVOKED') && (
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 rounded-lg border-slate-200"
                              title={
                                m.status === 'ACTIVE'
                                  ? 'Deactivate Member'
                                  : 'Activate Member'
                              }
                              disabled={togglingId === m.membership_id}
                              onClick={() => void handleToggleMemberStatus(m)}
                            >
                              {togglingId === m.membership_id ? (
                                <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
                              ) : m.status === 'ACTIVE' ? (
                                <UserX className="h-4 w-4 text-rose-600" />
                              ) : (
                                <UserCheck className="h-4 w-4 text-emerald-600" />
                              )}
                            </Button>
                          )}
                        {(!m.is_owner || isRootViewingOrg) && (
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 rounded-lg border-slate-200"
                            title="Reset Password"
                            onClick={() => setResetTarget(m)}
                          >
                            <Lock className="h-4 w-4 text-slate-600" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Organization Member</DialogTitle>
            <DialogDescription>
              Creates a user account if needed and links an active membership.
              Assign a custom role afterward in Roles &amp; Permissions.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddMember} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="mFullName">Full Name</Label>
                <Input
                  id="mFullName"
                  placeholder="Rahul Manager"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mEmail">Email</Label>
                <Input
                  id="mEmail"
                  type="email"
                  placeholder="manager@urbanstay.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="mPhone">Phone (optional)</Label>
                <Input
                  id="mPhone"
                  placeholder="+919811119999"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mPass">Password</Label>
                <Input
                  id="mPass"
                  type="password"
                  minLength={8}
                  placeholder="Min 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Add Member
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ResetPasswordModal
        open={Boolean(resetTarget)}
        onOpenChange={(o) => {
          if (!o) setResetTarget(null);
        }}
        targetName={
          resetTarget?.full_name || resetTarget?.email || 'Member'
        }
        onSubmit={async ({ newPassword, confirmNewPassword }) => {
          if (!resetTarget) return;
          try {
            await apiRequest(
              `/tenant/members/${resetTarget.membership_id}/reset-password`,
              {
                method: 'PATCH',
                body: { newPassword, confirmNewPassword },
              },
            );
            toast.success(
              `Password reset for ${resetTarget.full_name || resetTarget.email}`,
            );
          } catch (err) {
            toast.error(getErrorMessage(err, 'Failed to reset password'));
            throw err;
          }
        }}
      />
    </div>
  );
}
