'use client';

import { useState } from 'react';
import type { Role } from '@/lib/types';
import { deviceLabel } from '@/lib/storage';

const ROLES: Array<{ key: Role; emoji: string; title: string; desc: string }> = [
  { key: 'control', emoji: '🎛️', title: '전광판 / 컨트롤러', desc: '점수·타이머·쿼터를 조작합니다' },
  { key: 'camera', emoji: '📷', title: '카메라 자동 감지', desc: '골대를 비추면 점수가 자동으로 (농구)' },
  { key: 'bench', emoji: '🪑', title: '벤치 / 관전', desc: '큰 전광판만 봅니다 (조작 없음)' },
];

export default function JoinGate({
  code,
  busy,
  error,
  onSubmit,
}: {
  code: string;
  busy: boolean;
  error: string | null;
  onSubmit: (password: string, role: Role, label: string) => void;
}) {
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('bench');
  const [label, setLabel] = useState(deviceLabel());

  return (
    <main className="safe-x safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-3.5 px-4 pt-4 pb-8">
      <div className="flex items-center gap-2">
        <a href="/" className="tap grid h-9 w-9 place-items-center rounded-xl border border-[var(--line)] bg-white/5">
          ‹
        </a>
        <div>
          <h1 className="text-[17px] font-extrabold tracking-tight">방 참여</h1>
          <p className="text-[11px] text-[var(--muted)]">비밀번호가 있는 방이면 입력해 주세요</p>
        </div>
      </div>

      <section className="card px-4 py-4">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold text-[var(--muted)]">방 코드</span>
          <span className="score-font pill px-3 py-1 text-[18px] tracking-[0.3em]">{code}</span>
        </div>
        <label className="mt-4 block text-[11px] font-semibold text-[var(--muted)]">비밀번호 (없는 방은 비워 두세요)</label>
        <input
          value={password}
          onChange={(e) => setPassword(e.target.value.replace(/\D/g, '').slice(0, 4))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (password.length===0 || password.length===4)) onSubmit(password, role, label);
          }}
          inputMode="numeric"
          type="tel"
          autoFocus
          placeholder="••••"
          className="score-font mt-1.5 h-14 w-full rounded-xl border border-[var(--line)] bg-[#0b1424] px-3.5 text-center text-[26px] tracking-[0.5em] outline-none focus:border-[#f97316]"
        />
      </section>

      <section className="card px-4 py-4">
        <h2 className="text-[12px] font-bold text-[var(--muted)]">이 폰의 역할</h2>
        <div className="mt-2 flex flex-col gap-2">
          {ROLES.map((r) => {
            const on = role === r.key;
            return (
              <button
                key={r.key}
                onClick={() => setRole(r.key)}
                className="tap flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left"
                style={{
                  borderColor: on ? '#f97316' : 'var(--line)',
                  background: on ? 'rgba(249,115,22,0.12)' : 'rgba(255,255,255,0.03)',
                }}
              >
                <span className="text-lg">{r.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-bold">{r.title}</span>
                  <span className="block text-[11px] text-[var(--muted)]">{r.desc}</span>
                </span>
                <span
                  className="grid h-5 w-5 place-items-center rounded-full border text-[10px]"
                  style={{ borderColor: on ? '#f97316' : 'var(--line)', color: '#f97316' }}
                >
                  {on ? '✓' : ''}
                </span>
              </button>
            );
          })}
        </div>
        <label className="mt-3 block text-[11px] font-semibold text-[var(--muted)]">이 기기 이름 (선택)</label>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value.slice(0, 12))}
          className="mt-1 h-10 w-full rounded-lg border border-[var(--line)] bg-[#0b1424] px-3 text-[13px] outline-none focus:border-[#f97316]"
        />
      </section>

      {error && (
        <div className="rounded-xl border border-[#ef4444]/40 bg-[#ef4444]/10 px-3.5 py-3 text-[12px] leading-relaxed text-[#fca5a5]">
          {error}
        </div>
      )}

      <button
        onClick={() => onSubmit(password, role, label)}
        disabled={(password.length!==0 && password.length!==4) || busy}
        className="tap flex h-[56px] w-full items-center justify-center rounded-2xl bg-[#f97316] text-[16px] font-extrabold text-[#1a0f00] disabled:opacity-35"
      >
        {busy ? '입장하는 중…' : '입장하기'}
      </button>
      <p className="text-center text-[11px] leading-relaxed text-[var(--muted)]">
        방을 만든 폰이 켜져 있어야 입장할 수 있습니다.
        <br />
        경기 중에는 화면이 꺼지지 않도록 자동으로 잡아 둡니다.
      </p>
    </main>
  );
}
