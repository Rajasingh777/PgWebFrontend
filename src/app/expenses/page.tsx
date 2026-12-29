'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Check,
  CreditCard,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Tag,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  ExpenseCategoryItem,
  ExpenseItem,
  PropertyItem,
  VendorItem,
} from '@/types/api';
import { OrgShell } from '@/components/org-shell';
import { PageHeader, StatusBadge } from '@/components/shared-ui';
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

function ExpensesContent() {
  const { selectedTenantId, selectedPropertyId, setSelectedPropertyId, user } =
    useAuth();
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [vendors, setVendors] = useState<VendorItem[]>([]);
  const [categories, setCategories] = useState<ExpenseCategoryItem[]>([]);
  const propertyFilter = selectedPropertyId;
  const setPropertyFilter = setSelectedPropertyId;
  const [approvalFilter, setApprovalFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Create category dialog
  const [catOpen, setCatOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  // Create expense dialog
  const [expOpen, setExpOpen] = useState(false);
  const [expPropId, setExpPropId] = useState('');
  const [expCatId, setExpCatId] = useState('');
  const [expVendorId, setExpVendorId] = useState('NONE');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [expDesc, setExpDesc] = useState('');
  const [savingExp, setSavingExp] = useState(false);

  // Vendor payment dialog
  const [vpTarget, setVpTarget] = useState<ExpenseItem | null>(null);
  const [vpAmount, setVpAmount] = useState('');
  const [vpPaidOn, setVpPaidOn] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [vpRef, setVpRef] = useState('');
  const [vpIdemKey, setVpIdemKey] = useState(() => crypto.randomUUID());
  const [savingVp, setSavingVp] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (propertyFilter !== 'ALL') params.set('propertyId', propertyFilter);
      if (approvalFilter !== 'ALL')
        params.set('approvalStatus', approvalFilter);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      const qs = params.toString() ? `?${params.toString()}` : '';
      const [props, vends, cats, exps] = await Promise.all([
        apiRequest<PropertyItem[]>('/properties').catch(() => []),
        apiRequest<VendorItem[]>('/expenses/vendors').catch(() => []),
        apiRequest<ExpenseCategoryItem[]>('/expenses/categories').catch(
          () => [],
        ),
        apiRequest<ExpenseItem[]>(`/expenses${qs}`),
      ]);
      setProperties(props);
      setVendors(vends);
      setCategories(cats);
      setExpenses(exps);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load expenses'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, propertyFilter, approvalFilter, searchQuery]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCat(true);
    try {
      const created = await apiRequest<ExpenseCategoryItem>(
        '/expenses/categories',
        {
          method: 'POST',
          body: { name: catName.trim() },
        },
      );
      setCategories((prev) => [...prev, created]);
      setExpCatId(created.id);
      toast.success(`Category "${created.name}" created`);
      setCatName('');
      setCatOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create category'));
    } finally {
      setSavingCat(false);
    }
  }

  async function handleCreateExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!expPropId || !expCatId || !expAmount) {
      toast.error('Property, category, and amount are required.');
      return;
    }
    setSavingExp(true);
    try {
      await apiRequest('/expenses', {
        method: 'POST',
        body: {
          propertyId: expPropId,
          categoryId: expCatId,
          vendorId: expVendorId === 'NONE' ? undefined : expVendorId,
          amount: Number(expAmount),
          expenseDate: expDate,
          description: expDesc.trim() || undefined,
        },
      });
      toast.success('Expense recorded as PENDING');
      setExpAmount('');
      setExpDesc('');
      setExpOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to record expense'));
    } finally {
      setSavingExp(false);
    }
  }

  async function handleApprove(
    exp: ExpenseItem,
    approvalStatus: 'APPROVED' | 'REJECTED',
  ) {
    if (exp.submitted_by === user?.id) {
      toast.error('Submitter cannot self-approve an expense.');
      return;
    }
    try {
      await apiRequest(`/expenses/${exp.id}/approve`, {
        method: 'PATCH',
        body: { approvalStatus },
      });
      toast.success(`Expense ${approvalStatus.toLowerCase()}`);
      await loadData();
    } catch (err) {
      toast.error(
        getErrorMessage(err, 'Failed to update expense approval status'),
      );
    }
  }

  async function handleVendorPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!vpTarget || !vpAmount) return;
    setSavingVp(true);
    try {
      await apiRequest('/expenses/vendor-payments', {
        method: 'POST',
        body: {
          expenseId: vpTarget.id,
          amount: Number(vpAmount),
          paidOn: vpPaidOn,
          reference: vpRef.trim() || undefined,
          idempotencyKey: vpIdemKey.trim(),
        },
      });
      toast.success('Vendor payment recorded');
      setVpTarget(null);
      setVpIdemKey(crypto.randomUUID());
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to record vendor payment'));
    } finally {
      setSavingVp(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses"
        description="Record property expenses, enforce maker-checker approvals, and log vendor payments."
        actions={
          <>
            <Select
              value={propertyFilter}
              onValueChange={(v) => {
                if (v) setPropertyFilter(v);
              }}
            >
              <SelectTrigger className="w-44 bg-white">
                <SelectValue placeholder="Filter property" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Properties</SelectItem>
                {properties.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadData()}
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
              onClick={() => setCatOpen(true)}
            >
              <Tag className="mr-1.5 h-4 w-4" />
              New Category
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setExpPropId(
                  propertyFilter !== 'ALL'
                    ? propertyFilter
                    : properties[0]?.id ?? '',
                );
                setExpCatId(categories[0]?.id ?? '');
                setExpVendorId('NONE');
                setExpOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Record Expense
            </Button>
          </>
        }
      />

      {/* Server-side Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search description, category..."
            className="bg-white pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Select
          value={approvalFilter}
          onValueChange={(v) => {
            if (v) setApprovalFilter(v);
          }}
        >
          <SelectTrigger className="w-40 bg-white">
            <SelectValue placeholder="Approval Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Approvals</SelectItem>
            <SelectItem value="PENDING">PENDING</SelectItem>
            <SelectItem value="APPROVED">APPROVED</SelectItem>
            <SelectItem value="REJECTED">REJECTED</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Approval</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : expenses.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No expenses recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                expenses.map((exp) => {
                  const isSelf = exp.submitted_by === user?.id;
                  return (
                    <TableRow key={exp.id}>
                      <TableCell className="text-xs text-slate-600">
                        {exp.expense_date?.slice(0, 10)}
                      </TableCell>
                      <TableCell className="font-medium">
                        {exp.category_name ??
                          categories.find((c) => c.id === exp.category_id)
                            ?.name ??
                          'Category'}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {exp.vendor_name ?? '—'}
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-xs text-slate-600">
                        {exp.description ?? '—'}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        ₹{exp.amount}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={exp.approval_status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          {exp.approval_status === 'PENDING' && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isSelf}
                                title={
                                  isSelf
                                    ? 'Submitter cannot self-approve'
                                    : 'Approve expense'
                                }
                                onClick={() =>
                                  void handleApprove(exp, 'APPROVED')
                                }
                              >
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isSelf}
                                title={
                                  isSelf
                                    ? 'Submitter cannot self-reject'
                                    : 'Reject expense'
                                }
                                onClick={() =>
                                  void handleApprove(exp, 'REJECTED')
                                }
                              >
                                <X className="h-3.5 w-3.5 text-red-600" />
                              </Button>
                            </>
                          )}
                          {exp.approval_status === 'APPROVED' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setVpTarget(exp);
                                setVpAmount(String(exp.amount));
                                setVpRef('');
                                setVpIdemKey(crypto.randomUUID());
                              }}
                            >
                              <CreditCard className="mr-1 h-3.5 w-3.5" />
                              Pay Vendor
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

      {/* Create Category Dialog */}
      <Dialog open={catOpen} onOpenChange={setCatOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Create Expense Category</DialogTitle>
            <DialogDescription>
              e.g. Electricity, Maintenance, Housekeeping
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCategory} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="catName">Category Name</Label>
              <Input
                id="catName"
                placeholder="Electricity"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCatOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingCat}>
                {savingCat && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Record Expense Dialog */}
      <Dialog open={expOpen} onOpenChange={setExpOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Expense</DialogTitle>
            <DialogDescription>
              Starts in PENDING status until approved by another authorized
              user.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateExpense} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Property</Label>
              <Select
                value={expPropId}
                onValueChange={(v) => {
                  if (v) setExpPropId(v);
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
                <Label>Category</Label>
                <Select
                  value={expCatId}
                  onValueChange={(v) => {
                    if (v) setExpCatId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Vendor (optional)</Label>
                <Select
                  value={expVendorId}
                  onValueChange={(v) => {
                    if (v) setExpVendorId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">No Vendor</SelectItem>
                    {vendors.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="expAmt">Amount (₹)</Label>
                <Input
                  id="expAmt"
                  type="number"
                  min={1}
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="expDate">Expense Date</Label>
                <Input
                  id="expDate"
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="expDesc">Description</Label>
              <Input
                id="expDesc"
                placeholder="DG Diesel refill"
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setExpOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingExp}>
                {savingExp && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Submit Expense
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Vendor Payment Dialog */}
      <Dialog
        open={Boolean(vpTarget)}
        onOpenChange={(o) => {
          if (!o) setVpTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Record Vendor Payment</DialogTitle>
            <DialogDescription>
              Expense: {vpTarget?.category_name} (₹{vpTarget?.amount})
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleVendorPayment} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="vpAmt">Amount (₹)</Label>
              <Input
                id="vpAmt"
                type="number"
                min={1}
                value={vpAmount}
                onChange={(e) => setVpAmount(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vpDate">Paid On</Label>
              <Input
                id="vpDate"
                type="date"
                value={vpPaidOn}
                onChange={(e) => setVpPaidOn(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vpRef">Reference (optional)</Label>
              <Input
                id="vpRef"
                placeholder="UPI-REF-9911"
                value={vpRef}
                onChange={(e) => setVpRef(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setVpTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingVp}>
                {savingVp && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Record Payment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ExpensesPage() {
  return (
    <OrgShell>
      <ExpensesContent />
    </OrgShell>
  );
}
