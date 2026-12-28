'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Plus, RefreshCw, Save, Shield, UserPlus } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  PermissionItem,
  PropertyItem,
  RoleAssignmentItem,
  RoleItem,
  TenantMember,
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

export default function OrgRolesPage() {
  const { selectedTenantId } = useAuth();
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [members, setMembers] = useState<TenantMember[]>([]);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [assignments, setAssignments] = useState<RoleAssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [savingPerms, setSavingPerms] = useState(false);

  // Create Role dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [creatingRole, setCreatingRole] = useState(false);

  // Assign Role dialog
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignMembershipId, setAssignMembershipId] = useState('');
  const [assignRoleId, setAssignRoleId] = useState('');
  const [assignPropertyId, setAssignPropertyId] = useState<string>('ALL');
  const [assigning, setAssigning] = useState(false);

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

      if (r.length > 0) {
        const target =
          r.find((item) => item.id === selectedRoleId) ?? r[0];
        setSelectedRoleId(target.id);
        setSelectedKeys(target.permissions ?? []);
      } else {
        setSelectedRoleId(null);
        setSelectedKeys([]);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load roles & permissions'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, selectedRoleId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(id);
  }, [loadAll]);

  const groupedPermissions = useMemo(() => {
    const groups: Record<string, PermissionItem[]> = {};
    for (const perm of permissions) {
      const mod = perm.module || 'general';
      if (!groups[mod]) groups[mod] = [];
      groups[mod].push(perm);
    }
    return groups;
  }, [permissions]);

  const activeRole = roles.find((r) => r.id === selectedRoleId) ?? null;

  function handleSelectRole(role: RoleItem) {
    setSelectedRoleId(role.id);
    setSelectedKeys(role.permissions ?? []);
  }

  function togglePermission(key: string) {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  async function handleSavePermissions() {
    if (!activeRole) return;
    setSavingPerms(true);
    try {
      await apiRequest(`/roles/${activeRole.id}/permissions`, {
        method: 'PUT',
        body: { permissionKeys: selectedKeys },
      });
      toast.success(`Permissions updated for "${activeRole.name}"`);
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
      setCreateOpen(false);
      setSelectedRoleId(created.id);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create role'));
    } finally {
      setCreatingRole(false);
    }
  }

  async function handleAssignRole(e: React.FormEvent) {
    e.preventDefault();
    if (!assignMembershipId || !assignRoleId) {
      toast.error('Please select both a member and a role.');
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
      toast.success('Role assigned to member');
      setAssignOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to assign role'));
    } finally {
      setAssigning(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        description="Create custom roles, configure granular permission matrices, and assign roles to members."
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
              onClick={() => {
                setAssignRoleId(activeRole?.id ?? roles[0]?.id ?? '');
                setAssignMembershipId(members[0]?.membership_id ?? '');
                setAssignPropertyId('ALL');
                setAssignOpen(true);
              }}
            >
              <UserPlus className="mr-2 h-4 w-4" />
              Assign Role
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New Role
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Roles List */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-base">Custom Roles</CardTitle>
            <CardDescription>
              Select a role to edit its permission matrix.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : roles.length === 0 ? (
              <p className="text-sm text-slate-500">
                No roles yet. Create your first custom role.
              </p>
            ) : (
              roles.map((role) => {
                const isSelected = role.id === selectedRoleId;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => handleSelectRole(role)}
                    className={`flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 shrink-0" />
                      <span className="text-sm font-medium">{role.name}</span>
                    </div>
                    <Badge
                      variant={isSelected ? 'secondary' : 'outline'}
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

        {/* Permission Matrix */}
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">
                {activeRole
                  ? `Permissions for ${activeRole.name}`
                  : 'Permission Matrix'}
              </CardTitle>
              <CardDescription>
                Non-owners can only delegate permissions they already possess.
              </CardDescription>
            </div>
            {activeRole && (
              <Button
                size="sm"
                onClick={() => void handleSavePermissions()}
                disabled={savingPerms}
              >
                {savingPerms ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                Save Matrix
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-64 w-full" />
            ) : !activeRole ? (
              <p className="text-sm text-slate-500">
                Select or create a role to configure permissions.
              </p>
            ) : (
              <div className="space-y-6">
                {Object.entries(groupedPermissions).map(([mod, items]) => (
                  <div key={mod} className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {mod}
                    </h3>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {items.map((perm) => {
                        const checked = selectedKeys.includes(
                          perm.permission_key,
                        );
                        return (
                          <label
                            key={perm.id}
                            className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-2.5 hover:bg-slate-50"
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() =>
                                togglePermission(perm.permission_key)
                              }
                            />
                            <div className="space-y-0.5">
                              <div className="font-mono text-xs font-medium text-slate-900">
                                {perm.permission_key}
                              </div>
                              {perm.description && (
                                <div className="text-xs text-slate-500">
                                  {perm.description}
                                </div>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {assignments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Active Role Assignments ({assignments.length})
            </CardTitle>
            <CardDescription>
              Organization-wide and property-scoped role bindings.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {assignments.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-900">
                    {a.member_name || a.member_email || a.membership_id.slice(0, 8)}
                  </span>
                  <Badge variant="secondary">{a.role_name ?? a.role_id.slice(0, 8)}</Badge>
                </div>
                <Badge variant="outline">
                  {a.property_name || (a.property_id ? a.property_id.slice(0, 8) : 'Organization-Wide')}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Create Role Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Custom Role</DialogTitle>
            <DialogDescription>
              Define a new role for this organization.
            </DialogDescription>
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
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creatingRole}>
                {creatingRole && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create Role
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Assign Role Dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Role to Member</DialogTitle>
            <DialogDescription>
              Grant a role organization-wide or scoped to a specific property.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAssignRole} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Member</Label>
              <Select
                value={assignMembershipId}
                onValueChange={(v) => {
                  if (v) setAssignMembershipId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select member" />
                </SelectTrigger>
                <SelectContent>
                  {members.map((m) => (
                    <SelectItem key={m.membership_id} value={m.membership_id}>
                      {m.full_name || m.email || m.membership_id.slice(0, 8)}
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
