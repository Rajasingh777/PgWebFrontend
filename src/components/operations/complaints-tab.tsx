'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Eye, Loader2, Plus, RefreshCw, Search } from 'lucide-react';
import { useMetadata } from '@/contexts/metadata-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  ComplaintItem,
  ComplaintPriority,
  ComplaintStatus,
  PropertyItem,
  ResidentItem,
  RoomItem,
} from '@/types/api';
import { formatDateTime, StatusBadge } from '@/components/shared-ui';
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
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

interface ComplaintCommentItem {
  id?: string;
  old_status?: string | null;
  new_status?: string | null;
  author_name?: string | null;
  body?: string | null;
  created_at: string;
}

interface ComplaintDetailResponse extends ComplaintItem {
  comments?: ComplaintCommentItem[];
}

interface ComplaintsTabProps {
  selectedPropertyId: string;
  properties: PropertyItem[];
  residents: ResidentItem[];
}

export function ComplaintsTab({
  selectedPropertyId,
  properties,
  residents,
}: ComplaintsTabProps) {
  const { options } = useMetadata();
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [propId, setPropId] = useState('');
  const [residentId, setResidentId] = useState('NONE');
  const [roomId, setRoomId] = useState('NONE');
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState<ComplaintPriority>('MEDIUM');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // Update Status Modal
  const [statusTarget, setStatusTarget] = useState<ComplaintItem | null>(null);
  const [nextStatus, setNextStatus] =
    useState<ComplaintStatus>('IN_PROGRESS');
  const [comment, setComment] = useState('');
  const [updating, setUpdating] = useState(false);

  // History Drawer
  const [historyTarget, setHistoryTarget] =
    useState<ComplaintDetailResponse | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  async function openHistoryDrawer(c: ComplaintItem) {
    setHistoryTarget(c);
    setLoadingHistory(true);
    try {
      const detail = await apiRequest<ComplaintDetailResponse>(
        `/operations/complaints/${c.id}`,
      );
      setHistoryTarget(detail);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load complaint history'));
    } finally {
      setLoadingHistory(false);
    }
  }

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (selectedPropertyId !== 'ALL') qs.set('propertyId', selectedPropertyId);
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (priorityFilter !== 'ALL') qs.set('priority', priorityFilter);
      if (categoryFilter !== 'ALL') qs.set('category', categoryFilter);
      if (search.trim()) qs.set('search', search.trim());
      const q = qs.toString();
      const data = await apiRequest<ComplaintItem[]>(
        `/operations/complaints${q ? `?${q}` : ''}`,
      );
      setComplaints(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load complaints'));
    } finally {
      setLoading(false);
    }
  }, [
    selectedPropertyId,
    statusFilter,
    priorityFilter,
    categoryFilter,
    search,
  ]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadComplaints();
    }, 0);
    return () => clearTimeout(id);
  }, [loadComplaints]);

  const defaultPropId =
    selectedPropertyId !== 'ALL' ? selectedPropertyId : properties[0]?.id ?? '';
  const effectivePropId = propId || defaultPropId;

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
  const filteredResidents = residents.filter(
    (r) => !effectivePropId || r.property_id === effectivePropId,
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!effectivePropId || !title.trim()) {
      toast.error('Property and title are required.');
      return;
    }
    const chosenCategory = category || options.complaintCategories[0] || '';
    if (!chosenCategory) {
      toast.error('Please select a complaint category.');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/operations/complaints', {
        method: 'POST',
        body: {
          propertyId: effectivePropId,
          residentId: residentId === 'NONE' ? undefined : residentId,
          roomId: roomId === 'NONE' ? undefined : roomId,
          category: chosenCategory,
          title: title.trim(),
          description: description.trim() || undefined,
          priority,
        },
      });
      toast.success('Complaint created');
      setTitle('');
      setDescription('');
      setResidentId('NONE');
      setRoomId('NONE');
      setCreateOpen(false);
      await loadComplaints();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create complaint'));
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!statusTarget) return;
    setUpdating(true);
    try {
      await apiRequest(`/operations/complaints/${statusTarget.id}/status`, {
        method: 'PATCH',
        body: {
          status: nextStatus,
          comment: comment.trim() || undefined,
        },
      });
      toast.success('Complaint status updated');
      setStatusTarget(null);
      setComment('');
      await loadComplaints();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update complaint status'));
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-end lg:justify-between">
        <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Search</Label>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                className="pl-9"
                placeholder="Search title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Status</Label>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                if (v) setStatusFilter(v);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                {options.complaintStatuses.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Priority</Label>
            <Select
              value={priorityFilter}
              onValueChange={(v) => {
                if (v) setPriorityFilter(v);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Priorities</SelectItem>
                {options.complaintPriorities.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Category</Label>
            <Select
              value={categoryFilter}
              onValueChange={(v) => {
                if (v) setCategoryFilter(v);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Categories</SelectItem>
                {options.complaintCategories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadComplaints()}
            disabled={loading}
          >
            <RefreshCw
              className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => {
              if (!category && options.complaintCategories[0]) {
                setCategory(options.complaintCategories[0]);
              }
              setCreateOpen(true);
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            New Complaint
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70">
                <TableHead>Title</TableHead>
                <TableHead>Resident / Room</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created At</TableHead>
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
              ) : complaints.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No complaints found.
                  </TableCell>
                </TableRow>
              ) : (
                complaints.map((c) => (
                  <TableRow key={c.id} className="hover:bg-slate-50/60">
                    <TableCell>
                      <div className="font-medium text-slate-900">{c.title}</div>
                      {c.description && (
                        <div className="line-clamp-1 text-xs text-slate-500">
                          {c.description}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-slate-700">
                      <div>{c.resident_name || '—'}</div>
                      {c.room_number && (
                        <div className="text-slate-500">
                          Room {c.room_number}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-700">
                      {c.category}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={c.priority} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={c.status} />
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDateTime(c.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          title="View History"
                          onClick={() => void openHistoryDrawer(c)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setStatusTarget(c);
                            setNextStatus(c.status);
                            setComment('');
                          }}
                        >
                          Update Status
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

      {/* Create Complaint Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Log Complaint</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Property</Label>
                <Select
                  value={effectivePropId}
                  onValueChange={(v) => {
                    if (v) {
                      setPropId(v);
                      setResidentId('NONE');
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
                <Label>Category</Label>
                <Select
                  value={category || options.complaintCategories[0] || ''}
                  onValueChange={(v) => {
                    if (v) setCategory(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {options.complaintCategories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Resident (optional)</Label>
                <Select
                  value={residentId}
                  onValueChange={(v) => {
                    if (v) setResidentId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Not linked</SelectItem>
                    {filteredResidents.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.full_name}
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
                    <SelectItem value="NONE">Not linked</SelectItem>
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
                <Label>Priority</Label>
                <Select
                  value={priority}
                  onValueChange={(v) => {
                    if (v) setPriority(v as ComplaintPriority);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {options.complaintPriorities.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="compTitle">Title</Label>
                <Input
                  id="compTitle"
                  placeholder="WiFi down on Floor 2"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="compDesc">Description (optional)</Label>
              <Textarea
                id="compDesc"
                rows={3}
                placeholder="Details..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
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
                Create Complaint
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Update Status Modal */}
      <Dialog
        open={Boolean(statusTarget)}
        onOpenChange={(o) => {
          if (!o) setStatusTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Complaint Status</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateStatus} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={nextStatus}
                onValueChange={(v) => {
                  if (v) setNextStatus(v as ComplaintStatus);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options.complaintStatuses.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="compComment">Comment</Label>
              <Textarea
                id="compComment"
                rows={3}
                placeholder="Resolution or progress note..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setStatusTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updating}>
                {updating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Status
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Complaint History Drawer */}
      <Sheet
        open={Boolean(historyTarget)}
        onOpenChange={(o) => {
          if (!o) setHistoryTarget(null);
        }}
      >
        <SheetContent className="overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{historyTarget?.title ?? 'Complaint History'}</SheetTitle>
            <SheetDescription>
              {historyTarget?.category} • {historyTarget?.priority}
            </SheetDescription>
          </SheetHeader>
          {historyTarget && (
            <div className="mt-4 space-y-4">
              <div className="flex items-center gap-2">
                <StatusBadge status={historyTarget.status} />
                <span className="text-xs text-slate-500">
                  Logged {formatDateTime(historyTarget.created_at)}
                </span>
              </div>
              {historyTarget.description && (
                <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                  {historyTarget.description}
                </p>
              )}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Activity &amp; Comments
                </p>
                {loadingHistory ? (
                  <Skeleton className="h-24 w-full" />
                ) : (historyTarget.comments ?? []).length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                    No comments or status transitions yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {(historyTarget.comments ?? []).map((cm, idx) => (
                      <div
                        key={cm.id ?? idx}
                        className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {cm.author_name || 'System'}
                          </span>
                          <span className="text-slate-400">
                            {formatDateTime(cm.created_at)}
                          </span>
                        </div>
                        {(cm.old_status || cm.new_status) && (
                          <p className="mt-1 font-mono text-[11px] font-medium text-blue-700">
                            {cm.old_status ?? 'NEW'} → {cm.new_status ?? 'UPDATED'}
                          </p>
                        )}
                        {cm.body && (
                          <p className="mt-1.5 text-slate-700">{cm.body}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
