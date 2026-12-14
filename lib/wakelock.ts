'use client';

type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: string, cb: () => void) => void;
};

let sentinel: WakeLockSentinelLike | null = null;

export function wakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

export async function requestWakeLock(): Promise<boolean> {
  if (!wakeLockSupported()) return false;
  try {
    const nav = navigator as Navigator & {
      wakeLock: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (sentinel && !sentinel.released) return true;
    sentinel = await nav.wakeLock.request('screen');
    sentinel.addEventListener('release', () => {
      sentinel = null;
    });
    return true;
  } catch {
    return false;
  }
}

export async function releaseWakeLock() {
  try {
    if (sentinel && !sentinel.released) await sentinel.release();
  } catch {
    /* 무시 */
  }
  sentinel = null;
}

export function keepAwakeWhileVisible() {
  if (typeof document === 'undefined') return () => {};
  const onVis = () => {
    if (document.visibilityState === 'visible') void requestWakeLock();
  };
  document.addEventListener('visibilitychange', onVis);
  void requestWakeLock();
  return () => {
    document.removeEventListener('visibilitychange', onVis);
    void releaseWakeLock();
  };
}
