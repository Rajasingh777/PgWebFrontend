'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft,
  BedDouble,
  Building,
  DoorOpen,
  Layers,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  BedItem,
  BuildingItem,
  FloorItem,
  PropertyItem,
  RoomItem,
} from '@/types/api';
import { PageHeader, StatusBadge } from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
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
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function PropertyDetailPage() {
  const { propertyId } = useParams<{ propertyId: string }>();
  const { selectedTenantId } = useAuth();

  const [property, setProperty] = useState<PropertyItem | null>(null);
  const [buildings, setBuildings] = useState<BuildingItem[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('');
  const [floors, setFloors] = useState<FloorItem[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [beds, setBeds] = useState<BedItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Building dialog
  const [bldgOpen, setBldgOpen] = useState(false);
  const [bldgName, setBldgName] = useState('');
  const [savingBldg, setSavingBldg] = useState(false);

  // Floor dialog
  const [floorOpen, setFloorOpen] = useState(false);
  const [floorNumber, setFloorNumber] = useState('1');
  const [savingFloor, setSavingFloor] = useState(false);

  // Room dialog
  const [roomOpen, setRoomOpen] = useState(false);
  const [roomBuildingId, setRoomBuildingId] = useState('');
  const [roomFloors, setRoomFloors] = useState<FloorItem[]>([]);
  const [roomFloorId, setRoomFloorId] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [roomCategory, setRoomCategory] = useState('');
  const [sharingCapacity, setSharingCapacity] = useState('2');
  const [baseRent, setBaseRent] = useState('9500');
  const [isAc, setIsAc] = useState(false);
  const [hasAttachedBath, setHasAttachedBath] = useState(false);
  const [savingRoom, setSavingRoom] = useState(false);

  // Bed dialog
  const [bedOpen, setBedOpen] = useState(false);
  const [bedRoomId, setBedRoomId] = useState('');
  const [bedNumber, setBedNumber] = useState('');
  const [savingBed, setSavingBed] = useState(false);

  const loadFloorsForBuilding = useCallback(
    async (bldgId: string) => {
      if (!propertyId || !bldgId) {
        setFloors([]);
        return;
      }
      try {
        const data = await apiRequest<FloorItem[]>(
          `/properties/${propertyId}/buildings/${bldgId}/floors`,
        );
        setFloors(data);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Failed to load floors'));
      }
    },
    [propertyId],
  );

  const loadAll = useCallback(async () => {
    if (!selectedTenantId || !propertyId) return;
    setLoading(true);
    try {
      const [prop, bldgs, rms, bds] = await Promise.all([
        apiRequest<PropertyItem>(`/properties/${propertyId}`),
        apiRequest<BuildingItem[]>(`/properties/${propertyId}/buildings`),
        apiRequest<RoomItem[]>(`/properties/${propertyId}/rooms`),
        apiRequest<BedItem[]>(`/properties/${propertyId}/beds`),
      ]);
      setProperty(prop);
      setBuildings(bldgs);
      setRooms(rms);
      setBeds(bds);

      const nextBldgId =
        bldgs.find((b) => b.id === selectedBuildingId)?.id ??
        bldgs[0]?.id ??
        '';
      setSelectedBuildingId(nextBldgId);
      if (nextBldgId) {
        await loadFloorsForBuilding(nextBldgId);
      } else {
        setFloors([]);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load property details'));
    } finally {
      setLoading(false);
    }
  }, [
    selectedTenantId,
    propertyId,
    selectedBuildingId,
    loadFloorsForBuilding,
  ]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(id);
  }, [loadAll]);

  async function handleSelectBuilding(bldgId: string) {
    setSelectedBuildingId(bldgId);
    await loadFloorsForBuilding(bldgId);
  }

  async function handleCreateBuilding(e: React.FormEvent) {
    e.preventDefault();
    if (!bldgName.trim()) return;
    setSavingBldg(true);
    try {
      const created = await apiRequest<BuildingItem>(
        `/properties/${propertyId}/buildings`,
        {
          method: 'POST',
          body: { name: bldgName.trim() },
        },
      );
      toast.success(`Building "${created.name}" created`);
      setBldgName('');
      setBldgOpen(false);
      setSelectedBuildingId(created.id);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create building'));
    } finally {
      setSavingBldg(false);
    }
  }

  async function handleCreateFloor(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBuildingId) {
      toast.error('Please select a building first.');
      return;
    }
    setSavingFloor(true);
    try {
      await apiRequest(
        `/properties/${propertyId}/buildings/${selectedBuildingId}/floors`,
        {
          method: 'POST',
          body: { floorNumber: Number(floorNumber) },
        },
      );
      toast.success(`Floor ${floorNumber} added`);
      setFloorOpen(false);
      await loadFloorsForBuilding(selectedBuildingId);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create floor'));
    } finally {
      setSavingFloor(false);
    }
  }

  async function openRoomDialog() {
    const defaultBldg = selectedBuildingId || buildings[0]?.id || '';
    setRoomBuildingId(defaultBldg);
    setRoomNumber('');
    setRoomCategory('');
    setSharingCapacity('2');
    setBaseRent('9500');
    setIsAc(false);
    setHasAttachedBath(false);
    if (defaultBldg) {
      try {
        const fls = await apiRequest<FloorItem[]>(
          `/properties/${propertyId}/buildings/${defaultBldg}/floors`,
        );
        setRoomFloors(fls);
        setRoomFloorId(fls[0]?.id ?? '');
      } catch {
        setRoomFloors([]);
        setRoomFloorId('');
      }
    } else {
      setRoomFloors([]);
      setRoomFloorId('');
    }
    setRoomOpen(true);
  }

  async function handleRoomBuildingChange(bldgId: string) {
    setRoomBuildingId(bldgId);
    try {
      const fls = await apiRequest<FloorItem[]>(
        `/properties/${propertyId}/buildings/${bldgId}/floors`,
      );
      setRoomFloors(fls);
      setRoomFloorId(fls[0]?.id ?? '');
    } catch {
      setRoomFloors([]);
      setRoomFloorId('');
    }
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!roomBuildingId || !roomFloorId) {
      toast.error('Please select both a building and a floor.');
      return;
    }
    setSavingRoom(true);
    try {
      await apiRequest(`/properties/${propertyId}/rooms`, {
        method: 'POST',
        body: {
          buildingId: roomBuildingId,
          floorId: roomFloorId,
          roomNumber: roomNumber.trim(),
          category: roomCategory.trim() ? roomCategory.trim() : undefined,
          sharingCapacity: Number(sharingCapacity),
          baseRent: Number(baseRent),
          isAc,
          hasAttachedBath,
        },
      });
      toast.success(`Room ${roomNumber} created`);
      setRoomOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create room'));
    } finally {
      setSavingRoom(false);
    }
  }

  async function handleCreateBed(e: React.FormEvent) {
    e.preventDefault();
    if (!bedRoomId || !bedNumber.trim()) {
      toast.error('Please select a room and enter a bed number.');
      return;
    }
    setSavingBed(true);
    try {
      await apiRequest(
        `/properties/${propertyId}/rooms/${bedRoomId}/beds`,
        {
          method: 'POST',
          body: { bedNumber: bedNumber.trim() },
        },
      );
      toast.success(`Bed "${bedNumber}" created`);
      setBedNumber('');
      setBedOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create bed'));
    } finally {
      setSavingBed(false);
    }
  }

  const occupiedCount = beds.filter((b) => b.is_occupied).length;
  const vacantCount = beds.length - occupiedCount;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Link
          href="/properties"
          className="inline-flex items-center gap-1 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Properties
        </Link>
      </div>

      <PageHeader
        title={property?.name ?? 'Property Details'}
        description={
          property
            ? `${property.code} • ${property.address}, ${property.city}, ${property.state} - ${property.pincode}`
            : 'Loading property details...'
        }
        actions={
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
        }
      />

      {property && (
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={property.status} />
          <Badge variant="secondary">
            {property.property_type.replace('_', ' ')}
          </Badge>
          <Badge variant="outline">
            <MapPin className="mr-1 h-3 w-3" />
            {property.city}
          </Badge>
          <Badge variant="outline">Buildings: {buildings.length}</Badge>
          <Badge variant="outline">Rooms: {rooms.length}</Badge>
          <Badge variant="outline">
            Beds: {beds.length} ({occupiedCount} occupied / {vacantCount} vacant)
          </Badge>
        </div>
      )}

      <Tabs defaultValue="beds" className="space-y-4">
        <TabsList>
          <TabsTrigger value="beds">
            <BedDouble className="mr-1.5 h-4 w-4" />
            Beds &amp; Occupancy ({beds.length})
          </TabsTrigger>
          <TabsTrigger value="rooms">
            <DoorOpen className="mr-1.5 h-4 w-4" />
            Rooms ({rooms.length})
          </TabsTrigger>
          <TabsTrigger value="structure">
            <Building className="mr-1.5 h-4 w-4" />
            Buildings &amp; Floors ({buildings.length})
          </TabsTrigger>
        </TabsList>

        {/* BEDS TAB */}
        <TabsContent value="beds" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              Live bed inventory and `is_occupied` status across all rooms.
            </p>
            <Button
              size="sm"
              disabled={rooms.length === 0}
              onClick={() => {
                setBedRoomId(rooms[0]?.id ?? '');
                setBedNumber('');
                setBedOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Bed
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bed Number</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Occupancy</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={4}>
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    </TableRow>
                  ) : beds.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="py-10 text-center text-sm text-slate-500"
                      >
                        No beds configured yet. Add a building, floor, and room
                        first, then create beds.
                      </TableCell>
                    </TableRow>
                  ) : (
                    beds.map((bed) => (
                      <TableRow key={bed.id}>
                        <TableCell className="font-medium text-slate-900">
                          {bed.bed_number}
                        </TableCell>
                        <TableCell>Room {bed.room_number ?? '—'}</TableCell>
                        <TableCell>
                          <StatusBadge
                            status={bed.is_occupied ? 'OCCUPIED' : 'VACANT'}
                          />
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={bed.status} />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ROOMS TAB */}
        <TabsContent value="rooms" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              Rooms linked to buildings and floors with sharing capacity and
              base rent.
            </p>
            <Button
              size="sm"
              disabled={buildings.length === 0}
              onClick={() => void openRoomDialog()}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Room
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Room</TableHead>
                    <TableHead>Building / Floor</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Sharing</TableHead>
                    <TableHead className="text-right">Base Rent</TableHead>
                    <TableHead>Amenities</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={7}>
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    </TableRow>
                  ) : rooms.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-sm text-slate-500"
                      >
                        No rooms found. Create a building and floor, then add a
                        room.
                      </TableCell>
                    </TableRow>
                  ) : (
                    rooms.map((rm) => (
                      <TableRow key={rm.id}>
                        <TableCell className="font-medium text-slate-900">
                          {rm.room_number}
                        </TableCell>
                        <TableCell className="text-xs text-slate-600">
                          {rm.building_name ?? '—'} • Floor{' '}
                          {rm.floor_number ?? '—'}
                        </TableCell>
                        <TableCell className="text-xs">
                          {rm.category ?? 'Standard'}
                        </TableCell>
                        <TableCell className="text-right">
                          {rm.sharing_capacity}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {rm.base_rent}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {rm.is_ac && (
                              <Badge variant="secondary" className="text-[10px]">
                                AC
                              </Badge>
                            )}
                            {rm.has_attached_bath && (
                              <Badge variant="secondary" className="text-[10px]">
                                Bath
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={rm.status} />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* BUILDINGS & FLOORS TAB */}
        <TabsContent value="structure" className="space-y-4">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base">Buildings</CardTitle>
                  <CardDescription>
                    Select a building to inspect or add floors.
                  </CardDescription>
                </div>
                <Button size="sm" onClick={() => setBldgOpen(true)}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add Building
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {buildings.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No buildings yet. Add your first block or wing.
                  </p>
                ) : (
                  buildings.map((b) => {
                    const selected = b.id === selectedBuildingId;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => void handleSelectBuilding(b.id)}
                        className={`flex w-full items-center justify-between rounded-lg border p-3 text-left text-sm font-medium transition-colors ${
                          selected
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Building className="h-4 w-4" />
                          {b.name}
                        </span>
                      </button>
                    );
                  })
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base">Floors</CardTitle>
                  <CardDescription>
                    {selectedBuildingId
                      ? `Floors in ${
                          buildings.find((b) => b.id === selectedBuildingId)
                            ?.name ?? 'selected building'
                        }`
                      : 'Select a building first'}
                  </CardDescription>
                </div>
                <Button
                  size="sm"
                  disabled={!selectedBuildingId}
                  onClick={() => setFloorOpen(true)}
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add Floor
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {!selectedBuildingId ? (
                  <p className="text-sm text-slate-500">
                    Choose a building on the left to view its floors.
                  </p>
                ) : floors.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No floors in this building yet.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {floors.map((fl) => (
                      <div
                        key={fl.id}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm font-medium"
                      >
                        <Layers className="h-4 w-4 text-slate-500" />
                        <span>Floor {fl.floor_number}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Create Building Dialog */}
      <Dialog open={bldgOpen} onOpenChange={setBldgOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Building</DialogTitle>
            <DialogDescription>
              Create a new building or block inside {property?.name}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateBuilding} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="bldgName">Building Name</Label>
              <Input
                id="bldgName"
                placeholder="Block A"
                value={bldgName}
                onChange={(e) => setBldgName(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBldgOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingBldg}>
                {savingBldg && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Add Building
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Floor Dialog */}
      <Dialog open={floorOpen} onOpenChange={setFloorOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Floor</DialogTitle>
            <DialogDescription>
              Add a floor number to the selected building.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateFloor} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="floorNum">Floor Number</Label>
              <Input
                id="floorNum"
                type="number"
                value={floorNumber}
                onChange={(e) => setFloorNumber(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFloorOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingFloor}>
                {savingFloor && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Add Floor
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Room Dialog */}
      <Dialog open={roomOpen} onOpenChange={setRoomOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Room</DialogTitle>
            <DialogDescription>
              Create a room assigned to a building and floor.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateRoom} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Building</Label>
                <Select
                  value={roomBuildingId}
                  onValueChange={(v) => {
                    if (v) void handleRoomBuildingChange(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select building" />
                  </SelectTrigger>
                  <SelectContent>
                    {buildings.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Floor</Label>
                <Select
                  value={roomFloorId}
                  onValueChange={(v) => {
                    if (v) setRoomFloorId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select floor" />
                  </SelectTrigger>
                  <SelectContent>
                    {roomFloors.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        Floor {f.floor_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="roomNumber">Room Number</Label>
                <Input
                  id="roomNumber"
                  placeholder="101"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="roomCategory">Category (optional)</Label>
                <Input
                  id="roomCategory"
                  placeholder="Twin Sharing AC"
                  value={roomCategory}
                  onChange={(e) => setRoomCategory(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sharingCap">Sharing Capacity</Label>
                <Input
                  id="sharingCap"
                  type="number"
                  min={1}
                  max={50}
                  value={sharingCapacity}
                  onChange={(e) => setSharingCapacity(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="baseRent">Base Rent</Label>
                <Input
                  id="baseRent"
                  type="number"
                  min={0}
                  value={baseRent}
                  onChange={(e) => setBaseRent(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
              <Label htmlFor="isAc">Air Conditioned (AC)</Label>
              <Switch id="isAc" checked={isAc} onCheckedChange={setIsAc} />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
              <Label htmlFor="hasBath">Attached Bathroom</Label>
              <Switch
                id="hasBath"
                checked={hasAttachedBath}
                onCheckedChange={setHasAttachedBath}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRoomOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingRoom}>
                {savingRoom && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Add Room
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Bed Dialog */}
      <Dialog open={bedOpen} onOpenChange={setBedOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Bed</DialogTitle>
            <DialogDescription>
              Add a bed to a room. Subject to subscription bed limits.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateBed} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Room</Label>
              <Select
                value={bedRoomId}
                onValueChange={(v) => {
                  if (v) setBedRoomId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select room" />
                </SelectTrigger>
                <SelectContent>
                  {rooms.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      Room {r.room_number}{' '}
                      {r.building_name ? `(${r.building_name})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bedNum">Bed Number</Label>
              <Input
                id="bedNum"
                placeholder="101-A"
                value={bedNumber}
                onChange={(e) => setBedNumber(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBedOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingBed}>
                {savingBed && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Add Bed
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
