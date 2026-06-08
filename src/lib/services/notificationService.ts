'use client';

import { createClient } from '@/lib/supabase/client';

export type NotificationType = 'join' | 'prediction' | 'payment';

export interface AppNotification {
  id: string;
  type: NotificationType;
  message: string;
  playerName?: string;
  leagueName?: string;
  timestamp: number;
  read: boolean;
}

type NotificationCallback = (notification: AppNotification) => void;

const MAX_NOTIFICATIONS = 50;

// ─── Supabase-backed storage ──────────────────────────────────────────────────

let _currentPlayerId: string | null = null;

export function setNotificationPlayerId(playerId: string): void {
  _currentPlayerId = playerId;
}

function generateId(): string {
  return `notif-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function rowToNotification(row: any): AppNotification {
  return {
    id: row.id,
    type: row.type as NotificationType,
    message: row.message,
    playerName: row.player_name ?? undefined,
    leagueName: row.league_name ?? undefined,
    timestamp: new Date(row.created_at).getTime(),
    read: row.read ?? false,
  };
}

export async function loadNotificationsAsync(playerId?: string): Promise<AppNotification[]> {
  const pid = playerId ?? _currentPlayerId;
  if (!pid) return loadNotificationsLocal();
  try {
    const supabase = createClient();
    const { data } = await supabase
      .from('app_notifications')
      .select('*')
      .eq('player_id', pid)
      .order('created_at', { ascending: false })
      .limit(MAX_NOTIFICATIONS);
    return (data ?? []).map(rowToNotification);
  } catch {
    return loadNotificationsLocal();
  }
}

// Synchronous fallback (localStorage) for components that can't await
export function loadNotifications(): AppNotification[] {
  return loadNotificationsLocal();
}

function loadNotificationsLocal(): AppNotification[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('nfl_notifications');
    return raw ? (JSON.parse(raw) as AppNotification[]) : [];
  } catch {
    return [];
  }
}

function saveNotificationsLocal(notifications: AppNotification[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('nfl_notifications', JSON.stringify(notifications.slice(0, MAX_NOTIFICATIONS)));
  } catch { /* ignore */ }
}

export function saveNotifications(notifications: AppNotification[]): void {
  saveNotificationsLocal(notifications);
}

export async function markAllRead(playerId?: string): Promise<void> {
  const pid = playerId ?? _currentPlayerId;
  // Update local cache
  const notifications = loadNotificationsLocal().map((n) => ({ ...n, read: true }));
  saveNotificationsLocal(notifications);
  // Persist to Supabase
  if (pid) {
    try {
      const supabase = createClient();
      await supabase
        .from('app_notifications')
        .update({ read: true })
        .eq('player_id', pid)
        .eq('read', false);
    } catch { /* non-fatal */ }
  }
}

export async function clearNotifications(playerId?: string): Promise<void> {
  const pid = playerId ?? _currentPlayerId;
  if (typeof window !== 'undefined') {
    try { localStorage.removeItem('nfl_notifications'); } catch { /* ignore */ }
  }
  if (pid) {
    try {
      const supabase = createClient();
      await supabase.from('app_notifications').delete().eq('player_id', pid);
    } catch { /* non-fatal */ }
  }
}

export function addNotification(
  notification: Omit<AppNotification, 'id' | 'timestamp' | 'read'>
): AppNotification {
  const newNotif: AppNotification = {
    ...notification,
    id: generateId(),
    timestamp: Date.now(),
    read: false,
  };

  // Update local cache immediately
  const existing = loadNotificationsLocal();
  saveNotificationsLocal([newNotif, ...existing]);

  // Persist to Supabase asynchronously
  const pid = _currentPlayerId;
  if (pid) {
    const supabase = createClient();
    supabase
      .from('app_notifications')
      .insert({
        id: newNotif.id,
        player_id: pid,
        type: newNotif.type,
        message: newNotif.message,
        player_name: newNotif.playerName ?? null,
        league_name: newNotif.leagueName ?? null,
        read: false,
      })
      .then(() => {});
  }

  // Dispatch custom event so all listeners update
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('nfl_notification_added', { detail: newNotif }));
  }
  return newNotif;
}

export function subscribeToLeagueNotifications(
  leagueId: string,
  currentPlayerId: string,
  onNotification: NotificationCallback
): () => void {
  const supabase = createClient();
  const channels: ReturnType<typeof supabase.channel>[] = [];

  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_REGEX.test(leagueId)) {
    return () => {};
  }

  // 1. Player joins
  const joinChannel = supabase
    .channel(`notif_joins_${leagueId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'players',
        filter: `league_id=eq.${leagueId}`,
      },
      (payload) => {
        const row = payload.new as { id?: string; name?: string };
        if (row.id === currentPlayerId) return;
        const notif = addNotification({
          type: 'join',
          message: `${row.name ?? 'A player'} joined the league`,
          playerName: row.name ?? 'A player',
        });
        onNotification(notif);
      }
    )
    .subscribe();
  channels.push(joinChannel);

  // 2. Predictions submitted
  const predChannel = supabase
    .channel(`notif_predictions_${leagueId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'predictions',
        filter: `league_id=eq.${leagueId}`,
      },
      async (payload) => {
        const row = payload.new as { player_id?: string; league_id?: string };
        if (row.player_id === currentPlayerId) return;
        let playerName = 'A player';
        if (row.player_id && UUID_REGEX.test(row.player_id)) {
          const { data } = await supabase
            .from('players')
            .select('name')
            .eq('id', row.player_id)
            .single();
          if (data?.name) playerName = data.name;
        }
        const notif = addNotification({
          type: 'prediction',
          message: `${playerName} submitted predictions`,
          playerName,
        });
        onNotification(notif);
      }
    )
    .subscribe();
  channels.push(predChannel);

  // 3. Payment upgrades
  const paymentChannel = supabase
    .channel(`notif_payments_${leagueId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'payment_transactions',
        filter: `league_id=eq.${leagueId}`,
      },
      async (payload) => {
        const row = payload.new as { player_id?: string; status?: string; plan?: string };
        if (row.status !== 'success') return;
        if (row.player_id === currentPlayerId) return;
        let playerName = 'A player';
        if (row.player_id && UUID_REGEX.test(row.player_id)) {
          const { data } = await supabase
            .from('players')
            .select('name')
            .eq('id', row.player_id)
            .single();
          if (data?.name) playerName = data.name;
        }
        const plan = row.plan === 'fan-pass' ? 'Fan Pass' : 'Premium';
        const notif = addNotification({
          type: 'payment',
          message: `${playerName} upgraded to ${plan}`,
          playerName,
        });
        onNotification(notif);
      }
    )
    .subscribe();
  channels.push(paymentChannel);

  return () => {
    channels.forEach((ch) => supabase.removeChannel(ch));
  };
}
