'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Check, Loader2, Plus, RefreshCw, X } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  ApprovalRequestItem,
  ApprovalWorkflowItem,
  ExpenseItem,
} from '@/types/api';
import { OrgShell } from '@/components/org-shell';
import {
  formatCurrency,
  formatDateTime,
  PageHeader,
  StatusBadge,
} from '@/components/shared-ui';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

function ApprovalsContent() {
  const { selectedTenantId } = useAuth();
  const [workflows, setWorkflows] = useState<ApprovalWorkflowItem[]>([]);
  const [requests, setRequests] = useState<ApprovalRequestItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Create workflow
  const [wfOpen, setWfOpen] = useState(false);
  const [wfEntityType, setWfEntityType] = useState('EXPENSE');
  const [wfMinAmount, setWfMinAmount] = useState('5000');
  const [savingWf, setSavingWf] = useState(false);

  // Submit request
  const [reqOpen, setReqOpen] = useState(false);
  const [reqWfId, setReqWfId] = useState('');
  const [reqEntityType, setReqEntityType] = useState('EXPENSE');
  const [reqEntityId, setReqEntityId] = useState('');
  const [savingReq, setSavingReq] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const [wfs, reqs, exps] = await Promise.all([
        apiRequest<ApprovalWorkflowItem[]>('/approvals/workflows').catch(
          () => [],
        ),
        apiRequest<ApprovalRequestItem[]>('/approvals/requests').catch(
          () => [],
        ),
        apiRequest<ExpenseItem[]>('/expenses').catch(() => []),
      ]);
      setWorkflows(wfs);
      setRequests(reqs);
      setExpenses(exps);
      if (wfs.length > 0 && !reqWfId) setReqWfId(wfs[0].id);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load approvals'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, reqWfId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleCreateWorkflow(e: React.FormEvent) {
    e.preventDefault();
    if (!wfEntityType.trim()) return;
    setSavingWf(true);
    try {
      await apiRequest('/approvals/workflows', {
        method: 'POST',
        body: {
          entityType: wfEntityType.trim().toUpperCase(),
          minAmount: Number(wfMinAmount),
        },
      });
      toast.success('Approval workflow created');
      setWfOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create workflow'));
    } finally {
      setSavingWf(false);
    }
  }

  async function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!reqWfId || !reqEntityId.trim()) return;
    setSavingReq(true);
    try {
      await apiRequest('/approvals/requests', {
        method: 'POST',
        body: {
          workflowId: reqWfId,
          entityType: reqEntityType.trim().toUpperCase(),
          entityId: reqEntityId.trim(),
        },
      });
      toast.success('Approval request submitted');
      setReqEntityId('');
      setReqOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to submit approval request'));
    } finally {
      setSavingReq(false);
    }
  }

  async function handleDecide(id: string, decision: 'APPROVED' | 'REJECTED') {
    try {
      await apiRequest(`/approvals/requests/${id}/decide`, {
        method: 'PATCH',
        body: { decision },
      });
      toast.success(`Request ${decision.toLowerCase()}`);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to record decision'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approval Workflows & Requests"
        description="Configure threshold-based approval rules and decide pending requests."
        actions={
          <>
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
              onClick={() => setWfOpen(true)}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              New Workflow
            </Button>
            <Button size="sm" onClick={() => setReqOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Submit Request
            </Button>
          </>
        }
      />

      <Tabs defaultValue="requests" className="space-y-4">
        <TabsList>
          <TabsTrigger value="requests">
            Requests ({requests.length})
          </TabsTrigger>
          <TabsTrigger value="workflows">
            Workflows ({workflows.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="requests">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Entity Type</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Requested By</TableHead>
                    <TableHead className="text-right">Min Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Decision</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={7}>
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    </TableRow>
                  ) : requests.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-sm text-slate-500"
                      >
                        No approval requests found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    requests.map((req, idx) => {
                      const matchedExp = expenses.find(
                        (e) => e.id === req.entity_id,
                      );
                      const refLabel = matchedExp
                        ? `${matchedExp.category_name ?? 'Expense'} — ₹${matchedExp.amount}`
                        : `${req.entity_type} Request #${idx + 1}`;
                      return (
                      <TableRow key={req.id}>
                        <TableCell>
                          <Badge variant="secondary">{req.entity_type}</Badge>
                        </TableCell>
                        <TableCell className="text-sm font-medium text-slate-700">
                          {refLabel}
                        </TableCell>
                        <TableCell className="text-xs text-slate-700">
                          {req.requested_by_name || '—'}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-slate-700">
                          {req.min_amount != null
                            ? formatCurrency(req.min_amount)
                            : '—'}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={req.status} />
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">
                          {formatDateTime(req.created_at)}
                        </TableCell>
                        <TableCell className="text-right">
                          {req.status === 'PENDING' && (
                            <div className="flex justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  void handleDecide(req.id, 'APPROVED')
                                }
                              >
                                <Check className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                                Approve
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  void handleDecide(req.id, 'REJECTED')
                                }
                              >
                                <X className="mr-1 h-3.5 w-3.5 text-rose-600" />
                                Reject
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="workflows">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workflows.map((wf) => (
              <Card key={wf.id}>
                <CardHeader>
                  <CardTitle className="text-base">{wf.entity_type}</CardTitle>
                  <CardDescription className="font-mono text-xs">
                    Min Threshold: ₹{wf.min_amount}
                  </CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* New Workflow Dialog */}
      <Dialog open={wfOpen} onOpenChange={setWfOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Create Approval Workflow</DialogTitle>
            <DialogDescription>
              Set minimum amount threshold for an entity type.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateWorkflow} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wfEnt">Entity Type</Label>
              <Input
                id="wfEnt"
                placeholder="EXPENSE"
                value={wfEntityType}
                onChange={(e) => setWfEntityType(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wfMin">Min Amount (₹)</Label>
              <Input
                id="wfMin"
                type="number"
                min={0}
                value={wfMinAmount}
                onChange={(e) => setWfMinAmount(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setWfOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingWf}>
                {savingWf && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Submit Request Dialog */}
      <Dialog open={reqOpen} onOpenChange={setReqOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Submit Approval Request</DialogTitle>
            <DialogDescription>
              Link an entity UUID to an existing approval workflow.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitRequest} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Workflow</Label>
              <Select
                value={reqWfId}
                onValueChange={(v) => {
                  if (v) setReqWfId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select workflow" />
                </SelectTrigger>
                <SelectContent>
                  {workflows.map((wf) => (
                    <SelectItem key={wf.id} value={wf.id}>
                      {wf.entity_type} (≥ ₹{wf.min_amount})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="rEntType">Entity Type</Label>
                <Input
                  id="rEntType"
                  value={reqEntityType}
                  onChange={(e) => setReqEntityType(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rEntId">Entity UUID</Label>
                <Input
                  id="rEntId"
                  className="font-mono text-xs"
                  placeholder="Paste entity UUID"
                  value={reqEntityId}
                  onChange={(e) => setReqEntityId(e.target.value)}
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReqOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingReq}>
                {savingReq && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Submit
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ApprovalsPage() {
  return (
    <OrgShell>
      <ApprovalsContent />
    </OrgShell>
  );
}
