'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Eye,
  Key,
  Loader2,
  Pencil,
  Plus,
  Search,
  Shield,
  Sparkles,
  UserCog,
  UserPlus,
} from 'lucide-react';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  PlatformPermissionItem,
  PlatformRoleItem,
  PlatformUserItem,
} from '@/types/api';
import { formatDateTime, StatusBadge } from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';

type ActiveTab = 'roles' | 'users';

export default function PlatformRolesPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('roles');
  const [permissions, setPermissions] = useState<PlatformPermissionItem[]>([]);
  const [roles, setRoles] = useState<PlatformRoleItem[]>([]);
  const [users, setUsers] = useState<PlatformUserItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [roleSearch, setRoleSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');

  // Edit Permissions modal
  const [permModalRole, setPermModalRole] = useState<PlatformRoleItem | null>(
    null,
  );
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [savingMatrix, setSavingMatrix] = useState(false);

  // Create permission dialog
  const [permOpen, setPermOpen] = useState(false);
  const [newPermKey, setNewPermKey] = useState('');
  const [savingPerm, setSavingPerm] = useState(false);

  // Create role dialog
  const [roleOpen, setRoleOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRolePerms, setNewRolePerms] = useState<string[]>([]);
  const [savingRole, setSavingRole] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Create support user dialog
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [uName, setUName] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uPass, setUPass] = useState('');
  const [uRoleName, setURoleName] = useState('');
  const [uReason, setUReason] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  // Assign role to platform user dialog
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignUserId, setAssignUserId] = useState('');
  const [assignRoleId, setAssignRoleId] = useState('');
  const [assigning, setAssigning] = useState(false);

  // Update user status dialog
  const [statusTarget, setStatusTarget] = useState<PlatformUserItem | null>(
    null,
  );
  const [nextStatus, setNextStatus] = useState<'ACTIVE' | 'DISABLED'>(
    'DISABLED',
  );
  const [statusReason, setStatusReason] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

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
    } catch (err) {
      toast.error(
        getErrorMessage(err, 'Failed to load platform roles & permissions'),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(id);
  }, [loadAll]);

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter((r) => r.name.toLowerCase().includes(q));
  }, [roles, roleSearch]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userStatusFilter !== 'ALL' && u.status !== userStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (u.full_name ?? '').toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userStatusFilter]);

  const groupedPermissions = useMemo(() => {
    const groups: Record<string, PlatformPermissionItem[]> = {};
    for (const p of permissions) {
      const parts = p.permission_key.split('.');
      const domain = parts.length >= 2 ? parts[1] : 'general';
      if (!groups[domain]) groups[domain] = [];
      groups[domain].push(p);
    }
    return Object.entries(groups);
  }, [permissions]);

  const roleUserCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const u of users) {
      for (const rName of u.roles ?? []) {
        map.set(rName, (map.get(rName) ?? 0) + 1);
      }
    }
    return map;
  }, [users]);

  function openEditPermissions(role: PlatformRoleItem) {
    setPermModalRole(role);
    setSelectedKeys(role.permissions ?? []);
  }

  function togglePerm(key: string) {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  async function handleSaveMatrix() {
    if (!permModalRole) return;
    setSavingMatrix(true);
    try {
      await apiRequest(`/platform/roles/${permModalRole.id}/permissions`, {
        method: 'PUT',
        body: { permissionKeys: selectedKeys },
      });
      toast.success(`Permissions updated for "${permModalRole.name}"`);
      setPermModalRole(null);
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

  async function handleSeedPermissions() {
    setSeeding(true);
    try {
      await apiRequest('/platform/permissions/seed', { method: 'POST' });
      toast.success('Default platform permissions seeded');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to seed platform permissions'));
    } finally {
      setSeeding(false);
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
      if (newRolePerms.length > 0) {
        await apiRequest(`/platform/roles/${created.id}/permissions`, {
          method: 'PUT',
          body: { permissionKeys: newRolePerms },
        });
      }
      toast.success(`Platform role "${created.name}" created`);
      setNewRoleName('');
      setNewRolePerms([]);
      setRoleOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create platform role'));
    } finally {
      setSavingRole(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!uReason.trim() || uPass.length < 8) {
      toast.error('Password (min 8 chars) and audit reason are required.');
      return;
    }
    setCreatingUser(true);
    try {
      await apiRequest('/platform/users', {
        method: 'POST',
        body: {
          email: uEmail.trim(),
          fullName: uName.trim(),
          password: uPass,
          roleName: uRoleName.trim() || undefined,
          reason: uReason.trim(),
        },
      });
      toast.success(`Support user "${uName}" created`);
      setUName('');
      setUEmail('');
      setUPass('');
      setURoleName('');
      setUReason('');
      setCreateUserOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create platform user'));
    } finally {
      setCreatingUser(false);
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

  async function handleUpdateUserStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!statusTarget || !statusReason.trim()) {
      toast.error('Audit reason is mandatory.');
      return;
    }
    setUpdatingStatus(true);
    try {
      await apiRequest(`/platform/users/${statusTarget.id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus, reason: statusReason.trim() },
      });
      toast.success(`Platform user updated to ${nextStatus}`);
      setStatusTarget(null);
      setStatusReason('');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update status'));
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Platform Roles &amp; Permissions
        </h1>
        <div className="mt-4 flex items-center gap-6 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('roles')}
            className={`flex items-center gap-2 border-b-2 pb-3 text-base font-semibold transition-colors ${
              activeTab === 'roles'
                ? 'border-[#4F46E5] text-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            <span>Platform Roles</span>
            <span className="rounded-full bg-[#EF4444] px-2 py-0.5 text-[11px] font-bold text-white">
              {roles.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-2 border-b-2 pb-3 text-base font-semibold transition-colors ${
              activeTab === 'users'
                ? 'border-[#4F46E5] text-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            <span>Platform Users</span>
            <span className="rounded-full bg-[#EF4444] px-2 py-0.5 text-[11px] font-bold text-white">
              {users.length}
            </span>
          </button>
        </div>
      </div>

      {activeTab === 'roles' ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">
                Role Search
              </Label>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search platform role..."
                  className="bg-white pl-9"
                  value={roleSearch}
                  onChange={(e) => setRoleSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => void handleSeedPermissions()}
                disabled={seeding}
              >
                {seeding ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-1.5 h-4 w-4 text-indigo-600" />
                )}
                Seed Default Permissions
              </Button>
              <Button variant="outline" onClick={() => setPermOpen(true)}>
                <Key className="mr-1.5 h-4 w-4" />
                Custom Permission
              </Button>
              <Button
                className="bg-[#5B4DF5] text-white hover:bg-[#4F46E5]"
                onClick={() => {
                  setNewRoleName('');
                  setNewRolePerms([]);
                  setRoleOpen(true);
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Add Role
              </Button>
            </div>
          </div>

          <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/70">
                    <TableHead className="font-semibold text-slate-700">
                      Role Name
                    </TableHead>
                    <TableHead className="font-semibold text-slate-700">
                      Permissions
                    </TableHead>
                    <TableHead className="font-semibold text-slate-700">
                      Users
                    </TableHead>
                    <TableHead className="text-right font-semibold text-slate-700">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={4}>
                          <Skeleton className="h-9 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : filteredRoles.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="py-12 text-center text-sm text-slate-500"
                      >
                        No platform roles found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredRoles.map((role) => (
                      <TableRow key={role.id} className="hover:bg-slate-50/60">
                        <TableCell className="font-semibold text-slate-900">
                          {role.name}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {(role.permissions ?? []).length === 0 ? (
                              <span className="text-xs text-slate-400">
                                None
                              </span>
                            ) : (
                              <>
                                {(role.permissions ?? [])
                                  .slice(0, 3)
                                  .map((pk) => (
                                    <Badge
                                      key={pk}
                                      variant="secondary"
                                      className="font-mono text-[10px]"
                                    >
                                      {pk}
                                    </Badge>
                                  ))}
                                {(role.permissions ?? []).length > 3 && (
                                  <Badge variant="outline" className="text-[10px]">
                                    +{role.permissions.length - 3} more
                                  </Badge>
                                )}
                              </>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-sm text-slate-800">
                          {roleUserCount.get(role.name) ?? 0}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 rounded-lg border-slate-200"
                              title="Edit Permissions"
                              onClick={() => openEditPermissions(role)}
                            >
                              <Eye className="h-4 w-4 text-slate-600" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 rounded-lg border-slate-200"
                              title="Assign to Platform User"
                              onClick={() => {
                                setAssignRoleId(role.id);
                                setAssignUserId(
                                  users.find((u) => !u.is_root)?.id ??
                                    users[0]?.id ??
                                    '',
                                );
                                setAssignOpen(true);
                              }}
                            >
                              <UserPlus className="h-4 w-4 text-slate-600" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 rounded-lg border-slate-200"
                              title="Edit Permissions"
                              onClick={() => openEditPermissions(role)}
                            >
                              <Pencil className="h-4 w-4 text-slate-600" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600">
                  User Search
                </Label>
                <div className="relative w-64">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search user by name or email..."
                    className="bg-white pl-9"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600">
                  Status
                </Label>
                <Select
                  value={userStatusFilter}
                  onValueChange={(v) => {
                    if (v) setUserStatusFilter(v);
                  }}
                >
                  <SelectTrigger className="w-36 bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Status</SelectItem>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="DISABLED">Disabled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="border-[#5B4DF5] text-[#5B4DF5] hover:bg-indigo-50"
                onClick={() => {
                  setAssignUserId(
                    users.find((u) => !u.is_root)?.id ?? users[0]?.id ?? '',
                  );
                  setAssignRoleId(roles[0]?.id ?? '');
                  setAssignOpen(true);
                }}
              >
                <UserPlus className="mr-1.5 h-4 w-4" />
                Assign Role
              </Button>
              <Button
                className="bg-[#5B4DF5] text-white hover:bg-[#4F46E5]"
                onClick={() => setCreateUserOpen(true)}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Create Support User
              </Button>
            </div>
          </div>

          <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/70">
                    <TableHead>User Name</TableHead>
                    <TableHead>Privilege</TableHead>
                    <TableHead>Roles</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((pu) => (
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
                      <TableCell className="font-semibold text-slate-800">
                        {pu.roles?.length > 0 ? pu.roles.join(', ') : '—'}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={pu.status} />
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatDateTime(pu.created_at)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 rounded-lg border-slate-200"
                            title="Assign Role"
                            onClick={() => {
                              setAssignUserId(pu.id);
                              setAssignRoleId(roles[0]?.id ?? '');
                              setAssignOpen(true);
                            }}
                          >
                            <UserPlus className="h-4 w-4 text-slate-600" />
                          </Button>
                          {!pu.is_root && (
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 rounded-lg border-slate-200"
                              title="Enable / Disable"
                              onClick={() => {
                                setStatusTarget(pu);
                                setNextStatus(
                                  pu.status === 'ACTIVE'
                                    ? 'DISABLED'
                                    : 'ACTIVE',
                                );
                                setStatusReason('');
                              }}
                            >
                              <UserCog className="h-4 w-4 text-slate-600" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Edit Platform Permissions Modal */}
      <Dialog
        open={Boolean(permModalRole)}
        onOpenChange={(o) => {
          if (!o) setPermModalRole(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900">
              Edit Platform Permissions
            </DialogTitle>
            <DialogDescription>
              Toggle platform permissions for{' '}
              <span className="font-semibold text-slate-900">
                {permModalRole?.name}
              </span>
              .
            </DialogDescription>
          </DialogHeader>

          {permissions.length === 0 ? (
            <div className="space-y-3 py-4 text-center">
              <p className="text-sm text-slate-500">
                No platform permissions found yet.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleSeedPermissions()}
                disabled={seeding}
              >
                {seeding ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-1.5 h-4 w-4 text-indigo-600" />
                )}
                Seed Default Permissions
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedPermissions.map(([domain, items]) => (
                <div
                  key={domain}
                  className="rounded-lg border border-slate-200 p-3.5"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {domain}
                    </h4>
                    <span className="text-[11px] text-slate-400">
                      {
                        items.filter((i) =>
                          selectedKeys.includes(i.permission_key),
                        ).length
                      }{' '}
                      / {items.length}
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {items.map((perm) => (
                      <label
                        key={perm.id}
                        className="flex cursor-pointer items-center gap-2.5 rounded-md border border-slate-100 bg-slate-50/50 px-2.5 py-2 hover:bg-slate-100/70"
                      >
                        <Checkbox
                          checked={selectedKeys.includes(perm.permission_key)}
                          onCheckedChange={() =>
                            togglePerm(perm.permission_key)
                          }
                        />
                        <span className="font-mono text-xs text-slate-800">
                          {perm.permission_key}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPermModalRole(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-[#5B4DF5] text-white hover:bg-[#4F46E5]"
              onClick={() => void handleSaveMatrix()}
              disabled={savingMatrix}
            >
              {savingMatrix && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
              <Button
                type="submit"
                className="bg-[#5B4DF5] text-white hover:bg-[#4F46E5]"
                disabled={savingPerm}
              >
                {savingPerm && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Role Dialog with Permission Checkboxes */}
      <Dialog open={roleOpen} onOpenChange={setRoleOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Add Platform Role</DialogTitle>
            <DialogDescription>
              Create a support role and select its platform permissions.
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
            {groupedPermissions.length > 0 && (
              <div className="space-y-3">
                <Label className="text-xs font-semibold text-slate-600">
                  Permissions ({newRolePerms.length} selected)
                </Label>
                <div className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
                  {groupedPermissions.map(([domain, items]) => (
                    <div
                      key={domain}
                      className="rounded-lg border border-slate-200 p-3"
                    >
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {domain}
                      </p>
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {items.map((perm) => (
                          <label
                            key={perm.id}
                            className="flex cursor-pointer items-center gap-2 text-xs"
                          >
                            <Checkbox
                              checked={newRolePerms.includes(
                                perm.permission_key,
                              )}
                              onCheckedChange={() =>
                                setNewRolePerms((prev) =>
                                  prev.includes(perm.permission_key)
                                    ? prev.filter(
                                        (k) => k !== perm.permission_key,
                                      )
                                    : [...prev, perm.permission_key],
                                )
                              }
                            />
                            <span className="font-mono text-[11px] text-slate-700">
                              {perm.permission_key}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRoleOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-[#5B4DF5] text-white hover:bg-[#4F46E5]"
                disabled={savingRole}
              >
                {savingRole && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Add Role
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Support User Dialog */}
      <Dialog open={createUserOpen} onOpenChange={setCreateUserOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Support User</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="puN">Full Name</Label>
                <Input
                  id="puN"
                  value={uName}
                  onChange={(e) => setUName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="puE">Email</Label>
                <Input
                  id="puE"
                  type="email"
                  value={uEmail}
                  onChange={(e) => setUEmail(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="puP">Password</Label>
                <Input
                  id="puP"
                  type="password"
                  minLength={8}
                  value={uPass}
                  onChange={(e) => setUPass(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="puR">Role Name (optional)</Label>
                <Input
                  id="puR"
                  value={uRoleName}
                  onChange={(e) => setURoleName(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="puRea">Audit Reason (Mandatory)</Label>
              <Textarea
                id="puRea"
                value={uReason}
                onChange={(e) => setUReason(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateUserOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-[#5B4DF5] text-white hover:bg-[#4F46E5]"
                disabled={creatingUser}
              >
                {creatingUser && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create User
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
              <Button
                type="submit"
                className="bg-[#5B4DF5] text-white hover:bg-[#4F46E5]"
                disabled={assigning}
              >
                {assigning && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Assign Role
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Update User Status Dialog */}
      <Dialog
        open={Boolean(statusTarget)}
        onOpenChange={(o) => {
          if (!o) setStatusTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Update User Status</DialogTitle>
            <DialogDescription>
              {statusTarget?.full_name || statusTarget?.email}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateUserStatus} className="space-y-4">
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
            <Textarea
              placeholder="Audit reason (mandatory)"
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              required
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setStatusTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updatingStatus}>
                {updatingStatus && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Update
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
