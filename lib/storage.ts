'use client';

import type { Role, RoomState } from './types';

const CRED_KEY = 'courtscore:cred:';

export type Credential = { code: string; password: string; role: Role; label: string; host: boolean };

/** 탭마다 따로 보관 (같은 브라우저에서 두 폰을 흉내 낼 때도 서로 섞이지 않게) */
export function saveCredential(c: Credential) {
  try {
    sessionStorage.setItem(CRED_KEY + c.code.toUpperCase(), JSON.stringify(c));
  } catch {
    /* 무시 */
  }
}

export function loadCredential(code: string): Credential | null {
  try {
    const raw = sessionStorage.getItem(CRED_KEY + code.toUpperCase());
    if (!raw) return null;
    return JSON.parse(raw) as Credential;
  } catch {
    return null;
  }
}

export function clearCredential(code: string) {
  try {
    sessionStorage.removeItem(CRED_KEY + code.toUpperCase());
  } catch {
    /* 무시 */
  }
}

export function saveSnapshot(state: RoomState) {
  try {
    localStorage.setItem(`courtscore:state:${state.code}`, JSON.stringify(state));
  } catch {
    /* 무시 */
  }
}

export function loadSnapshot(code: string): RoomState | null {
  try {
    const raw = localStorage.getItem(`courtscore:state:${code.toUpperCase()}`);
    if (!raw) return null;
    return JSON.parse(raw) as RoomState;
  } catch {
    return null;
  }
}

/** 이 폰(브라우저)에서 최근에 열었던 방들 — 홈에서 바로 다시 들어갈 수 있게 */
export function recentRooms(max = 3): RoomState[] {
  try {
    const out: RoomState[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('courtscore:state:')) continue;
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const s = JSON.parse(raw) as RoomState;
      if (s && typeof s.code === 'string' && s.teams?.length === 2) out.push(s);
    }
    out.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
    return out.slice(0, max);
  } catch {
    return [];
  }
}

export function deviceLabel(): string {
  try {
    const ua = navigator.userAgent;
    if (/iPhone/i.test(ua)) return '아이폰';
    if (/iPad/i.test(ua)) return '아이패드';
    if (/Android/i.test(ua)) return '안드로이드';
    return '브라우저';
  } catch {
    return '기기';
  }
}
