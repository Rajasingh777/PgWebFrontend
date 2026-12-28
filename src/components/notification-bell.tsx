'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Bell, Check, Settings2 } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useMetadata } from '@/contexts/metadata-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type { NotificationItem } from '@/types/api';
import { formatDateTime } from '@/components/shared-ui';
import { buttonVariants } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';

export function NotificationBell() {
  const { selectedTenantId, activeMembership } = useAuth();
  const { options } = useMetadata();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showPrefs, setShowPrefs] = useState(false);
  const [channelPrefs, setChannelPrefs] = useState<Record<string, boolean>>({
    PUSH: true,
    EMAIL: true,
    SMS: false,
    WHATSAPP: false,
  });

  const loadNotifications = useCallback(async () => {
    if (!selectedTenantId || !activeMembership) return;
    try {
      const data = await apiRequest<NotificationItem[]>('/notifications');
      setNotifications(Array.isArray(data) ? data : []);
    } catch {
      // Ignore if user lacks notification permission
    }
  }, [selectedTenantId, activeMembership]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadNotifications();
    }, 0);
    return () => clearTimeout(id);
  }, [loadNotifications]);

  if (!activeMembership) return null;

  const unreadCount = notifications.filter(
    (n) => !n.read_at && n.status !== 'READ',
  ).length;

  async function markRead(id: string) {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === id
            ? { ...n, status: 'READ', read_at: new Date().toISOString() }
            : n,
        ),
      );
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to mark notification read'));
    }
  }

  async function toggleChannel(channel: string, enabled: boolean) {
    setChannelPrefs((prev) => ({ ...prev, [channel]: enabled }));
    try {
      await apiRequest('/notifications/preferences', {
        method: 'PUT',
        body: { channel, enabled },
      });
      toast.success(`${channel} notifications ${enabled ? 'enabled' : 'disabled'}`);
    } catch (err) {
      setChannelPrefs((prev) => ({ ...prev, [channel]: !enabled }));
      toast.error(getErrorMessage(err, 'Failed to update preference'));
    }
  }

  const channels =
    options.notificationChannels.length > 0
      ? options.notificationChannels
      : ['PUSH', 'EMAIL', 'SMS', 'WHATSAPP'];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={buttonVariants({
          variant: 'ghost',
          size: 'icon',
          className: 'relative',
        })}
      >
        <Bell className="h-4 w-4 text-slate-600" />
        {unreadCount > 0 && (
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#2563EB] px-1 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between">
            <span>Notifications</span>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setShowPrefs((p) => !p);
              }}
              className="inline-flex items-center gap-1 text-xs font-normal text-slate-500 hover:text-slate-900"
            >
              <Settings2 className="h-3.5 w-3.5" />
              {showPrefs ? 'List' : 'Channels'}
            </button>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />

        {showPrefs ? (
          <div className="space-y-2.5 p-3">
            <p className="text-xs text-slate-500">
              Channel Preferences &amp; Consent
            </p>
            {channels.map((ch) => (
              <div
                key={ch}
                className="flex items-center justify-between text-xs font-medium"
              >
                <span>{ch}</span>
                <Switch
                  checked={Boolean(channelPrefs[ch])}
                  onCheckedChange={(checked) => void toggleChannel(ch, checked)}
                />
              </div>
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-500">
            No notifications yet.
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto">
            {notifications.slice(0, 10).map((n) => {
              const isRead = Boolean(n.read_at) || n.status === 'READ';
              return (
                <DropdownMenuItem
                  key={n.id}
                  onClick={() => {
                    if (!isRead) void markRead(n.id);
                  }}
                  className="flex flex-col items-start gap-1 py-2.5"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={`text-xs ${isRead ? 'font-normal text-slate-600' : 'font-semibold text-slate-900'}`}
                    >
                      {n.title || n.channel || 'Notification'}
                    </span>
                    {!isRead && <Check className="h-3 w-3 text-[#2563EB]" />}
                  </div>
                  {(n.message || n.body) && (
                    <span className="line-clamp-2 text-[11px] text-slate-500">
                      {n.message || n.body}
                    </span>
                  )}
                  <span className="text-[10px] text-slate-400">
                    {formatDateTime(n.created_at)}
                  </span>
                </DropdownMenuItem>
              );
            })}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
