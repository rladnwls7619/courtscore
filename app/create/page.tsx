'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { SPORT_LIST, SPORTS, type SportKey } from '@/lib/sports';
import { createState, DEFAULT_TEAMS } from '@/lib/game';
import { randomCode, supabaseReady } from '@/lib/net';
import { deviceLabel, saveCredential, saveSnapshot } from '@/lib/storage';

const TEAM_PRESETS: Array<{ label: string; a: { name: string; color: string }; b: { name: string; color: string } }> = [
  { label: '화이트 vs 블랙', a: { name: '화이트', color: '#F8FAFC' }, b: { name: '블랙', color: '#1F2937' } },
  { label: '블루 vs 레드', a: { name: '블루', color: '#3B82F6' }, b: { name: '레드', color: '#EF4444' } },
  { label: '옐로 vs 그린', a: { name: '옐로', color: '#FACC15' }, b: { name: '그린', color: '#22C55E' } },
  { label: '퍼플 vs 골드', a: { name: '퍼플', color: '#A78BFA' }, b: { name: '골드', color: '#F59E0B' } },
];

export default function CreatePage() {
  const router = useRouter();
  const [sport, setSport] = useState<SportKey>('basketball');
  const [name, setName] = useState('');
  const [code, setCode] = useState(() => randomCode(6));
  const [manualCode, setManualCode] = useState(false);
  const [password, setPassword] = useState('');
  const [teams, setTeams] = useState<[typeof DEFAULT_TEAMS[0], typeof DEFAULT_TEAMS[1]]>([
    { ...DEFAULT_TEAMS[0] },
    { ...DEFAULT_TEAMS[1] },
  ]);
  const [periods, setPeriods] = useState(SPORTS.basketball.periods);
  const [minutes, setMinutes] = useState(SPORTS.basketball.periodMs / 60000);
  const [breakMinutes, setBreakMinutes] = useState(SPORTS.basketball.breakMs / 60000);
  const [useTimer, setUseTimer] = useState(SPORTS.basketball.useTimer);
  const [target, setTarget] = useState(SPORTS.basketball.target ?? 21);
  const [setsToWin, setSetsToWin] = useState(SPORTS.basketball.setsToWin ?? 2);
  const [busy, setBusy] = useState(false);

  const def = SPORTS[sport];

  const pickSport = (key: SportKey) => {
    const d = SPORTS[key];
    setSport(key);
    setPeriods(d.periods);
    setMinutes(d.periodMs / 60000);
    setBreakMinutes(d.breakMs / 60000);
    setUseTimer(d.useTimer);
    setTarget(d.target ?? 21);
    setSetsToWin(d.setsToWin ?? 2);
  };

  const valid = useMemo(
    () => /^[A-Z0-9]{4,8}$/.test(code) && (password.length===0 || /^\d{4}$/.test(password)) && teams[0].color!==teams[1].color,
    [code, password, teams]
  );

  const create = () => {
    if (!valid || busy) return;
    setBusy(true);
    const state = createState({
      code,
      name: name.trim() || '우리 코트',
      sport,
      teams,
      periods,
      periodMs: Math.round(minutes * 60000),
      breakMs: Math.round(breakMinutes * 60000),
      useTimer,
      target: def.setSport ? target : undefined,
      setsToWin: def.setSport ? setsToWin : undefined,
      cap: def.cap,
      lastSetTarget: sport === 'volleyball' ? 15 : undefined,
    });
    state.by = deviceLabel();
    saveSnapshot(state);
    saveCredential({ code, password, role: 'control', label: deviceLabel(), host: true });
    router.push(`/room/${code}`);
  };

  return (
    <main className="safe-x safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-3.5 px-4 pt-3 pb-28">
      <header className="flex items-center gap-2">
        <Link href="/" className="tap grid h-9 w-9 place-items-center rounded-xl border border-[var(--line)] bg-white/5">
          ‹
        </Link>
        <div>
          <h1 className="text-[17px] font-extrabold tracking-tight">방 만들기</h1>
          <p className="text-[11px] text-[var(--muted)]">종목과 비밀번호만 정하면 바로 시작</p>
        </div>
      </header>

      <section className="card px-4 py-4">
        <h2 className="text-[12px] font-bold text-[var(--muted)]">1 · 종목</h2>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {SPORT_LIST.map((s) => {
            const on = s.key === sport;
            return (
              <button
                key={s.key}
                onClick={() => pickSport(s.key)}
                className="tap flex h-[74px] flex-col items-center justify-center gap-1 rounded-2xl border text-center"
                style={{
                  borderColor: on ? s.accent : 'var(--line)',
                  background: on ? s.accentSoft : 'rgba(255,255,255,0.03)',
                }}
              >
                <span className="text-xl">{s.emoji}</span>
                <span className="text-[11px] font-bold leading-tight" style={{ color: on ? s.accent : undefined }}>
                  {s.name}
                </span>
              </button>
            );
          })}
        </div>
        {def.camera && (
          <p className="mt-2 text-[11px] text-[var(--muted)]">🏀 농구는 카메라로 골대를 보고 자동 득점도 됩니다.</p>
        )}
      </section>

      <section className="card px-4 py-4">
        <h2 className="text-[12px] font-bold text-[var(--muted)]">2 · 방 이름과 코드</h2>
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 24))}
          placeholder="부천체육관 1코트"
          className="mt-2.5 h-12 w-full rounded-xl border border-[var(--line)] bg-[#0b1424] px-3.5 text-[15px] outline-none focus:border-[#f97316]"
        />
        <div className="mt-2.5 flex items-center gap-2">
          <div className="score-font flex h-12 flex-1 items-center justify-center rounded-xl border border-[var(--line)] bg-[#0b1424] text-[22px] tracking-[0.35em]">
            {code || '····'}
          </div>
          <button
            onClick={() => setCode(randomCode(6))}
            className="tap h-12 rounded-xl border border-[var(--line)] bg-white/5 px-3 text-[12px] font-semibold"
          >
            🎲 새 코드
          </button>
          <button
            onClick={() => setManualCode((v) => !v)}
            className="tap h-12 rounded-xl border border-[var(--line)] bg-white/5 px-3 text-[12px] font-semibold"
          >
            {manualCode ? '자동' : '직접'}
          </button>
        </div>
        {manualCode && (
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
            placeholder="직접 입력 (영문/숫자 4~6자)"
            className="score-font mt-2 h-12 w-full rounded-xl border border-[var(--line)] bg-[#0b1424] px-3.5 text-center text-[18px] tracking-[0.25em] outline-none focus:border-[#f97316]"
          />
        )}
        <div className="mt-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[12px] font-bold text-[var(--muted)]">입장 비밀번호 (선택, 4자리)</h3>
            <span className="text-[11px] text-[var(--muted)]">{password.length}/4</span>
          </div>
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            type="tel"
            placeholder="••••"
            className="score-font mt-1.5 h-14 w-full rounded-xl border border-[var(--line)] bg-[#0b1424] px-3.5 text-center text-[26px] tracking-[0.5em] outline-none focus:border-[#f97316]"
          />
          <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--muted)]">
            비워 두면 코드만으로 입장할 수 있어요. 비밀번호를 정하면 함께 경기하는 사람에게만 알려 주세요.
          </p>
        </div>
      </section>

      <section className="card px-4 py-4">
        <h2 className="text-[12px] font-bold text-[var(--muted)]">3 · 팀</h2>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {TEAM_PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => setTeams([{ ...p.a }, { ...p.b }])}
              className="tap pill px-3 py-1.5 text-[11px] font-semibold text-[var(--muted)]"
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {([0, 1] as const).map((i) => (
            <div key={i} className="rounded-xl border border-[var(--line)] bg-black/20 p-2.5">
              <div className="flex items-center gap-2">
                <span className="h-5 w-5 rounded-full border border-white/25" style={{ background: teams[i].color }} />
                <span className="text-[11px] font-semibold text-[var(--muted)]">팀 {i === 0 ? 'A' : 'B'}</span>
              </div>
              <input
                value={teams[i].name}
                onChange={(e) => {
                  const next: [typeof teams[0], typeof teams[1]] = [{ ...teams[0] }, { ...teams[1] }];
                  next[i].name = e.target.value.slice(0, 10);
                  setTeams(next);
                }}
                className="mt-2 h-10 w-full rounded-lg border border-[var(--line)] bg-[#0b1424] px-2.5 text-[14px] font-semibold outline-none focus:border-[#f97316]"
              />
              <div className="mt-2 flex gap-1.5">
                {['#F8FAFC', '#1F2937', '#EF4444', '#3B82F6', '#22C55E', '#FACC15', '#A78BFA'].map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      const next: [typeof teams[0], typeof teams[1]] = [{ ...teams[0] }, { ...teams[1] }];
                      next[i].color = c;
                      setTeams(next);
                    }}
                    className="tap h-5 w-5 rounded-full border"
                    style={{
                      background: c,
                      borderColor: teams[i].color === c ? '#f97316' : 'rgba(255,255,255,0.25)',
                      outline: teams[i].color === c ? '2px solid rgba(249,115,22,0.35)' : 'none',
                    }}
                    aria-label={`${i === 0 ? 'A' : 'B'}팀 색 ${c}`}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card px-4 py-4">
        <h2 className="text-[12px] font-bold text-[var(--muted)]">4 · 경기 규칙</h2>
        {def.setSport ? (
          <>
            <div className="mt-2.5">
              <p className="text-[12px] font-semibold">세트 목표 점수</p>
              <div className="mt-1.5 flex gap-1.5">
                {[11, 15, 21, 25].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTarget(t)}
                    className="tap flex h-10 flex-1 items-center justify-center rounded-xl border text-[13px] font-bold"
                    style={{
                      borderColor: target === t ? def.accent : 'var(--line)',
                      background: target === t ? def.accentSoft : 'rgba(255,255,255,0.03)',
                      color: target === t ? def.accent : undefined,
                    }}
                  >
                    {t}점
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3">
              <p className="text-[12px] font-semibold">경기 방식</p>
              <div className="mt-1.5 flex gap-1.5">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    onClick={() => setSetsToWin(n)}
                    className="tap flex h-10 flex-1 items-center justify-center rounded-xl border text-[12px] font-bold"
                    style={{
                      borderColor: setsToWin === n ? def.accent : 'var(--line)',
                      background: setsToWin === n ? def.accentSoft : 'rgba(255,255,255,0.03)',
                      color: setsToWin === n ? def.accent : undefined,
                    }}
                  >
                    {n * 2 - 1}세트 {n}선승
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <label className="block">
              <span className="text-[11px] text-[var(--muted)]">쿼터 수</span>
              <input
                type="number"
                min={1}
                max={6}
                value={periods}
                onChange={(e) => setPeriods(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
                className="score-font mt-1 h-11 w-full rounded-xl border border-[var(--line)] bg-[#0b1424] px-2 text-center text-[16px] outline-none focus:border-[#f97316]"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-[var(--muted)]">쿼터 시간(분)</span>
              <input
                type="number"
                min={1}
                max={90}
                value={minutes}
                onChange={(e) => setMinutes(Math.max(1, Math.min(90, Number(e.target.value) || 1)))}
                className="score-font mt-1 h-11 w-full rounded-xl border border-[var(--line)] bg-[#0b1424] px-2 text-center text-[16px] outline-none focus:border-[#f97316]"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-[var(--muted)]">휴식(분)</span>
              <input
                type="number"
                min={0}
                max={30}
                value={breakMinutes}
                onChange={(e) => setBreakMinutes(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
                className="score-font mt-1 h-11 w-full rounded-xl border border-[var(--line)] bg-[#0b1424] px-2 text-center text-[16px] outline-none focus:border-[#f97316]"
              />
            </label>
          </div>
        )}
        <button
          onClick={() => setUseTimer((v) => !v)}
          className="tap mt-3 flex w-full items-center justify-between rounded-xl border border-[var(--line)] bg-black/20 px-3 py-2.5"
        >
          <span className="text-[12px] font-semibold">타이머 사용</span>
          <span
            className="relative h-6 w-11 rounded-full transition"
            style={{ background: useTimer ? def.accent : 'rgba(148,163,184,0.35)' }}
          >
            <span
              className="absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all"
              style={{ left: useTimer ? 22 : 2 }}
            />
          </span>
        </button>
      </section>

      {!supabaseReady() && (
        <p className="px-1 text-[11px] text-[#fca5a5]">실시간 키가 없어 방 연결이 되지 않습니다.</p>
      )}

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] bg-[#070d18]/95 px-4 pt-3 backdrop-blur">
        <div className="mx-auto w-full max-w-[480px]">
          <button
            onClick={create}
            disabled={!valid || busy}
            className="tap flex h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#f97316] text-[16px] font-extrabold text-[#1a0f00] disabled:opacity-35"
          >
            {busy ? '만드는 중…' : `${def.emoji} 방 만들고 전광판 열기`}
          </button>
          {!valid && (
            <p className="mt-1.5 text-center text-[11px] text-[var(--muted)]">
              방 코드를 확인해 주세요. 비밀번호는 비우거나 4자리로 입력해 주세요. 두 팀 색상은 다르게 골라 주세요.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
