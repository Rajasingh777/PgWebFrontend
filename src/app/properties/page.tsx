'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Archive,
  Eye,
  Home,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useMetadata } from '@/contexts/metadata-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  CreatePropertyPayload,
  PropertyItem,
  PropertyType,
} from '@/types/api';
import { PageHeader, StatusBadge } from '@/components/shared-ui';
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

const PROPERTY_TYPES: PropertyType[] = [
  'BOYS_PG',
  'GIRLS_PG',
  'COLIVING',
  'HOSTEL',
  'RENTAL_FLAT',
  'STUDENT',
  'PROFESSIONAL',
];

export default function PropertiesListPage() {
  const { selectedTenantId } = useAuth();
  const { options } = useMetadata();
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Server-side filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType>('BOYS_PG');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [bedCapacityLimit, setBedCapacityLimit] = useState('');

  // Edit modal
  const [editTarget, setEditTarget] = useState<PropertyItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editState, setEditState] = useState('');
  const [editPincode, setEditPincode] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editStatus, setEditStatus] = useState('ACTIVE');
  const [savingEdit, setSavingEdit] = useState(false);

  // Archive confirm modal
  const [archiveTarget, setArchiveTarget] = useState<PropertyItem | null>(null);
  const [archiving, setArchiving] = useState(false);

  const loadProperties = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const data = await apiRequest<PropertyItem[]>(`/properties${qs}`);
      setProperties(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load properties'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, searchQuery, statusFilter]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadProperties();
    }, 0);
    return () => clearTimeout(id);
  }, [loadProperties]);

  function resetForm() {
    setCode('');
    setName('');
    setPropertyType('BOYS_PG');
    setAddress('');
    setCity('');
    setState('');
    setPincode('');
    setContactPhone('');
    setBedCapacityLimit('');
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const payload: CreatePropertyPayload = {
        code: code.trim(),
        name: name.trim(),
        propertyType,
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        pincode: pincode.trim(),
        contactPhone: contactPhone.trim() ? contactPhone.trim() : undefined,
        bedCapacityLimit: bedCapacityLimit.trim()
          ? Number(bedCapacityLimit)
          : undefined,
      };
      await apiRequest('/properties', {
        method: 'POST',
        body: payload,
      });
      toast.success(`Property "${payload.name}" created`);
      setCreateOpen(false);
      resetForm();
      await loadProperties();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create property'));
    } finally {
      setCreating(false);
    }
  }

  function openEditModal(prop: PropertyItem) {
    setEditTarget(prop);
    setEditName(prop.name);
    setEditAddress(prop.address);
    setEditCity(prop.city);
    setEditState(prop.state);
    setEditPincode(prop.pincode);
    setEditPhone(prop.contact_phone ?? '');
    setEditStatus(prop.status);
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await apiRequest(`/properties/${editTarget.id}`, {
        method: 'PATCH',
        body: {
          name: editName.trim(),
          address: editAddress.trim(),
          city: editCity.trim(),
          state: editState.trim(),
          pincode: editPincode.trim(),
          contactPhone: editPhone.trim() || undefined,
          status: editStatus,
        },
      });
      toast.success(`Property "${editName}" updated`);
      setEditTarget(null);
      await loadProperties();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update property'));
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleArchive() {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await apiRequest(`/properties/${archiveTarget.id}`, {
        method: 'DELETE',
      });
      toast.success(`Property "${archiveTarget.name}" archived`);
      setArchiveTarget(null);
      await loadProperties();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to archive property'));
    } finally {
      setArchiving(false);
    }
  }

  const propStatuses =
    options.propertyStatuses.length > 0
      ? options.propertyStatuses
      : ['ACTIVE', 'INACTIVE', 'ARCHIVED'];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Properties"
        description="Manage buildings, floors, rooms, and bed inventory across your authorized properties."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadProperties()}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Property
            </Button>
          </>
        }
      />

      {/* Server-side Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by code, name, city..."
            className="bg-white pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            if (v) setStatusFilter(v);
          }}
        >
          <SelectTrigger className="w-40 bg-white">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Status</SelectItem>
            {propStatuses.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70">
                <TableHead>Code</TableHead>
                <TableHead>Property Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>City &amp; Pincode</TableHead>
                <TableHead className="text-right">Bed Cap</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : properties.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-12 text-center text-sm text-slate-500"
                  >
                    <Home className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    No properties found.
                  </TableCell>
                </TableRow>
              ) : (
                properties.map((prop) => (
                  <TableRow key={prop.id}>
                    <TableCell className="font-mono text-xs font-semibold text-slate-700">
                      {prop.code}
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-slate-900">
                        {prop.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {prop.address}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {prop.property_type.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-slate-700">
                      {prop.city}, {prop.state} • {prop.pincode}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {prop.bed_capacity_limit ?? '—'}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={prop.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Link
                          href={`/properties/${prop.id}`}
                          className={buttonVariants({
                            variant: 'outline',
                            size: 'icon',
                            className: 'h-8 w-8',
                          })}
                          title="View / Setup Buildings, Rooms & Beds"
                        >
                          <Eye className="h-4 w-4 text-slate-600" />
                        </Link>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          title="Edit Property"
                          onClick={() => openEditModal(prop)}
                        >
                          <Pencil className="h-4 w-4 text-slate-600" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          title="Archive Property"
                          onClick={() => setArchiveTarget(prop)}
                        >
                          <Archive className="h-4 w-4 text-rose-600" />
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

      {/* Create Property Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Property</DialogTitle>
            <DialogDescription>
              Add a new property under the active organization.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="propCode">Property Code</Label>
                <Input
                  id="propCode"
                  placeholder="PROP-NOIDA-01"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Property Type</Label>
                <Select
                  value={propertyType}
                  onValueChange={(v) => setPropertyType(v as PropertyType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(options.propertyTypes.length > 0
                      ? options.propertyTypes
                      : PROPERTY_TYPES.map((t) => ({
                          value: t,
                          label: t.replace('_', ' '),
                        }))
                    ).map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="propName">Property Name</Label>
              <Input
                id="propName"
                placeholder="Royal PG Sector 62"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="propAddress">Address</Label>
              <Input
                id="propAddress"
                placeholder="B-42, Sector 62"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="propCity">City</Label>
                <Input
                  id="propCity"
                  placeholder="Noida"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="propState">State</Label>
                <Input
                  id="propState"
                  placeholder="Uttar Pradesh"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="propPincode">Pincode</Label>
                <Input
                  id="propPincode"
                  placeholder="201301"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="propPhone">Contact Phone (optional)</Label>
                <Input
                  id="propPhone"
                  placeholder="+919811112222"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="propCap">Bed Capacity Limit (optional)</Label>
                <Input
                  id="propCap"
                  type="number"
                  min={1}
                  placeholder="100"
                  value={bedCapacityLimit}
                  onChange={(e) => setBedCapacityLimit(e.target.value)}
                />
              </div>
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
                Create Property
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Property Dialog */}
      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(o) => {
          if (!o) setEditTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Property</DialogTitle>
            <DialogDescription>{editTarget?.code}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="eName">Name</Label>
                <Input
                  id="eName"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={editStatus}
                  onValueChange={(v) => {
                    if (v) setEditStatus(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {propStatuses.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="eAddr">Address</Label>
              <Input
                id="eAddr"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                placeholder="City"
                value={editCity}
                onChange={(e) => setEditCity(e.target.value)}
                required
              />
              <Input
                placeholder="State"
                value={editState}
                onChange={(e) => setEditState(e.target.value)}
                required
              />
              <Input
                placeholder="Pincode"
                value={editPincode}
                onChange={(e) => setEditPincode(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ePhone">Contact Phone</Label>
              <Input
                id="ePhone"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Archive Confirm Dialog */}
      <Dialog
        open={Boolean(archiveTarget)}
        onOpenChange={(o) => {
          if (!o) setArchiveTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Archive Property?</DialogTitle>
            <DialogDescription>
              Are you sure you want to archive{' '}
              <span className="font-semibold text-slate-900">
                {archiveTarget?.name}
              </span>
              ?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setArchiveTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={archiving}
              onClick={() => void handleArchive()}
            >
              {archiving && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Archive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
