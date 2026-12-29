'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Megaphone, Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { AnnouncementItem, PropertyItem } from '@/types/api';
import { OrgShell } from '@/components/org-shell';
import { formatDateTime, PageHeader } from '@/components/shared-ui';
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
import { Textarea } from '@/components/ui/textarea';

function AnnouncementsContent() {
  const { selectedTenantId, selectedPropertyId, setSelectedPropertyId } =
    useAuth();
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const propertyFilter = selectedPropertyId;
  const setPropertyFilter = setSelectedPropertyId;
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [targetPropertyId, setTargetPropertyId] = useState<string>('ALL');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [publishing, setPublishing] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const qs =
        propertyFilter !== 'ALL'
          ? `?propertyId=${encodeURIComponent(propertyFilter)}`
          : '';
      const [props, list] = await Promise.all([
        apiRequest<PropertyItem[]>('/properties').catch(() => []),
        apiRequest<AnnouncementItem[]>(`/reports/announcements${qs}`),
      ]);
      setProperties(props);
      setAnnouncements(list);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load announcements'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, propertyFilter]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setPublishing(true);
    try {
      await apiRequest('/reports/announcements', {
        method: 'POST',
        body: {
          title: title.trim(),
          body: body.trim(),
          propertyId: targetPropertyId === 'ALL' ? undefined : targetPropertyId,
        },
      });
      toast.success('Announcement published');
      setTitle('');
      setBody('');
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to publish announcement'));
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements"
        description="Broadcast notices to all organization properties or a specific property."
        actions={
          <>
            <Select
              value={propertyFilter}
              onValueChange={(v) => {
                if (v) setPropertyFilter(v);
              }}
            >
              <SelectTrigger className="w-48 bg-white">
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
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Publish Notice
            </Button>
          </>
        }
      />

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : announcements.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Megaphone className="h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm text-slate-500">
              No announcements published yet.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {announcements.map((a) => {
            const propName = a.property_id
              ? properties.find((p) => p.id === a.property_id)?.name ??
                'Property'
              : 'Organization-Wide';
            return (
              <Card key={a.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base">{a.title}</CardTitle>
                    <Badge variant="secondary">{propName}</Badge>
                  </div>
                  <CardDescription className="text-xs">
                    Published: {formatDateTime(a.published_at)}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm text-slate-700">
                    {a.body}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Publish Announcement</DialogTitle>
            <DialogDescription>
              Create an announcement visible to residents and staff.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePublish} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Target Scope</Label>
              <Select
                value={targetPropertyId}
                onValueChange={(v) => {
                  if (v) setTargetPropertyId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Organization-Wide</SelectItem>
                  {properties.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="annTitle">Title</Label>
              <Input
                id="annTitle"
                placeholder="Water Tank Cleaning Tomorrow"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="annBody">Message</Label>
              <Textarea
                id="annBody"
                rows={4}
                placeholder="Water supply will be paused from 10 AM to 12 PM."
                value={body}
                onChange={(e) => setBody(e.target.value)}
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
              <Button type="submit" disabled={publishing}>
                {publishing && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Publish
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AnnouncementsPage() {
  return (
    <OrgShell>
      <AnnouncementsContent />
    </OrgShell>
  );
}
