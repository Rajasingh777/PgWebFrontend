'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Plus, RefreshCw, Store } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { VendorItem } from '@/types/api';
import { OrgShell } from '@/components/org-shell';
import { PageHeader } from '@/components/shared-ui';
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
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

function VendorsContent() {
  const { selectedTenantId } = useAuth();
  const [vendors, setVendors] = useState<VendorItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const loadVendors = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const data = await apiRequest<VendorItem[]>('/expenses/vendors');
      setVendors(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load vendors'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadVendors();
    }, 0);
    return () => clearTimeout(id);
  }, [loadVendors]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await apiRequest('/expenses/vendors', {
        method: 'POST',
        body: {
          name: name.trim(),
          phone: phone.trim() || undefined,
        },
      });
      toast.success(`Vendor "${name}" registered`);
      setName('');
      setPhone('');
      setCreateOpen(false);
      await loadVendors();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to register vendor'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vendors"
        description="Manage suppliers and service providers for property expenses."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadVendors()}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Vendor
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vendor Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>ID</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={3}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : vendors.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={3}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    <Store className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    No vendors registered yet.
                  </TableCell>
                </TableRow>
              ) : (
                vendors.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="font-medium text-slate-900">
                      {v.name}
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {v.phone ?? '—'}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-400">
                      {v.id}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Register Vendor</DialogTitle>
            <DialogDescription>
              Add a supplier or contractor for expense tracking.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="vName">Vendor Name</Label>
              <Input
                id="vName"
                placeholder="Noida Electricals"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vPhone">Phone (optional)</Label>
              <Input
                id="vPhone"
                placeholder="+919811113333"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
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
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Register
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function VendorsPage() {
  return (
    <OrgShell>
      <VendorsContent />
    </OrgShell>
  );
}
