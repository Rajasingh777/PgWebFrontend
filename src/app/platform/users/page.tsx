'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Lock, Plus, RefreshCw, Shield, UserCog } from 'lucide-react';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { PlatformUserItem } from '@/types/api';
import { ResetPasswordModal } from '@/components/reset-password-modal';
import {
  formatDateTime,
  PageHeader,
  StatusBadge,
} from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { Textarea } from '@/components/ui/textarea';

export default function PlatformUsersPage() {
  const [users, setUsers] = useState<PlatformUserItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Create support user dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [roleName, setRoleName] = useState('');
  const [reason, setReason] = useState('');
  const [creating, setCreating] = useState(false);

  // Status dialog
  const [statusTarget, setStatusTarget] = useState<PlatformUserItem | null>(
    null,
  );
  const [nextStatus, setNextStatus] = useState<'ACTIVE' | 'DISABLED'>(
    'DISABLED',
  );
  const [statusReason, setStatusReason] = useState('');
  const [updating, setUpdating] = useState(false);

  // Reset password dialog
  const [resetTarget, setResetTarget] = useState<PlatformUserItem | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<PlatformUserItem[]>('/platform/users');
      setUsers(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load platform users'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadUsers();
    }, 0);
    return () => clearTimeout(id);
  }, [loadUsers]);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) {
      toast.error('Audit reason is mandatory.');
      return;
    }
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters.');
      return;
    }
    setCreating(true);
    try {
      await apiRequest('/platform/users', {
        method: 'POST',
        body: {
          email: email.trim(),
          fullName: fullName.trim(),
          password,
          roleName: roleName.trim() || undefined,
          reason: reason.trim(),
        },
      });
      toast.success(`Support user "${email}" created`);
      setEmail('');
      setFullName('');
      setPassword('');
      setRoleName('');
      setReason('');
      setCreateOpen(false);
      await loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create platform user'));
    } finally {
      setCreating(false);
    }
  }

  async function handleUpdateStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!statusTarget || !statusReason.trim()) {
      toast.error('Audit reason is mandatory.');
      return;
    }
    setUpdating(true);
    try {
      await apiRequest(`/platform/users/${statusTarget.id}/status`, {
        method: 'PATCH',
        body: {
          status: nextStatus,
          reason: statusReason.trim(),
        },
      });
      toast.success(`Platform user status updated to ${nextStatus}`);
      setStatusTarget(null);
      setStatusReason('');
      await loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update user status'));
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Users"
        description="Manage Root Platform Owner and non-root platform support staff."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadUsers()}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Support User
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Privilege</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={6}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No platform users found.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((pu) => (
                  <TableRow key={pu.id}>
                    <TableCell>
                      <div className="font-medium text-slate-900">
                        {pu.full_name || 'Platform User'}
                      </div>
                      <div className="text-xs text-slate-500">{pu.email}</div>
                    </TableCell>
                    <TableCell>
                      {pu.is_root ? (
                        <Badge className="bg-indigo-600 text-white hover:bg-indigo-600">
                          <Shield className="mr-1 h-3 w-3" />
                          Root Owner
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Support Staff</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {pu.roles?.length > 0
                          ? pu.roles.map((r) => (
                              <Badge key={r} variant="outline">
                                {r}
                              </Badge>
                            ))
                          : '—'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={pu.status} />
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDateTime(pu.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      {!pu.is_root && (
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setStatusTarget(pu);
                              setNextStatus(
                                pu.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE',
                              );
                              setStatusReason('');
                            }}
                          >
                            <UserCog className="mr-1.5 h-3.5 w-3.5" />
                            {pu.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 rounded-lg border-slate-200"
                            title="Reset Password"
                            onClick={() => setResetTarget(pu)}
                          >
                            <Lock className="h-4 w-4 text-slate-600" />
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create Support User Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Non-Root Support User</DialogTitle>
            <DialogDescription>
              Provisions a platform support account (`is_root: false`).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="puName">Full Name</Label>
                <Input
                  id="puName"
                  placeholder="Support Lead"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="puEmail">Email</Label>
                <Input
                  id="puEmail"
                  type="email"
                  placeholder="support@staysphere.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="puPass">Password</Label>
                <Input
                  id="puPass"
                  type="password"
                  minLength={8}
                  placeholder="Min 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="puRole">Role Name (optional)</Label>
                <Input
                  id="puRole"
                  placeholder="Support Escalation"
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="puReason">Audit Reason (Mandatory)</Label>
              <Textarea
                id="puReason"
                placeholder="Onboarding platform support staff"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create Support User
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Update Status Dialog */}
      <Dialog
        open={Boolean(statusTarget)}
        onOpenChange={(o) => {
          if (!o) setStatusTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Update Platform User Status</DialogTitle>
            <DialogDescription>
              {statusTarget?.full_name || statusTarget?.email}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateStatus} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={nextStatus}
                onValueChange={(v) => {
                  if (v) setNextStatus(v as 'ACTIVE' | 'DISABLED');
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                  <SelectItem value="DISABLED">DISABLED</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="puStatReason">Audit Reason (Mandatory)</Label>
              <Textarea
                id="puStatReason"
                placeholder="Disabled inactive support user"
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setStatusTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updating}>
                {updating && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Update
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
          resetTarget?.full_name || resetTarget?.email || 'Platform User'
        }
        onSubmit={async ({ newPassword, confirmNewPassword }) => {
          if (!resetTarget) return;
          try {
            await apiRequest(
              `/platform/users/${resetTarget.user_id}/reset-password`,
              {
                method: 'PATCH',
                body: {
                  newPassword,
                  confirmNewPassword,
                  reason: 'Reset by Root Admin',
                },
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
