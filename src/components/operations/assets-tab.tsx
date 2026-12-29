'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Plus, RefreshCw, Wrench } from 'lucide-react';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  AssetCategoryItem,
  AssetItem,
  AssetRepairItem,
  PropertyItem,
  RoomItem,
} from '@/types/api';
import { formatCurrency, formatDateTime, StatusBadge } from '@/components/shared-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';

interface AssetsTabProps {
  selectedPropertyId: string;
  properties: PropertyItem[];
}

export function AssetsTab({ selectedPropertyId, properties }: AssetsTabProps) {
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [repairs, setRepairs] = useState<AssetRepairItem[]>([]);
  const [categories, setCategories] = useState<AssetCategoryItem[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Asset modal
  const [assetOpen, setAssetOpen] = useState(false);
  const [propId, setPropId] = useState('');
  const [roomId, setRoomId] = useState('NONE');
  const [categoryName, setCategoryName] = useState('');
  const [assetCode, setAssetCode] = useState('');
  const [assetName, setAssetName] = useState('');
  const [purchaseCost, setPurchaseCost] = useState('');
  const [savingAsset, setSavingAsset] = useState(false);

  // Create Repair modal
  const [repairOpen, setRepairOpen] = useState(false);
  const [repairPropId, setRepairPropId] = useState('');
  const [repairAssetId, setRepairAssetId] = useState('');
  const [repairDesc, setRepairDesc] = useState('');
  const [repairEstimate, setRepairEstimate] = useState('');
  const [savingRepair, setSavingRepair] = useState(false);

  const assetMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of assets) map.set(a.id, `${a.name} (${a.asset_code})`);
    return map;
  }, [assets]);

  const roomMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rooms) map.set(r.id, r.room_number);
    return map;
  }, [rooms]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const q =
        selectedPropertyId !== 'ALL' ? `?propertyId=${selectedPropertyId}` : '';
      const [a, r, cats] = await Promise.all([
        apiRequest<AssetItem[]>(`/operations/assets${q}`),
        apiRequest<AssetRepairItem[]>(`/operations/assets/repairs${q}`),
        apiRequest<AssetCategoryItem[]>('/operations/assets/categories').catch(
          () => [],
        ),
      ]);
      setAssets(a);
      setRepairs(r);
      setCategories(cats);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load assets & repairs'));
    } finally {
      setLoading(false);
    }
  }, [selectedPropertyId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  const defaultPropId =
    selectedPropertyId !== 'ALL' ? selectedPropertyId : properties[0]?.id ?? '';
  const effectivePropId = propId || defaultPropId;
  const effectiveRepairPropId = repairPropId || defaultPropId;

  useEffect(() => {
    if (!effectivePropId) return;
    let cancelled = false;
    apiRequest<RoomItem[]>(`/properties/${effectivePropId}/rooms`)
      .then((list) => {
        if (!cancelled) setRooms(list);
      })
      .catch(() => {
        if (!cancelled) setRooms([]);
      });
    return () => {
      cancelled = true;
    };
  }, [effectivePropId]);

  const displayedRooms = effectivePropId ? rooms : [];

  async function handleCreateAsset(e: React.FormEvent) {
    e.preventDefault();
    if (
      !effectivePropId ||
      !categoryName.trim() ||
      !assetCode.trim() ||
      !assetName.trim()
    ) {
      toast.error('Property, category, asset code, and name are required.');
      return;
    }
    setSavingAsset(true);
    try {
      await apiRequest('/operations/assets', {
        method: 'POST',
        body: {
          propertyId: effectivePropId,
          roomId: roomId === 'NONE' ? undefined : roomId,
          categoryName: categoryName.trim(),
          assetCode: assetCode.trim(),
          name: assetName.trim(),
          purchaseCost: purchaseCost ? Number(purchaseCost) : undefined,
        },
      });
      toast.success('Asset registered');
      setCategoryName('');
      setAssetCode('');
      setAssetName('');
      setPurchaseCost('');
      setRoomId('NONE');
      setAssetOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create asset'));
    } finally {
      setSavingAsset(false);
    }
  }

  async function handleCreateRepair(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveRepairPropId || !repairAssetId || !repairDesc.trim()) {
      toast.error('Property, asset, and repair description are required.');
      return;
    }
    setSavingRepair(true);
    try {
      await apiRequest('/operations/assets/repairs', {
        method: 'POST',
        body: {
          propertyId: effectiveRepairPropId,
          assetId: repairAssetId,
          description: repairDesc.trim(),
          estimate: repairEstimate ? Number(repairEstimate) : undefined,
        },
      });
      toast.success('Repair ticket logged');
      setRepairDesc('');
      setRepairEstimate('');
      setRepairOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to log repair'));
    } finally {
      setSavingRepair(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadData()}
          disabled={loading}
        >
          <RefreshCw
            className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
          />
          Refresh
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (!repairAssetId && assets[0]?.id) setRepairAssetId(assets[0].id);
            setRepairOpen(true);
          }}
        >
          <Wrench className="mr-1.5 h-4 w-4" />
          Log Repair
        </Button>
        <Button size="sm" onClick={() => setAssetOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add Asset
        </Button>
      </div>

      {/* Assets Table */}
      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 py-3">
          <CardTitle className="text-base font-semibold text-slate-900">
            Assets Registry ({assets.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70">
                <TableHead>Asset Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Room</TableHead>
                <TableHead>Purchase Cost</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={6}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : assets.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No assets registered.
                  </TableCell>
                </TableRow>
              ) : (
                assets.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-mono text-xs font-medium text-slate-700">
                      {a.asset_code}
                    </TableCell>
                    <TableCell className="font-medium text-slate-900">
                      {a.name}
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {a.category_name || 'General'}
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {a.room_id ? roomMap.get(a.room_id) || 'Room' : 'Common'}
                    </TableCell>
                    <TableCell className="font-mono text-sm text-slate-800">
                      {a.purchase_cost != null
                        ? formatCurrency(a.purchase_cost)
                        : '—'}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={a.status || 'ACTIVE'} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Repairs Table */}
      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 py-3">
          <CardTitle className="text-base font-semibold text-slate-900">
            Asset Repairs ({repairs.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70">
                <TableHead>Asset</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Estimate</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={5}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : repairs.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No repair logs found.
                  </TableCell>
                </TableRow>
              ) : (
                repairs.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium text-slate-900">
                      {r.asset_name || assetMap.get(r.asset_id) || 'Asset'}
                    </TableCell>
                    <TableCell className="text-sm text-slate-700">
                      {r.description}
                    </TableCell>
                    <TableCell className="font-mono text-sm text-slate-800">
                      {r.estimate != null ? formatCurrency(r.estimate) : '—'}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDateTime(r.created_at)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add Asset Modal */}
      <Dialog open={assetOpen} onOpenChange={setAssetOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Register Asset</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateAsset} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Property</Label>
                <Select
                  value={effectivePropId}
                  onValueChange={(v) => {
                    if (v) {
                      setPropId(v);
                      setRoomId('NONE');
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select property" />
                  </SelectTrigger>
                  <SelectContent>
                    {properties.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Room (optional)</Label>
                <Select
                  value={roomId}
                  onValueChange={(v) => {
                    if (v) setRoomId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Common Area</SelectItem>
                    {displayedRooms.map((rm) => (
                      <SelectItem key={rm.id} value={rm.id}>
                        Room {rm.room_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="assetCat">Category Name</Label>
                <Input
                  id="assetCat"
                  list="asset-cat-suggestions"
                  placeholder="Appliances / Furniture"
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  required
                />
                <datalist id="asset-cat-suggestions">
                  {categories.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="assetCode">Asset Code</Label>
                <Input
                  id="assetCode"
                  placeholder="AC-101"
                  value={assetCode}
                  onChange={(e) => setAssetCode(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="assetName">Asset Name</Label>
                <Input
                  id="assetName"
                  placeholder="LG Split AC 1.5T"
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="assetCost">Purchase Cost (optional)</Label>
                <Input
                  id="assetCost"
                  type="number"
                  min={0}
                  placeholder="35000"
                  value={purchaseCost}
                  onChange={(e) => setPurchaseCost(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAssetOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingAsset}>
                {savingAsset && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Add Asset
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Log Repair Modal */}
      <Dialog open={repairOpen} onOpenChange={setRepairOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Log Asset Repair</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateRepair} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Property</Label>
                <Select
                  value={effectiveRepairPropId}
                  onValueChange={(v) => {
                    if (v) setRepairPropId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select property" />
                  </SelectTrigger>
                  <SelectContent>
                    {properties.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Asset</Label>
                <Select
                  value={repairAssetId}
                  onValueChange={(v) => {
                    if (v) setRepairAssetId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select asset" />
                  </SelectTrigger>
                  <SelectContent>
                    {assets.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name} ({a.asset_code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="repDesc">Description</Label>
              <Textarea
                id="repDesc"
                rows={3}
                placeholder="Gas refill and filter cleaning"
                value={repairDesc}
                onChange={(e) => setRepairDesc(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="repEst">Estimate Cost (optional)</Label>
              <Input
                id="repEst"
                type="number"
                min={0}
                placeholder="1500"
                value={repairEstimate}
                onChange={(e) => setRepairEstimate(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRepairOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingRepair}>
                {savingRepair && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Submit Repair
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
