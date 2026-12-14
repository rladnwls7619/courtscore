'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LobbyLink, type LobbyEntry, supabaseReady } from '@/lib/net';
import { sportOf } from '@/lib/sports';
import { recentRooms } from '@/lib/storage';
import type { RoomState } from '@/lib/types';
import InstallTip from '@/components/InstallTip';

export default function HomePage() {
  const router = useRouter();
  const [rooms, setRooms] = useState<LobbyEntry[]>([]);
  const [recents, setRecents] = useState<RoomState[]>([]);
  const [joined, setJoined] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [code, setCode] = useState('');
  const lobbyRef = useRef<LobbyLink | null>(null);

  useEffect(() => {
    const lobby = new LobbyLink((entries) => {
      setRooms(entries);
      setJoined(true);
    });
    lobby.connect();
    lobbyRef.current = lobby;
    const t = setTimeout(() => setJoined(true), 2500);
    return () => {
      clearTimeout(t);
      void lobby.leave();
    };
  }, []);

  useEffect(() => {
    setRecents(recentRooms(3));
  }, []);

  const goJoin = (c: string) => {
    const clean = c.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4) return;
    router.push(`/room/${clean}`);
  };

  return (
    <main className="safe-x safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-4 px-4 pt-3 pb-10">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#f97316] text-lg">🏀</div>
          <div>
            <div className="text-[15px] font-bold tracking-tight">코트스코어</div>
            <div className="text-[11px] text-[var(--muted)]">멀티 스포츠 실시간 전광판</div>
          </div>
        </div>
        <span className="pill px-2.5 py-1 text-[10px] font-semibold text-[var(--muted)]">BETA</span>
      </header>

      <section className="card relative overflow-hidden px-5 pt-5 pb-6">
        <div
          className="pointer-events-none absolute -right-10 -top-14 h-48 w-48 rounded-full opacity-40"
          style={{ background: 'radial-gradient(circle, rgba(249,115,22,0.55), transparent 65%)' }}
        />
        <p className="text-[12px] font-semibold tracking-wide text-[#f97316]">여러 폰 · 하나의 전광판</p>
        <h1 className="mt-1.5 text-[26px] leading-tight font-extrabold tracking-tight">
          코트에서 폰만 꺼내면
          <br />
          바로 점수판이 됩니다
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--muted)]">
          방 코드와 비밀번호로 연결하면 점수·타이머·쿼터가 모든 폰에 실시간으로 맞춰집니다.
          농구는 카메라로 골대를 보고 자동으로 2점을 올려 줍니다.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Link
            href="/create"
            className="tap flex h-[58px] items-center justify-center gap-2 rounded-2xl bg-[#f97316] text-[15px] font-bold text-[#1a0f00] glow"
          >
            <span className="text-lg">＋</span> 방 만들기
          </Link>
          <button
            onClick={() => setJoinOpen((v) => !v)}
            className="tap flex h-[58px] items-center justify-center gap-2 rounded-2xl border border-[var(--line)] bg-white/5 text-[15px] font-bold"
          >
            <span className="text-lg">🔑</span> 방 참여
          </button>
        </div>

        {joinOpen && (
          <div className="mt-3 rounded-2xl border border-[var(--line)] bg-black/25 p-3">
            <label className="text-[11px] font-semibold text-[var(--muted)]">방 코드 4자리</label>
            <div className="mt-1.5 flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
                inputMode="text"
                autoCapitalize="characters"
                placeholder="예: 7K2M"
                className="score-font h-12 flex-1 rounded-xl border border-[var(--line)] bg-[#0b1424] px-3 text-center text-[20px] tracking-[0.3em] outline-none focus:border-[#f97316]"
              />
              <button
                onClick={() => goJoin(code)}
                disabled={code.length < 4}
                className="tap h-12 rounded-xl bg-[#f97316] px-4 text-[14px] font-bold text-[#1a0f00] disabled:opacity-35"
              >
                입장
              </button>
            </div>
          </div>
        )}
      </section>

      {recents.some((r) => !rooms.some((x) => x.code === r.code)) && (
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-[13px] font-bold text-[var(--muted)]">이 폰에서 최근에 연 방</h2>
          <ul className="flex flex-col gap-2">
            {recents
              .filter((r) => !rooms.some((x) => x.code === r.code))
              .map((r) => {
                const sport = sportOf(r.sport);
                return (
                  <li key={r.code}>
                    <button
                      onClick={() => goJoin(r.code)}
                      className="tap card flex w-full items-center gap-3 px-3.5 py-3 text-left"
                    >
                      <span
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl"
                        style={{ background: sport.accentSoft, border: `1px solid ${sport.accent}44` }}
                      >
                        {sport.emoji}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-bold">{r.name}</span>
                        <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                          {sport.short} · 방 코드 {r.code} · {r.score[0]} : {r.score[1]}
                        </span>
                      </span>
                      <span className="pill shrink-0 px-2 py-1 text-[10px] font-semibold text-[#f97316]">이어하기</span>
                    </button>
                  </li>
                );
              })}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[13px] font-bold text-[var(--muted)]">
            지금 켜져 있는 방 {rooms.length > 0 && <span className="text-[#f97316]">{rooms.length}</span>}
          </h2>
          <span className="text-[11px] text-[var(--muted)]">
            {joined ? '실시간' : '불러오는 중…'}
          </span>
        </div>

        {rooms.length === 0 ? (
          <div className="card px-4 py-6 text-center">
            <p className="text-[13px] font-semibold">아직 켜져 있는 방이 없어요</p>
            <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">
              방을 만들면 이 목록에 나타납니다.
              <br />
              전광판 역할의 폰이 켜져 있는 동안 목록에 보여요.
              <br />
              점수판에서 🏠 홈을 누르면 그 방은 ‘최근에 연 방’에 남아 있어요.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {rooms.map((r) => {
              const sport = sportOf(r.sport);
              return (
                <li key={r.code}>
                  <button
                    onClick={() => goJoin(r.code)}
                    className="tap card flex w-full items-center gap-3 px-3.5 py-3 text-left"
                  >
                    <span
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl"
                      style={{ background: sport.accentSoft, border: `1px solid ${sport.accent}44` }}
                    >
                      {sport.emoji}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-bold">{r.name || '이름 없는 방'}</span>
                      <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                        {sport.short} · 방 코드 {r.code} · {r.devices}대 접속
                      </span>
                    </span>
                    <span className="pill px-2 py-1 text-[10px] font-semibold text-[#34d399]">
                      <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#34d399] align-middle live-dot" />
                      LIVE
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card px-4 py-4">
        <h2 className="text-[13px] font-bold">이렇게 써요</h2>
        <ol className="mt-3 flex flex-col gap-3">
          {[
            ['방 만들기', '종목·방 이름·비밀번호 4자리만 정하면 끝'],
            ['폰마다 역할 고르기', '전광판/컨트롤러 · 카메라 감지 · 벤치/관전'],
            ['같이 보기', '점수·타이머·쿼터가 모든 폰에 실시간 반영'],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#f97316]/15 text-[11px] font-bold text-[#f97316]">
                {i + 1}
              </span>
              <span>
                <span className="block text-[13px] font-semibold">{t}</span>
                <span className="block text-[12px] text-[var(--muted)]">{d}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <InstallTip />

      {!supabaseReady() && (
        <p className="px-1 text-[11px] leading-relaxed text-[#fca5a5]">
          실시간 서버 키가 설정되지 않아 방 연결이 동작하지 않습니다. (NEXT_PUBLIC_SUPABASE_URL/A N O N KEY)
        </p>
      )}

      <footer className="mt-auto pt-2 text-center text-[10px] text-[var(--muted)]">
        코트스코어 · 설치 없이 링크로 · 데이터는 경기 중에만 기기 사이로 오갑니다
      </footer>
    </main>
  );
}
