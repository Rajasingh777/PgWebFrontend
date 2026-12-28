'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Key,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Shield,
  UserPlus,
} from 'lucide-react';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  PlatformPermissionItem,
  PlatformRoleItem,
  PlatformUserItem,
} from '@/types/api';
import { PageHeader } from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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

export default function PlatformRolesPage() {
  const [permissions, setPermissions] = useState<PlatformPermissionItem[]>([]);
  const [roles, setRoles] = useState<PlatformRoleItem[]>([]);
  const [users, setUsers] = useState<PlatformUserItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [savingMatrix, setSavingMatrix] = useState(false);

  // Create permission dialog
  const [permOpen, setPermOpen] = useState(false);
  const [newPermKey, setNewPermKey] = useState('');
  const [savingPerm, setSavingPerm] = useState(false);

  // Create role dialog
  const [roleOpen, setRoleOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [savingRole, setSavingRole] = useState(false);

  // Assign role to platform user dialog
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignUserId, setAssignUserId] = useState('');
  const [assignRoleId, setAssignRoleId] = useState('');
  const [assigning, setAssigning] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [perms, roleList, userList] = await Promise.all([
        apiRequest<PlatformPermissionItem[]>('/platform/permissions'),
        apiRequest<PlatformRoleItem[]>('/platform/roles'),
        apiRequest<PlatformUserItem[]>('/platform/users').catch(() => []),
      ]);
      setPermissions(perms);
      setRoles(roleList);
      setUsers(userList);

      if (roleList.length > 0) {
        const target =
          roleList.find((r) => r.id === selectedRoleId) ?? roleList[0];
        setSelectedRoleId(target.id);
        setSelectedKeys(target.permissions ?? []);
      } else {
        setSelectedRoleId(null);
        setSelectedKeys([]);
      }
    } catch (err) {
      toast.error(
        getErrorMessage(err, 'Failed to load platform roles & permissions'),
      );
    } finally {
      setLoading(false);
    }
  }, [selectedRoleId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(id);
  }, [loadAll]);

  const activeRole = roles.find((r) => r.id === selectedRoleId) ?? null;

  function handleSelectRole(role: PlatformRoleItem) {
    setSelectedRoleId(role.id);
    setSelectedKeys(role.permissions ?? []);
  }

  function togglePerm(key: string) {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  async function handleSaveMatrix() {
    if (!activeRole) return;
    setSavingMatrix(true);
    try {
      await apiRequest(`/platform/roles/${activeRole.id}/permissions`, {
        method: 'PUT',
        body: { permissionKeys: selectedKeys },
      });
      toast.success(`Permissions updated for "${activeRole.name}"`);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update role permissions'));
    } finally {
      setSavingMatrix(false);
    }
  }

  async function handleCreatePermission(e: React.FormEvent) {
    e.preventDefault();
    if (!newPermKey.trim()) return;
    setSavingPerm(true);
    try {
      await apiRequest('/platform/permissions', {
        method: 'POST',
        body: { permissionKey: newPermKey.trim() },
      });
      toast.success(`Permission "${newPermKey}" created`);
      setNewPermKey('');
      setPermOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create permission'));
    } finally {
      setSavingPerm(false);
    }
  }

  async function handleCreateRole(e: React.FormEvent) {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    setSavingRole(true);
    try {
      const created = await apiRequest<PlatformRoleItem>('/platform/roles', {
        method: 'POST',
        body: { name: newRoleName.trim() },
      });
      toast.success(`Platform role "${created.name}" created`);
      setNewRoleName('');
      setRoleOpen(false);
      setSelectedRoleId(created.id);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create platform role'));
    } finally {
      setSavingRole(false);
    }
  }

  async function handleAssignRole(e: React.FormEvent) {
    e.preventDefault();
    if (!assignUserId || !assignRoleId) {
      toast.error('Please select both a platform user and a role.');
      return;
    }
    setAssigning(true);
    try {
      await apiRequest(`/platform/users/${assignUserId}/roles`, {
        method: 'POST',
        body: { roleId: assignRoleId },
      });
      toast.success('Platform role assigned to user');
      setAssignOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to assign platform role'));
    } finally {
      setAssigning(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Roles & Permissions"
        description="Define platform-level permissions, configure support roles, and assign them to platform staff."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadAll()}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPermOpen(true)}
            >
              <Key className="mr-1.5 h-4 w-4" />
              New Permission
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setAssignUserId(users.find((u) => !u.is_root)?.id ?? users[0]?.id ?? '');
                setAssignRoleId(activeRole?.id ?? roles[0]?.id ?? '');
                setAssignOpen(true);
              }}
            >
              <UserPlus className="mr-1.5 h-4 w-4" />
              Assign to User
            </Button>
            <Button size="sm" onClick={() => setRoleOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              New Platform Role
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-base">Platform Roles</CardTitle>
            <CardDescription>
              Select a role to configure its platform permissions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading ? (
              <Skeleton className="h-28 w-full" />
            ) : roles.length === 0 ? (
              <p className="text-sm text-slate-500">
                No platform roles yet. Create one to get started.
              </p>
            ) : (
              roles.map((role) => {
                const selected = role.id === selectedRoleId;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => handleSelectRole(role)}
                    className={`flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 shrink-0" />
                      <span className="text-sm font-medium">{role.name}</span>
                    </div>
                    <Badge
                      variant={selected ? 'secondary' : 'outline'}
                      className="text-xs"
                    >
                      {role.permissions?.length ?? 0}
                    </Badge>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">
                {activeRole
                  ? `Permissions for ${activeRole.name}`
                  : 'Platform Permission Matrix'}
              </CardTitle>
              <CardDescription>
                Toggle platform permissions granted to this role.
              </CardDescription>
            </div>
            {activeRole && (
              <Button
                size="sm"
                onClick={() => void handleSaveMatrix()}
                disabled={savingMatrix}
              >
                {savingMatrix ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                Save Permissions
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-48 w-full" />
            ) : permissions.length === 0 ? (
              <p className="text-sm text-slate-500">
                No platform permissions defined yet. Click &quot;New Permission&quot;
                to add keys like `platform.tenants.view`.
              </p>
            ) : !activeRole ? (
              <p className="text-sm text-slate-500">
                Select or create a platform role.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {permissions.map((perm) => (
                  <label
                    key={perm.id}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50"
                  >
                    <Checkbox
                      checked={selectedKeys.includes(perm.permission_key)}
                      onCheckedChange={() => togglePerm(perm.permission_key)}
                    />
                    <span className="font-mono text-xs font-medium text-slate-900">
                      {perm.permission_key}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create Permission Dialog */}
      <Dialog open={permOpen} onOpenChange={setPermOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Create Platform Permission</DialogTitle>
            <DialogDescription>
              e.g. `platform.tenants.view`, `platform.tenants.manage`
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePermission} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ppKey">Permission Key</Label>
              <Input
                id="ppKey"
                className="font-mono text-xs"
                placeholder="platform.tenants.manage"
                value={newPermKey}
                onChange={(e) => setNewPermKey(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPermOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingPerm}>
                {savingPerm && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Role Dialog */}
      <Dialog open={roleOpen} onOpenChange={setRoleOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Create Platform Role</DialogTitle>
            <DialogDescription>
              Define a platform-level support or ops role.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateRole} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="prName">Role Name</Label>
              <Input
                id="prName"
                placeholder="Support Lead"
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRoleOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingRole}>
                {savingRole && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Assign Platform Role to User Dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Platform Role to User</DialogTitle>
            <DialogDescription>
              Bind a platform role to a support staff account.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAssignRole} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Platform User</Label>
              <Select
                value={assignUserId}
                onValueChange={(v) => {
                  if (v) setAssignUserId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select platform user" />
                </SelectTrigger>
                <SelectContent>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.full_name || u.email} ({u.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Platform Role</Label>
              <Select
                value={assignRoleId}
                onValueChange={(v) => {
                  if (v) setAssignRoleId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAssignOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={assigning}>
                {assigning && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Assign Role
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
