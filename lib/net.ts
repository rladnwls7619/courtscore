'use client';

import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { RoomState } from './types';
import type { Role } from './types';

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (!client) {
    client = createClient(url, key, {
      realtime: { params: { eventsPerSecond: 20 } },
      auth: { persistSession: false },
    });
  }
  return client;
}

export function supabaseReady(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export async function hashPass(code: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`courtscore:${code.toUpperCase()}:${password}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // 아주 오래된 브라우저용 단순 대체 (실제 확인은 서버가 아니라 기기끼리 하므로 참고용)
  let h = 0;
  for (const b of data) h = (h * 31 + b) | 0;
  return `legacy${h}`;
}

export function randomCode(len = 4): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

export type Peer = { id: string; role: Role; label: string; at: number };

export type RoomLinkHandlers = {
  onState: (state: RoomState) => void;
  onPeers: (peers: Peer[]) => void;
  onDenied: (reason: string) => void;
  onStatus: (status: 'connecting' | 'live' | 'offline') => void;
};

export type JoinResult = { ok: true; state: RoomState | null } | { ok: false; reason: string };

const JOIN_TIMEOUT_MS = 4000;

export class RoomLink {
  private channel: RealtimeChannel | null = null;
  private cid = Math.random().toString(36).slice(2, 10);
  private hash = '';
  private code = '';
  private role: Role = 'bench';
  private label = '';
  private handlers: RoomLinkHandlers;
  private peers = new Map<string, Peer>();
  private joinResolve: ((r: JoinResult) => void) | null = null;
  private best: RoomState | null = null;
  private tracked = false;

  constructor(code: string, handlers: RoomLinkHandlers) {
    this.code = code.toUpperCase();
    this.handlers = handlers;
  }

  get clientId(): string {
    return this.cid;
  }

  private channelName(): string {
    return `match-room-${this.code}`;
  }

  async connect(password: string, role: Role, label: string): Promise<JoinResult> {
    const sb = supabase();
    if (!sb) return { ok: false, reason: 'offline' };
    this.hash = await hashPass(this.code, password);
    this.role = role;
    this.label = label;
    this.handlers.onStatus('connecting');

    return new Promise<JoinResult>((resolve) => {
      let settled = false;
      const finish = (r: JoinResult) => {
        if (settled) return;
        settled = true;
        resolve(r);
      };
      this.joinResolve = finish;

      const ch = sb.channel(this.channelName(), {
        config: { broadcast: { self: false }, presence: { key: this.cid } },
      });
      this.channel = ch;

      ch.on('broadcast', { event: 'state' }, ({ payload }) => {
        const st = payload?.state as RoomState | undefined;
        if (!st) return;
        if (this.isNewer(st)) {
          this.best = st;
          this.handlers.onState(st);
        }
      });
      ch.on('broadcast', { event: 'welcome' }, ({ payload }) => {
        const st = payload?.state as RoomState | undefined;
        if (st && this.isNewer(st)) {
          this.best = st;
          this.handlers.onState(st);
        }
        finish({ ok: true, state: this.best });
      });
      ch.on('broadcast', { event: 'deny' }, ({ payload }) => {
        if (payload?.to && payload.to !== this.cid) return;
        finish({ ok: false, reason: payload?.reason === 'wrong_password' ? 'wrong_password' : 'no_room' });
      });
      ch.on('broadcast', { event: 'join-request' }, ({ payload }) => {
        if (!payload || payload.from === this.cid) return;
        if (payload.hash === this.hash) {
          this.send('welcome', { to: payload.from, state: this.best });
        } else if (this.role === 'control' || this.role === 'camera') {
          // 방에 있는 기기 중 하나가 틀린 비밀번호를 알려 줍니다.
          this.send('deny', { to: payload.from, reason: 'wrong_password' });
        }
      });
      ch.on('broadcast', { event: 'sync-request' }, ({ payload }) => {
        if (!payload || payload.from === this.cid) return;
        if (payload.hash === this.hash && this.best) {
          this.send('state-dm', { to: payload.from, state: this.best });
        }
      });
      ch.on('broadcast', { event: 'state-dm' }, ({ payload }) => {
        if (!payload || payload.to !== this.cid) return;
        const st = payload.state as RoomState | undefined;
        if (st && this.handlers) {
          if (this.isNewer(st)) {
            this.best = st;
            this.handlers.onState(st);
          }
        }
      });
      ch.on('presence', { event: 'sync' }, () => {
        const raw = ch.presenceState() as Record<string, Array<Record<string, unknown>>>;
        this.peers.clear();
        Object.entries(raw).forEach(([key, metas]) => {
          const m = metas?.[0] ?? {};
          this.peers.set(key, {
            id: key,
            role: (m.role as Role) ?? 'bench',
            label: (m.label as string) ?? '',
            at: (m.at as number) ?? 0,
          });
        });
        this.handlers.onPeers(Array.from(this.peers.values()));
      });

      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          this.handlers.onStatus('live');
          void this.track();
          this.send('join-request', { from: this.cid, hash: this.hash });
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          this.handlers.onStatus('offline');
        }
      });

      setTimeout(() => finish({ ok: false, reason: 'no_host' }), JOIN_TIMEOUT_MS);
    });
  }

  private async track() {
    if (!this.channel) return;
    try {
      await this.channel.track({ role: this.role, label: this.label, at: Date.now() });
      this.tracked = true;
    } catch {
      /* 무시 */
    }
  }

  async setRole(role: Role, label?: string) {
    this.role = role;
    if (label) this.label = label;
    await this.track();
  }

  private isNewer(st: RoomState): boolean {
    if (!this.best) return true;
    if (st.rev > this.best.rev) return true;
    if (st.rev === this.best.rev && st.updatedAt > this.best.updatedAt) return true;
    return false;
  }

  send(event: string, payload: Record<string, unknown>) {
    if (!this.channel) return;
    void this.channel.send({ type: 'broadcast', event, payload });
  }

  publish(state: RoomState) {
    this.best = state;
    this.send('state', { state });
  }

  async leave() {
    if (!this.channel) return;
    try {
      if (this.tracked) await this.channel.untrack();
      await this.channel.unsubscribe();
    } catch {
      /* 무시 */
    }
    this.channel = null;
  }
}

/* ------------------------------ 로비 (활성 방 목록) ------------------------------ */

export type LobbyEntry = {
  code: string;
  name: string;
  sport: string;
  rev: number;
  devices: number;
  at: number;
};

export class LobbyLink {
  private channel: RealtimeChannel | null = null;
  private cid = Math.random().toString(36).slice(2, 10);
  private onChange: (entries: LobbyEntry[]) => void;
  private entry: Omit<LobbyEntry, 'devices'> | null = null;

  constructor(onChange: (entries: LobbyEntry[]) => void) {
    this.onChange = onChange;
  }

  connect() {
    const sb = supabase();
    if (!sb) return;
    const ch = sb.channel('match-lobby', { config: { presence: { key: this.cid } } });
    this.channel = ch;
    ch.on('presence', { event: 'sync' }, () => {
      const raw = ch.presenceState() as Record<string, Array<Record<string, unknown>>>;
      const grouped = new Map<string, LobbyEntry>();
      Object.values(raw).forEach((metas) => {
        (metas ?? []).forEach((m) => {
          const code = String(m.code ?? '');
          if (!code) return;
          const cur = grouped.get(code);
          if (cur) {
            cur.devices += 1;
            if (Number(m.at ?? 0) > cur.at) {
              cur.at = Number(m.at ?? 0);
              cur.rev = Number(m.rev ?? 0);
            }
          } else {
            grouped.set(code, {
              code,
              name: String(m.name ?? ''),
              sport: String(m.sport ?? 'free'),
              rev: Number(m.rev ?? 0),
              devices: 1,
              at: Number(m.at ?? 0),
            });
          }
        });
      });
      this.onChange(Array.from(grouped.values()).sort((a, b) => b.at - a.at));
    });
    ch.subscribe(async (status) => {
      if (status === 'SUBSCRIBED' && this.entry) {
        try {
          await ch.track(this.entry);
        } catch {
          /* 무시 */
        }
      }
    });
  }

  async publish(entry: Omit<LobbyEntry, 'devices'>) {
    this.entry = entry;
    if (!this.channel) return;
    try {
      await this.channel.track(entry);
    } catch {
      /* 무시 */
    }
  }

  async leave() {
    if (!this.channel) return;
    try {
      await this.channel.untrack();
      await this.channel.unsubscribe();
    } catch {
      /* 무시 */
    }
    this.channel = null;
  }
}
