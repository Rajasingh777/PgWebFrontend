'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  ArrowRight,
  Home,
  Loader2,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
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
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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

  const loadProperties = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const data = await apiRequest<PropertyItem[]>('/properties');
      setProperties(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load properties'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId]);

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

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-48 w-full rounded-xl" />
          ))}
        </div>
      ) : properties.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Home className="h-10 w-10 text-slate-300" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              No properties yet
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Create your first PG, hostel, or coliving property to start adding
              rooms and beds.
            </p>
            <Button className="mt-4" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Property
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {properties.map((prop) => (
            <Card key={prop.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{prop.name}</CardTitle>
                    <CardDescription className="font-mono text-xs">
                      {prop.code}
                    </CardDescription>
                  </div>
                  <StatusBadge status={prop.status} />
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-2.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">
                    {prop.property_type.replace('_', ' ')}
                  </Badge>
                  {prop.bed_capacity_limit && (
                    <Badge variant="outline">
                      Cap: {prop.bed_capacity_limit} beds
                    </Badge>
                  )}
                </div>
                <div className="flex items-start gap-1.5">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>
                    {prop.address}, {prop.city}, {prop.state} - {prop.pincode}
                  </span>
                </div>
                {prop.contact_phone && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>{prop.contact_phone}</span>
                  </div>
                )}
              </CardContent>
              <CardFooter className="border-t border-slate-100 pt-3">
                <Link
                  href={`/properties/${prop.id}`}
                  className={buttonVariants({
                    variant: 'secondary',
                    size: 'sm',
                    className: 'w-full',
                  })}
                >
                  Manage Structure &amp; Beds
                  <ArrowRight className="ml-2 h-3.5 w-3.5" />
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Create Property Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Property</DialogTitle>
            <DialogDescription>
              Add a new property under the active organization. Subject to
              subscription plan limits.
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
    </div>
  );
}
