'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ArrowUpDown, Loader2, Plus, RefreshCw, Utensils } from 'lucide-react';
import { useMetadata } from '@/contexts/metadata-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { KitchenItem, MealType, MessMenuItem, PropertyItem } from '@/types/api';
import { Badge } from '@/components/ui/badge';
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

interface MessKitchenTabProps {
  selectedPropertyId: string;
  properties: PropertyItem[];
}

export function MessKitchenTab({
  selectedPropertyId,
  properties,
}: MessKitchenTabProps) {
  const { options } = useMetadata();
  const [menus, setMenus] = useState<MessMenuItem[]>([]);
  const [items, setItems] = useState<KitchenItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Mess Menu
  const [menuOpen, setMenuOpen] = useState(false);
  const [mPropId, setMPropId] = useState('');
  const [mDate, setMDate] = useState(new Date().toISOString().slice(0, 10));
  const [mMeal, setMMeal] = useState<MealType>('BREAKFAST');
  const [mItems, setMItems] = useState('');
  const [savingMenu, setSavingMenu] = useState(false);

  // Add Kitchen Item
  const [itemOpen, setItemOpen] = useState(false);
  const [kPropId, setKPropId] = useState('');
  const [kName, setKName] = useState('');
  const [kUnit, setKUnit] = useState('kg');
  const [savingItem, setSavingItem] = useState(false);

  // Stock In / Out Modal
  const [stockTarget, setStockTarget] = useState<KitchenItem | null>(null);
  const [txnType, setTxnType] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [savingStock, setSavingStock] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const q =
        selectedPropertyId !== 'ALL' ? `?propertyId=${selectedPropertyId}` : '';
      const [m, k] = await Promise.all([
        apiRequest<MessMenuItem[]>(`/operations/mess/menus${q}`),
        apiRequest<KitchenItem[]>(`/operations/kitchen/items${q}`),
      ]);
      setMenus(m);
      setItems(k);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load mess & kitchen'));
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
  const effectiveMPropId = mPropId || defaultPropId;
  const effectiveKPropId = kPropId || defaultPropId;

  async function handleCreateMenu(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveMPropId || !mDate || !mItems.trim()) {
      toast.error('Property, date, and menu items are required.');
      return;
    }
    setSavingMenu(true);
    try {
      await apiRequest('/operations/mess/menus', {
        method: 'POST',
        body: {
          propertyId: effectiveMPropId,
          menuDate: mDate,
          meal: mMeal,
          items: mItems.trim(),
        },
      });
      toast.success('Mess menu published');
      setMItems('');
      setMenuOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save mess menu'));
    } finally {
      setSavingMenu(false);
    }
  }

  async function handleCreateItem(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveKPropId || !kName.trim() || !kUnit.trim()) {
      toast.error('Property, item name, and unit are required.');
      return;
    }
    setSavingItem(true);
    try {
      await apiRequest('/operations/kitchen/items', {
        method: 'POST',
        body: {
          propertyId: effectiveKPropId,
          name: kName.trim(),
          unit: kUnit.trim(),
        },
      });
      toast.success('Kitchen item added');
      setKName('');
      setItemOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to add kitchen item'));
    } finally {
      setSavingItem(false);
    }
  }

  async function handleStockTxn(e: React.FormEvent) {
    e.preventDefault();
    if (!stockTarget || !quantity) return;
    const chosenTxn = txnType || options.stockTxnTypes[0] || '';
    if (!chosenTxn) {
      toast.error('Please select transaction type.');
      return;
    }
    setSavingStock(true);
    try {
      await apiRequest('/operations/kitchen/transactions', {
        method: 'POST',
        body: {
          propertyId: stockTarget.property_id,
          itemId: stockTarget.id,
          txnType: chosenTxn,
          quantity: Number(quantity),
          unitCost: unitCost ? Number(unitCost) : undefined,
        },
      });
      toast.success('Stock updated');
      setStockTarget(null);
      setQuantity('');
      setUnitCost('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update stock'));
    } finally {
      setSavingStock(false);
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
        <Button variant="outline" size="sm" onClick={() => setMenuOpen(true)}>
          <Utensils className="mr-1.5 h-4 w-4" />
          Add Mess Menu
        </Button>
        <Button size="sm" onClick={() => setItemOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add Kitchen Item
        </Button>
      </div>

      {/* Mess Menus */}
      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 py-3">
          <CardTitle className="text-base font-semibold text-slate-900">
            Mess Menus ({menus.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70">
                <TableHead>Menu Date</TableHead>
                <TableHead>Meal</TableHead>
                <TableHead>Items</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={3}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ) : menus.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={3}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No mess menus published.
                  </TableCell>
                </TableRow>
              ) : (
                menus.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-mono text-xs text-slate-700">
                      {m.menu_date?.slice(0, 10)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{m.meal}</Badge>
                    </TableCell>
                    <TableCell className="text-sm text-slate-800">
                      {m.items}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Kitchen Inventory */}
      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 py-3">
          <CardTitle className="text-base font-semibold text-slate-900">
            Kitchen Inventory ({items.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70">
                <TableHead>Item Name</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead className="text-right">Current Stock</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={4}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No kitchen items added.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((k) => (
                  <TableRow key={k.id}>
                    <TableCell className="font-medium text-slate-900">
                      {k.name}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-600">
                      {k.unit}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm font-semibold text-slate-900">
                      {k.current_stock ?? k.balance ?? 0}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setStockTarget(k);
                          setTxnType(options.stockTxnTypes[0] || '');
                          setQuantity('');
                          setUnitCost('');
                        }}
                      >
                        <ArrowUpDown className="mr-1.5 h-3.5 w-3.5" />
                        Stock In / Out
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add Mess Menu Modal */}
      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Publish Mess Menu</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateMenu} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Property</Label>
                <Select
                  value={effectiveMPropId}
                  onValueChange={(v) => {
                    if (v) setMPropId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Property" />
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
                <Label htmlFor="mDate">Date</Label>
                <Input
                  id="mDate"
                  type="date"
                  value={mDate}
                  onChange={(e) => setMDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Meal</Label>
                <Select
                  value={mMeal}
                  onValueChange={(v) => {
                    if (v) setMMeal(v as MealType);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {options.mealTypes.map((mt) => (
                      <SelectItem key={mt} value={mt}>
                        {mt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mItems">Menu Items</Label>
              <Textarea
                id="mItems"
                rows={3}
                placeholder="Poha, Chai, Boiled Eggs, Bread Butter"
                value={mItems}
                onChange={(e) => setMItems(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setMenuOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingMenu}>
                {savingMenu && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Menu
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Kitchen Item Modal */}
      <Dialog open={itemOpen} onOpenChange={setItemOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Kitchen Inventory Item</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateItem} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Property</Label>
              <Select
                value={effectiveKPropId}
                onValueChange={(v) => {
                  if (v) setKPropId(v);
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
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="kName">Item Name</Label>
                <Input
                  id="kName"
                  placeholder="Basmati Rice"
                  value={kName}
                  onChange={(e) => setKName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kUnit">Unit</Label>
                <Input
                  id="kUnit"
                  placeholder="kg / ltr / pcs"
                  value={kUnit}
                  onChange={(e) => setKUnit(e.target.value)}
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setItemOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingItem}>
                {savingItem && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Add Item
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Stock In / Out Modal */}
      <Dialog
        open={Boolean(stockTarget)}
        onOpenChange={(o) => {
          if (!o) setStockTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Stock Transaction — {stockTarget?.name}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleStockTxn} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Transaction Type</Label>
              <Select
                value={txnType || options.stockTxnTypes[0] || ''}
                onValueChange={(v) => {
                  if (v) setTxnType(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {options.stockTxnTypes.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="stQty">Quantity ({stockTarget?.unit})</Label>
                <Input
                  id="stQty"
                  type="number"
                  step="0.01"
                  min={0.01}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="stCost">Unit Cost (optional ₹)</Label>
                <Input
                  id="stCost"
                  type="number"
                  step="0.01"
                  min={0}
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setStockTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingStock}>
                {savingStock && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Record Stock
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
