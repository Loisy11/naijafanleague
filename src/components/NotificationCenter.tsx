'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Bell, X, UserPlus, Target, Star, Trash2 } from 'lucide-react';
import {
  AppNotification,
  loadNotifications,
  markAllRead,
  clearNotifications,
  subscribeToLeagueNotifications,
} from '@/lib/services/notificationService';

interface NotificationCenterProps {
  leagueId: string;
  playerId: string;
}

function timeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function NotifIcon({ type }: { type: AppNotification['type'] }) {
  if (type === 'join') {
    return (
      <div className="w-8 h-8 rounded-full bg-emerald-500/15 flex items-center justify-center flex-shrink-0">
        <UserPlus size={14} className="text-emerald-400" />
      </div>
    );
  }
  if (type === 'prediction') {
    return (
      <div className="w-8 h-8 rounded-full bg-blue-500/15 flex items-center justify-center flex-shrink-0">
        <Target size={14} className="text-blue-400" />
      </div>
    );
  }
  return (
    <div className="w-8 h-8 rounded-full bg-amber-500/15 flex items-center justify-center flex-shrink-0">
      <Star size={14} className="text-amber-400" />
    </div>
  );
}

export default function NotificationCenter({ leagueId, playerId }: NotificationCenterProps) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [times, setTimes] = useState<Record<string, string>>({});
  const panelRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(() => {
    const notifs = loadNotifications();
    setNotifications(notifs);
    const t: Record<string, string> = {};
    notifs.forEach((n) => { t[n.id] = timeAgo(n.timestamp); });
    setTimes(t);
  }, []);

  // Load on mount and listen for new notifications
  useEffect(() => {
    refresh();
    const handler = () => refresh();
    window.addEventListener('nfl_notification_added', handler);
    return () => window.removeEventListener('nfl_notification_added', handler);
  }, [refresh]);

  // Refresh relative times every minute
  useEffect(() => {
    const interval = setInterval(() => {
      const t: Record<string, string> = {};
      notifications.forEach((n) => { t[n.id] = timeAgo(n.timestamp); });
      setTimes(t);
    }, 60000);
    return () => clearInterval(interval);
  }, [notifications]);

  // Subscribe to realtime
  useEffect(() => {
    if (!leagueId || !playerId) return;
    const unsubscribe = subscribeToLeagueNotifications(leagueId, playerId, () => {
      refresh();
    });
    return unsubscribe;
  }, [leagueId, playerId, refresh]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleOpen = () => {
    setOpen((v) => !v);
    if (!open && unreadCount > 0) {
      markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  };

  const handleClear = () => {
    clearNotifications();
    setNotifications([]);
  };

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell button */}
      <button
        onClick={handleOpen}
        className="relative p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        aria-label="Notification center"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-card border border-border rounded-2xl shadow-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-2">
              <Bell size={15} className="text-primary" />
              <span className="font-semibold text-sm text-foreground">Activity</span>
              {notifications.length > 0 && (
                <span className="text-xs text-muted-foreground">({notifications.length})</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {notifications.length > 0 && (
                <button
                  onClick={handleClear}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                  title="Clear all"
                >
                  <Trash2 size={13} />
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Notification list */}
          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                  <Bell size={20} className="text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-foreground">No activity yet</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Player joins, predictions, and upgrades will appear here in real time.
                </p>
              </div>
            ) : (
              <ul>
                {notifications.map((notif, idx) => (
                  <li
                    key={notif.id}
                    className={`flex items-start gap-3 px-4 py-3 transition-colors ${
                      idx < notifications.length - 1 ? 'border-b border-border/50' : ''
                    } ${!notif.read ? 'bg-primary/5' : ''}`}
                  >
                    <NotifIcon type={notif.type} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground leading-snug">{notif.message}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {times[notif.id] ?? 'just now'}
                      </p>
                    </div>
                    {!notif.read && (
                      <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-1.5" />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Footer legend */}
          <div className="px-4 py-2.5 border-t border-border bg-muted/30 flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <UserPlus size={11} className="text-emerald-400" /> Joins
            </span>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Target size={11} className="text-blue-400" /> Predictions
            </span>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Star size={11} className="text-amber-400" /> Upgrades
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
