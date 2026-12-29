'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Eye,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import { ResetPasswordModal } from '@/components/reset-password-modal';
import type {
  PermissionItem,
  PropertyItem,
  RoleAssignmentItem,
  RoleItem,
  TenantMember,
} from '@/types/api';
import { formatDateTime, StatusBadge } from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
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
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type ActiveTab = 'roles' | 'users';

export default function OrgRolesPage() {
  const { selectedTenantId, isRootViewingOrg } = useAuth();
  const [activeTab, setActiveTab] = useState<ActiveTab>('roles');

  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [members, setMembers] = useState<TenantMember[]>([]);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [assignments, setAssignments] = useState<RoleAssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filters
  const [roleSearch, setRoleSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');

  // View / Edit Role & Permissions modal
  const [permModalRole, setPermModalRole] = useState<RoleItem | null>(null);
  const [permReadOnly, setPermReadOnly] = useState(false);
  const [modalRoleName, setModalRoleName] = useState('');
  const [modalScope, setModalScope] = useState('ALL');
  const [modalDesc, setModalDesc] = useState('');
  const [modalActive, setModalActive] = useState(true);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [savingPerms, setSavingPerms] = useState(false);

  // Create Role modal
  const [createRoleOpen, setCreateRoleOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [creatingRole, setCreatingRole] = useState(false);

  // Delete Role modal
  const [deleteTarget, setDeleteTarget] = useState<RoleItem | null>(null);
  const [deletingRole, setDeletingRole] = useState(false);

  // Create User (Member) modal
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [uName, setUName] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uPhone, setUPhone] = useState('');
  const [uPass, setUPass] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  // Assign Role modal
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignMembershipId, setAssignMembershipId] = useState('');
  const [assignRoleId, setAssignRoleId] = useState('');
  const [assignPropertyId, setAssignPropertyId] = useState<string>('ALL');
  const [assigning, setAssigning] = useState(false);
  const [togglingMemberId, setTogglingMemberId] = useState<string | null>(null);
  const [resetMemberTarget, setResetMemberTarget] =
    useState<TenantMember | null>(null);

  const loadAll = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const [r, p, m, props, asgns] = await Promise.all([
        apiRequest<RoleItem[]>('/roles'),
        apiRequest<PermissionItem[]>('/permissions'),
        apiRequest<TenantMember[]>('/tenant/members').catch(() => []),
        apiRequest<PropertyItem[]>('/properties').catch(() => []),
        apiRequest<RoleAssignmentItem[]>('/roles/assignments').catch(() => []),
      ]);
      setRoles(r);
      setPermissions(p);
      setMembers(m);
      setProperties(props);
      setAssignments(asgns);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load roles & permissions'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(id);
  }, [loadAll]);

  // Group all permissions per module into matrix columns without dropping any permission
  const moduleRows = useMemo(() => {
    const map: Record<string, PermissionItem[]> = {};
    for (const perm of permissions) {
      const mod = perm.module || 'general';
      if (!map[mod]) map[mod] = [];
      map[mod].push(perm);
    }
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([mod, items]) => {
        const usedIds = new Set<string>();
        const pickFirst = (actions: string[]) => {
          const match = items.find(
            (i) =>
              !usedIds.has(i.permission_key) &&
              actions.some((a) => i.permission_key.endsWith(`.${a}`)),
          );
          if (match) usedIds.add(match.permission_key);
          return match;
        };
        const viewPerm = pickFirst(['view', 'read', 'list']);
        const createPerm = pickFirst(['create', 'collect', 'add', 'issue']);
        const editPerm = pickFirst([
          'update',
          'edit',
          'assign',
          'transfer',
          'repair',
          'manage',
          'verify',
        ]);
        const deletePerm = pickFirst([
          'archive',
          'delete',
          'checkout',
          'refund',
          'revoke',
        ]);
        const approvePerm = pickFirst([
          'approve',
          'resolve',
          'close',
          'export',
          'decide',
        ]);
        const extraPerms = items.filter(
          (i) => !usedIds.has(i.permission_key),
        );
        return {
          module: mod,
          label: mod.replace(/_/g, ' '),
          allKeys: items.map((i) => i.permission_key),
          viewPerm,
          createPerm,
          editPerm,
          deletePerm,
          approvePerm,
          extraPerms,
        };
      });
  }, [permissions]);

  const roleUserCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of assignments) {
      map.set(a.role_id, (map.get(a.role_id) ?? 0) + 1);
    }
    return map;
  }, [assignments]);

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter((r) => r.name.toLowerCase().includes(q));
  }, [roles, roleSearch]);

  const memberAssignmentsMap = useMemo(() => {
    const map = new Map<string, RoleAssignmentItem[]>();
    for (const a of assignments) {
      const list = map.get(a.membership_id) ?? [];
      list.push(a);
      map.set(a.membership_id, list);
    }
    return map;
  }, [assignments]);

  const filteredMembers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return members.filter((m) => {
      if (userStatusFilter !== 'ALL' && m.status !== userStatusFilter) {
        return false;
      }
      const mAssigns = memberAssignmentsMap.get(m.membership_id) ?? [];
      if (userRoleFilter !== 'ALL') {
        const hasRole = mAssigns.some((a) => a.role_id === userRoleFilter);
        if (!hasRole) return false;
      }
      if (!q) return true;
      return (
        (m.full_name ?? '').toLowerCase().includes(q) ||
        (m.email ?? '').toLowerCase().includes(q)
      );
    });
  }, [members, userSearch, userStatusFilter, userRoleFilter, memberAssignmentsMap]);

  function openPermissionsModal(role: RoleItem, readOnly: boolean) {
    setPermModalRole(role);
    setPermReadOnly(readOnly);
    setModalRoleName(role.name);
    setModalScope('ALL');
    setModalDesc(
      role.is_system_role
        ? `${role.name} — System Role`
        : `${role.name} — Custom Role`,
    );
    setModalActive(true);
    setSelectedKeys(role.permissions ?? []);
  }

  function togglePermission(key: string) {
    if (permReadOnly) return;
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  function toggleModuleAll(keys: string[]) {
    if (permReadOnly || keys.length === 0) return;
    const allSelected = keys.every((k) => selectedKeys.includes(k));
    if (allSelected) {
      setSelectedKeys((prev) => prev.filter((k) => !keys.includes(k)));
    } else {
      setSelectedKeys((prev) => Array.from(new Set([...prev, ...keys])));
    }
  }

  async function handleSavePermissions() {
    if (!permModalRole || permReadOnly) return;
    const trimmedName = modalRoleName.trim();
    if (!permModalRole.is_system_role && !trimmedName) {
      toast.error('Role name cannot be empty.');
      return;
    }
    setSavingPerms(true);
    try {
      if (!permModalRole.is_system_role && trimmedName !== permModalRole.name) {
        await apiRequest(`/roles/${permModalRole.id}`, {
          method: 'PATCH',
          body: { name: trimmedName },
        });
      }
      await apiRequest(`/roles/${permModalRole.id}/permissions`, {
        method: 'PUT',
        body: { permissionKeys: selectedKeys },
      });
      toast.success(`Role "${trimmedName || permModalRole.name}" updated`);
      setPermModalRole(null);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update role permissions'));
    } finally {
      setSavingPerms(false);
    }
  }

  async function handleCreateRole(e: React.FormEvent) {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    setCreatingRole(true);
    try {
      const created = await apiRequest<RoleItem>('/roles', {
        method: 'POST',
        body: { name: newRoleName.trim() },
      });
      toast.success(`Role "${created.name}" created`);
      setNewRoleName('');
      setCreateRoleOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create role'));
    } finally {
      setCreatingRole(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!uName.trim() || !uEmail.trim() || uPass.length < 8) {
      toast.error('Full name, email, and password (min 8 chars) are required.');
      return;
    }
    setCreatingUser(true);
    try {
      await apiRequest('/tenant/members', {
        method: 'POST',
        body: {
          fullName: uName.trim(),
          email: uEmail.trim(),
          phone: uPhone.trim() || undefined,
          password: uPass,
        },
      });
      toast.success(`User "${uName}" created`);
      setUName('');
      setUEmail('');
      setUPhone('');
      setUPass('');
      setCreateUserOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create user'));
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleAssignRole(e: React.FormEvent) {
    e.preventDefault();
    if (!assignMembershipId || !assignRoleId) {
      toast.error('Please select both a user and a role.');
      return;
    }
    setAssigning(true);
    try {
      await apiRequest('/roles/assign', {
        method: 'POST',
        body: {
          membershipId: assignMembershipId,
          roleId: assignRoleId,
          propertyId: assignPropertyId === 'ALL' ? null : assignPropertyId,
        },
      });
      toast.success('Role assigned to user');
      setAssignOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to assign role'));
    } finally {
      setAssigning(false);
    }
  }

  async function handleDeleteRole() {
    if (!deleteTarget) return;
    setDeletingRole(true);
    try {
      await apiRequest(`/roles/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success(`Role "${deleteTarget.name}" deleted`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete role'));
    } finally {
      setDeletingRole(false);
    }
  }

  async function handleToggleMemberStatus(member: TenantMember) {
    const nextStatus = member.status === 'ACTIVE' ? 'REVOKED' : 'ACTIVE';
    setTogglingMemberId(member.membership_id);
    try {
      await apiRequest(`/tenant/members/${member.membership_id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      toast.success(
        `Member ${member.full_name || member.email || ''} ${nextStatus === 'ACTIVE' ? 'activated' : 'deactivated'}`,
      );
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update member status'));
    } finally {
      setTogglingMemberId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          User Roles &amp; Permissions
        </h1>
        <div className="mt-4 flex items-center gap-6 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('roles')}
            className={`flex items-center gap-2 border-b-2 pb-3 text-base font-semibold transition-colors ${activeTab === 'roles'
              ? 'border-[#4F46E5] text-slate-900'
              : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
          >
            <span>Roles and Permissions</span>
            <span className="rounded-full bg-[#EF4444] px-2 py-0.5 text-[11px] font-bold text-white">
              {roles.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-2 border-b-2 pb-3 text-base font-semibold transition-colors ${activeTab === 'users'
              ? 'border-[#4F46E5] text-slate-900'
              : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
          >
            <span>User Management</span>
            <span className="rounded-full bg-[#EF4444] px-2 py-0.5 text-[11px] font-bold text-white">
              {members.length}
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
                  placeholder="Search by role name..."
                  className="bg-white pl-9"
                  value={roleSearch}
                  onChange={(e) => setRoleSearch(e.target.value)}
                />
              </div>
            </div>
            <Button
              className="bg-[#5B4DF5] text-white hover:bg-[#4F46E5]"
              onClick={() => setCreateRoleOpen(true)}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Add Role
            </Button>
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
                      Description
                    </TableHead>
                    <TableHead className="font-semibold text-slate-700">
                      Permissions
                    </TableHead>
                    <TableHead className="font-semibold text-slate-700">
                      Number of User
                    </TableHead>
                    <TableHead className="text-right font-semibold text-slate-700">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={5}>
                          <Skeleton className="h-9 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : filteredRoles.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-12 text-center text-sm text-slate-500"
                      >
                        No roles found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredRoles.map((role) => (
                      <TableRow key={role.id} className="hover:bg-slate-50/60">
                        <TableCell className="font-semibold text-slate-900">
                          {role.name}
                        </TableCell>
                        <TableCell className="text-sm text-slate-600">
                          {role.is_system_role
                            ? `${role.name} — System role`
                            : 'Role responsibilities defined'}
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
                                  <Badge
                                    variant="outline"
                                    className="text-[10px]"
                                  >
                                    +{role.permissions.length - 3} more
                                  </Badge>
                                )}
                              </>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-sm text-slate-800">
                          {roleUserCountMap.get(role.id) ?? 0}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 rounded-lg border-slate-200"
                              title="View Permissions"
                              onClick={() => openPermissionsModal(role, true)}
                            >
                              <Eye className="h-4 w-4 text-slate-600" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 rounded-lg border-slate-200"
                              title="Assign Role to User"
                              onClick={() => {
                                setAssignRoleId(role.id);
                                setAssignMembershipId(
                                  members[0]?.membership_id ?? '',
                                );
                                setAssignPropertyId('ALL');
                                setAssignOpen(true);
                              }}
                            >
                              <UserPlus className="h-4 w-4 text-slate-600" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 rounded-lg border-slate-200"
                              title="Edit Role & Permissions"
                              onClick={() => openPermissionsModal(role, false)}
                            >
                              <Pencil className="h-4 w-4 text-slate-600" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 rounded-lg border-slate-200"
                              title="Delete Role"
                              disabled={role.is_system_role}
                              onClick={() => setDeleteTarget(role)}
                            >
                              <Trash2 className="h-4 w-4 text-rose-600" />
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
                    placeholder="Search user by name..."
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
                    <SelectItem value="REVOKED">Revoked</SelectItem>
                    <SelectItem value="INVITED">Invited</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600">
                  Role
                </Label>
                <Select
                  value={userRoleFilter}
                  onValueChange={(v) => {
                    if (v) setUserRoleFilter(v);
                  }}
                >
                  <SelectTrigger className="w-44 bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Roles</SelectItem>
                    {roles.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="border-[#5B4DF5] text-[#5B4DF5] hover:bg-indigo-50"
                onClick={() => {
                  setAssignRoleId(roles[0]?.id ?? '');
                  setAssignMembershipId(members[0]?.membership_id ?? '');
                  setAssignPropertyId('ALL');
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
                Create User
              </Button>
            </div>
          </div>

          <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/70">
                    <TableHead className="font-semibold text-slate-700">
                      User Name
                    </TableHead>
                    <TableHead className="font-semibold text-slate-700">
                      Role
                    </TableHead>
                    <TableHead className="font-semibold text-slate-700">
                      Status
                    </TableHead>
                    <TableHead className="font-semibold text-slate-700">
                      Created Date
                    </TableHead>
                    <TableHead className="text-right font-semibold text-slate-700">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={5}>
                          <Skeleton className="h-9 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : filteredMembers.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-12 text-center text-sm text-slate-500"
                      >
                        No users found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredMembers.map((m) => {
                      const mAssigns =
                        memberAssignmentsMap.get(m.membership_id) ?? [];

                      return (
                        <TableRow
                          key={m.membership_id}
                          className="hover:bg-slate-50/60"
                        >
                          <TableCell>
                            <div className="font-medium text-slate-900">
                              {m.full_name || 'Unnamed User'}
                            </div>
                            <div className="text-xs text-slate-500">
                              {m.email || m.phone}
                            </div>
                          </TableCell>
                          <TableCell className="font-semibold text-slate-900">
                            {m.is_owner
                              ? 'Organization Owner'
                              : mAssigns.length > 0
                                ? mAssigns
                                  .map(
                                    (a) =>
                                      `${a.role_name ?? 'Role'}${a.property_name ? ` (${a.property_name})` : ''}`,
                                  )
                                  .join(', ')
                                : 'Unassigned'}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={m.status} />
                          </TableCell>
                          <TableCell className="text-sm text-slate-600">
                            {formatDateTime(m.created_at)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1.5">
                              {!m.is_owner &&
                                (m.status === 'ACTIVE' ||
                                  m.status === 'REVOKED') && (
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-8 w-8 rounded-lg border-slate-200"
                                    title={
                                      m.status === 'ACTIVE'
                                        ? 'Deactivate Member'
                                        : 'Activate Member'
                                    }
                                    disabled={
                                      togglingMemberId === m.membership_id
                                    }
                                    onClick={() =>
                                      void handleToggleMemberStatus(m)
                                    }
                                  >
                                    {togglingMemberId === m.membership_id ? (
                                      <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
                                    ) : m.status === 'ACTIVE' ? (
                                      <UserX className="h-4 w-4 text-rose-600" />
                                    ) : (
                                      <UserCheck className="h-4 w-4 text-emerald-600" />
                                    )}
                                  </Button>
                                )}
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-8 w-8 rounded-lg border-slate-200"
                                title="Assign Role"
                                onClick={() => {
                                  setAssignMembershipId(m.membership_id);
                                  setAssignRoleId(roles[0]?.id ?? '');
                                  setAssignPropertyId('ALL');
                                  setAssignOpen(true);
                                }}
                              >
                                <UserPlus className="h-4 w-4 text-slate-600" />
                              </Button>
                              {(!m.is_owner || isRootViewingOrg) && (
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-8 w-8 rounded-lg border-slate-200"
                                  title="Reset Password"
                                  onClick={() => setResetMemberTarget(m)}
                                >
                                  <Lock className="h-4 w-4 text-slate-600" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* View / Edit Role & Permissions Modal */}
      <Dialog
        open={Boolean(permModalRole)}
        onOpenChange={(o) => {
          if (!o) setPermModalRole(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900">
              {permReadOnly ? 'View Permissions' : 'Edit Role & Permissions'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700">
                  Role Name
                </Label>
                <Input
                  value={modalRoleName}
                  onChange={(e) => setModalRoleName(e.target.value)}
                  disabled={permReadOnly || Boolean(permModalRole?.is_system_role)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700">
                  Property Scope
                </Label>
                <Select
                  value={modalScope}
                  disabled={permReadOnly}
                  onValueChange={(v) => {
                    if (v) setModalScope(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">
                      All Properties (Organization-Wide)
                    </SelectItem>
                    {properties.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid items-end gap-4 sm:grid-cols-12">
              <div className="space-y-1.5 sm:col-span-9">
                <Label className="text-xs font-medium text-slate-700">
                  Description
                </Label>
                <Input
                  value={modalDesc}
                  disabled={permReadOnly}
                  onChange={(e) => setModalDesc(e.target.value)}
                />
              </div>
              <div className="flex items-center justify-between gap-2 pb-1 sm:col-span-3">
                <Label className="text-xs font-medium text-slate-700">
                  Status
                </Label>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={modalActive}
                    disabled={permReadOnly}
                    onCheckedChange={setModalActive}
                  />
                  <span className="text-xs font-medium text-slate-700">
                    Active
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-bold text-slate-900">
                  Module Permissions ({selectedKeys.length} enabled)
                </Label>
                {!permReadOnly && permissions.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      const all = permissions.map((p) => p.permission_key);
                      const everyEnabled = all.every((k) =>
                        selectedKeys.includes(k),
                      );
                      setSelectedKeys(everyEnabled ? [] : all);
                    }}
                  >
                    {permissions.every((p) =>
                      selectedKeys.includes(p.permission_key),
                    )
                      ? 'Disable All'
                      : 'Enable All'}
                  </Button>
                )}
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/80">
                      <TableHead className="font-semibold text-slate-700">
                        Module
                      </TableHead>
                      <TableHead className="text-center font-semibold text-slate-700">
                        All
                      </TableHead>
                      <TableHead className="text-center font-semibold text-slate-700">
                        View
                      </TableHead>
                      <TableHead className="text-center font-semibold text-slate-700">
                        Create
                      </TableHead>
                      <TableHead className="text-center font-semibold text-slate-700">
                        Edit
                      </TableHead>
                      <TableHead className="text-center font-semibold text-slate-700">
                        Delete
                      </TableHead>
                      <TableHead className="text-center font-semibold text-slate-700">
                        Approve
                      </TableHead>
                      <TableHead className="font-semibold text-slate-700">
                        Other Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {moduleRows.map((row) => {
                      const allRowOn =
                        row.allKeys.length > 0 &&
                        row.allKeys.every((k) => selectedKeys.includes(k));
                      return (
                        <TableRow key={row.module}>
                          <TableCell className="font-medium capitalize text-slate-800">
                            {row.label}
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex justify-center">
                              <Switch
                                title={`Toggle all ${row.label} permissions`}
                                checked={allRowOn}
                                disabled={permReadOnly}
                                onCheckedChange={() =>
                                  toggleModuleAll(row.allKeys)
                                }
                              />
                            </div>
                          </TableCell>
                          {[
                            row.viewPerm,
                            row.createPerm,
                            row.editPerm,
                            row.deletePerm,
                            row.approvePerm,
                          ].map((perm, idx) => (
                            <TableCell key={idx} className="text-center">
                              {perm ? (
                                <div className="flex justify-center">
                                  <Switch
                                    title={perm.permission_key}
                                    checked={selectedKeys.includes(
                                      perm.permission_key,
                                    )}
                                    disabled={permReadOnly}
                                    onCheckedChange={() =>
                                      togglePermission(perm.permission_key)
                                    }
                                  />
                                </div>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </TableCell>
                          ))}
                          <TableCell>
                            {row.extraPerms.length === 0 ? (
                              <span className="text-xs text-slate-300">—</span>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                {row.extraPerms.map((ep) => {
                                  const actionLabel =
                                    ep.permission_key.split('.').pop() ||
                                    ep.permission_key;
                                  return (
                                    <label
                                      key={ep.permission_key}
                                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700"
                                      title={ep.permission_key}
                                    >
                                      <Switch
                                        checked={selectedKeys.includes(
                                          ep.permission_key,
                                        )}
                                        disabled={permReadOnly}
                                        onCheckedChange={() =>
                                          togglePermission(ep.permission_key)
                                        }
                                      />
                                      <span className="capitalize">
                                        {actionLabel.replace(/_/g, ' ')}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPermModalRole(null)}
            >
              {permReadOnly ? 'Close' : 'Cancel'}
            </Button>
            {!permReadOnly && (
              <Button
                type="button"
                className="bg-[#5B4DF5] text-white hover:bg-[#4F46E5]"
                onClick={() => void handleSavePermissions()}
                disabled={savingPerms}
              >
                {savingPerms && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Changes
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Role Dialog */}
      <Dialog open={createRoleOpen} onOpenChange={setCreateRoleOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Role</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateRole} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="roleName">Role Name</Label>
              <Input
                id="roleName"
                placeholder="Property Manager"
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateRoleOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-[#5B4DF5] text-white hover:bg-[#4F46E5]"
                disabled={creatingRole}
              >
                {creatingRole && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Add Role
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create User Dialog */}
      <Dialog open={createUserOpen} onOpenChange={setCreateUserOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create User</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="uName">Full Name</Label>
                <Input
                  id="uName"
                  placeholder="Rahul Manager"
                  value={uName}
                  onChange={(e) => setUName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="uEmail">Email</Label>
                <Input
                  id="uEmail"
                  type="email"
                  placeholder="manager@urbanstay.in"
                  value={uEmail}
                  onChange={(e) => setUEmail(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="uPhone">Phone (optional)</Label>
                <Input
                  id="uPhone"
                  placeholder="+919811119999"
                  value={uPhone}
                  onChange={(e) => setUPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="uPass">Password</Label>
                <Input
                  id="uPass"
                  type="password"
                  minLength={8}
                  placeholder="Min 8 chars"
                  value={uPass}
                  onChange={(e) => setUPass(e.target.value)}
                  required
                />
              </div>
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

      {/* Assign Role Dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Role to User</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAssignRole} className="space-y-4">
            <div className="space-y-1.5">
              <Label>User</Label>
              <Select
                value={assignMembershipId}
                onValueChange={(v) => {
                  if (v) setAssignMembershipId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select user" />
                </SelectTrigger>
                <SelectContent>
                  {members.map((m) => (
                    <SelectItem key={m.membership_id} value={m.membership_id}>
                      {m.full_name || m.email || 'Member'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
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
            <div className="space-y-1.5">
              <Label>Property Scope</Label>
              <Select
                value={assignPropertyId}
                onValueChange={(v) => {
                  if (v) setAssignPropertyId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">
                    Organization-Wide (All Properties)
                  </SelectItem>
                  {properties.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({p.code})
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

      {/* Delete Role Confirm Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Role?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-slate-900">
              {deleteTarget?.name}
            </span>
            ?
          </p>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingRole}
              onClick={() => void handleDeleteRole()}
            >
              {deletingRole && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ResetPasswordModal
        open={Boolean(resetMemberTarget)}
        onOpenChange={(o) => {
          if (!o) setResetMemberTarget(null);
        }}
        targetName={
          resetMemberTarget?.full_name || resetMemberTarget?.email || 'Member'
        }
        onSubmit={async ({ newPassword, confirmNewPassword }) => {
          if (!resetMemberTarget) return;
          try {
            await apiRequest(
              `/tenant/members/${resetMemberTarget.membership_id}/reset-password`,
              {
                method: 'PATCH',
                body: { newPassword, confirmNewPassword },
              },
            );
            toast.success(
              `Password reset for ${resetMemberTarget.full_name || resetMemberTarget.email}`,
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
