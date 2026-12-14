'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ScoreCard from './ScoreCard';
import CameraView from './CameraView';
import JoinGate from './JoinGate';
import { LobbyLink, RoomLink, type Peer } from '@/lib/net';
import { sportOf } from '@/lib/sports';
import type { Credential } from '@/lib/storage';
import {
  clearCredential,
  deviceLabel,
  loadCredential,
  loadSnapshot,
  saveCredential,
  saveSnapshot,
} from '@/lib/storage';
import {
  adjustTimer,
  applyFoul,
  applyScore,
  applyTimeout,
  formatClock,
  nextPeriod,
  pauseTimer,
  periodText,
  phaseLabel,
  remainingOf,
  resetTimer,
  startBreak,
  startTimer,
  undoLast,
} from '@/lib/game';
import type { Role, RoomState } from '@/lib/types';
import { playBuzzer, playScore, playTap, primeAudio } from '@/lib/sound';
import { keepAwakeWhileVisible } from '@/lib/wakelock';

const ERR: Record<string, string> = {
  wrong_password: '비밀번호가 맞지 않습니다. 방 만든 사람에게 다시 확인해 주세요.',
  no_host: '지금 이 방에 접속한 기기가 없어요. 방을 만든 폰(전광판)이 켜져 있어야 입장할 수 있습니다.',
  no_room: '그런 방을 찾을 수 없습니다.',
  offline: '실시간 연결이 준비되지 않았습니다.',
};

export default function RoomClient({ code }: { code: string }) {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [cred, setCred] = useState<Credential | null>(null);
  const [state, setState] = useState<RoomState | null>(null);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'offline'>('idle');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [sound, setSound] = useState(true);
  const [flash, setFlash] = useState<[boolean, boolean]>([false, false]);
  const [menu, setMenu] = useState(false);
  const [view, setView] = useState<'board' | 'camera'>('board');
  const [showHelp, setShowHelp] = useState(false);
  const [linkGen, setLinkGen] = useState(0);
  const [copied, setCopied] = useState(false);
  const activeKeyRef = useRef<string | null>(null);
  // 역할(role)만 바꿀 때는 연결을 끊었다 다시 붙지 않도록 신원 키로만 의존한다
  const credKey = cred ? `${cred.code}|${cred.password}` : '';

  const stateRef = useRef<RoomState | null>(null);
  const linkRef = useRef<RoomLink | null>(null);
  const lobbyRef = useRef<LobbyLink | null>(null);
  const soundRef = useRef(true);
  const buzzerRef = useRef('');
  const flashTimers = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  soundRef.current = sound;

  const applyState = useCallback((next: RoomState) => {
    const cur = stateRef.current;
    if (cur && (next.rev < cur.rev || (next.rev === cur.rev && next.updatedAt < cur.updatedAt))) return;
    const prevScore: [number, number] = cur ? [...cur.score] : [0, 0];
    stateRef.current = next;
    setState(next);
    saveSnapshot(next);

    const nextFlash: [boolean, boolean] = [
      next.score[0] !== prevScore[0],
      next.score[1] !== prevScore[1],
    ];
    if (nextFlash[0] || nextFlash[1]) {
      setFlash(nextFlash);
      flashTimers.current.forEach(clearTimeout);
      flashTimers.current.push(setTimeout(() => setFlash([false, false]), 700));
    }
    if (cur && next.lastEvent && next.lastEvent.points > 0 && soundRef.current) playScore();
  }, []);

  /* ---------- 처음 마운트: 저장된 입장 정보/상태 복구 ---------- */
  useEffect(() => {
    const c = loadCredential(code);
    const snap = loadSnapshot(code);
    if (snap && snap.code === code.toUpperCase()) {
      stateRef.current = snap;
      setState(snap);
    }
    if (c) setCred(c);
    setHydrated(true);
  }, [code]);

  const handleJoin = useCallback(
    async (password: string, role: Role, label: string) => {
      setBusy(true);
      setJoinError(null);
      const c: Credential = { code, password, role, label: label || deviceLabel(), host: false };
      const link = new RoomLink(code, {
        onState: applyState,
        onPeers: setPeers,
        onDenied: () => undefined,
        onStatus: setStatus,
      });
      linkRef.current = link;
      const res = await link.connect(c.password, c.role, c.label);
      setBusy(false);
      if (res.ok) {
        saveCredential(c);
        activeKeyRef.current = `${c.code}|${c.password}`;
        setCred(c);
        if (res.state) applyState(res.state);
        primeAudio();
      } else {
        // 방에 남은 기기가 없어도, 이 폰에 저장된 점수판이 있으면 그대로 이어 쓴다
        // (점수판에서 홈으로 나갔다가 다시 들어올 때 경기가 사라지지 않게)
        const snap = loadSnapshot(code);
        if (res.reason === 'no_host' && snap && snap.code === code.toUpperCase()) {
          saveCredential(c);
          activeKeyRef.current = `${c.code}|${c.password}`;
          setCred(c);
          stateRef.current = snap;
          setState(snap);
          primeAudio();
          return;
        }
        void link.leave();
        linkRef.current = null;
        setJoinError(ERR[res.reason] ?? '입장하지 못했습니다.');
      }
    },
    [applyState, code]
  );

  /* ---------- 방 연결(처음 입장·재연결) ---------- */
  useEffect(() => {
    if (!hydrated || !cred) return;
    const key = `${cred.code}|${cred.password}`;
    if (activeKeyRef.current === key && linkRef.current) return;
    activeKeyRef.current = key;

    const link = new RoomLink(code, {
      onState: applyState,
      onPeers: setPeers,
      onDenied: () => undefined,
      onStatus: setStatus,
    });
    linkRef.current = link;
    let cancelled = false;
    void link.connect(cred.password, cred.role, cred.label).then((res) => {
      if (cancelled) return;
      if (res.ok && res.state) applyState(res.state);
      if (!res.ok && !stateRef.current) setJoinError(ERR[res.reason] ?? '다시 연결하지 못했습니다.');
    });
    return () => {
      cancelled = true;
      if (linkRef.current === link) linkRef.current = null;
      activeKeyRef.current = null;
      void link.leave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, credKey, code, applyState, linkGen]);

  /* ---------- 연결이 끊기면 잠시 뒤 스스로 다시 붙는다 ---------- */
  useEffect(() => {
    if (status !== 'offline' || !credKey) return;
    const t = setTimeout(() => setLinkGen((g) => g + 1), 4000);
    return () => clearTimeout(t);
  }, [status, credKey]);

  /* ---------- 로비(최근 방 목록)에 이 방 알리기 ---------- */
  useEffect(() => {
    if (!hydrated || !cred) return;
    const lobby = new LobbyLink(() => undefined);
    lobby.connect();
    lobbyRef.current = lobby;
    return () => {
      void lobby.leave();
      lobbyRef.current = null;
    };
  }, [hydrated, credKey]);

  useEffect(() => {
    const st = state;
    const lobby = lobbyRef.current;
    if (!st || !lobby) return;
    const t = setTimeout(() => {
      void lobby.publish({
        code: st.code,
        name: st.name,
        sport: st.sport,
        rev: st.rev,
        at: Date.now(),
      });
    }, 600);
    return () => clearTimeout(t);
  }, [state]);

  /* ---------- 화면 꺼짐 방지 + 시계 ---------- */
  useEffect(() => {
    const stop = keepAwakeWhileVisible();
    return () => stop();
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  /* ---------- 타이머 종료 부저 ---------- */
  useEffect(() => {
    const st = stateRef.current;
    if (!st || !st.timer.useTimer) return;
    const remaining = remainingOf(st, now);
    const key = `${st.code}:${st.period}:${st.phase}:${st.timer.endsAt ?? 0}`;
    if (st.timer.running && remaining <= 0 && buzzerRef.current !== key) {
      buzzerRef.current = key;
      if (soundRef.current) playBuzzer();
    }
  }, [now]);

  const commit = useCallback(
    (fn: (s: RoomState) => RoomState) => {
      const cur = stateRef.current;
      const c = cred;
      if (!cur || !c) return;
      // 컨트롤러와 카메라 모드 모두 전광판에서 바로 점수·시간을 고칠 수 있다 (벤치/관전만 읽기 전용)
      if (c.role !== 'control' && c.role !== 'camera') return;
      const next = fn(cur);
      if (!next || next === cur) return;
      next.by = c.label;
      applyState(next);
      linkRef.current?.publish(next);
      if (next.lastEvent && next.lastEvent.points > 0) playScore();
      else playTap();
    },
    [applyState, cred]
  );

  const onAutoScore = useCallback(
    (team: 0 | 1, points: number) => {
      const cur = stateRef.current;
      const c = cred;
      if (!cur || !c || c.role !== 'camera') return;
      const next = applyScore(cur, team, points, c.label);
      next.by = c.label;
      applyState(next);
      linkRef.current?.publish(next);
    },
    [applyState, cred]
  );

  const switchRole = useCallback(
    async (role: Role) => {
      if (!cred) return;
      const next = { ...cred, role };
      saveCredential(next);
      setCred(next);
      await linkRef.current?.setRole(role, cred.label);
      setMenu(false);
      if (role !== 'camera') setView('board');
    },
    [cred]
  );

  const leave = useCallback(async () => {
    await linkRef.current?.leave();
    await lobbyRef.current?.leave();
    clearCredential(code);
    router.push('/');
  }, [code, router]);

  // 홈(방 현황)으로 나가기 — 입장 정보는 남겨 두어 “최근에 연 방”에서 바로 돌아올 수 있게 한다
  const goHome = useCallback(async () => {
    await linkRef.current?.leave();
    await lobbyRef.current?.leave();
    setMenu(false);
    router.push('/');
  }, [router]);

  // ?view=camera 로 열면 카메라 역할일 때 바로 카메라 화면으로
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!cred) return;
    const v = new URLSearchParams(window.location.search).get('view');
    if (v === 'camera' && cred.role === 'camera') setView('camera');
  }, [cred]);

  const remaining = state ? remainingOf(state, now) : 0;
  const sport = state ? sportOf(state.sport) : null;
  const canEdit = cred?.role === 'control' || cred?.role === 'camera';
  const others = peers.filter((p) => p.role !== 'bench').length;

  const peersText = useMemo(() => {
    if (status === 'live') return `${peers.length}대 연결`;
    if (status === 'connecting') return '연결 중…';
    return '연결 끊김';
  }, [peers.length, status]);

  if (!hydrated) {
    return <div className="grid min-h-dvh place-items-center text-[12px] text-[var(--muted)]">불러오는 중…</div>;
  }

  if (!cred) {
    return <JoinGate code={code} busy={busy} error={joinError} onSubmit={handleJoin} />;
  }

  if (!state) {
    return (
      <main className="safe-x safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-[480px] flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="text-3xl">📡</div>
        <p className="text-[14px] font-bold">{joinError ? '방에 연결하지 못했어요' : '전광판을 불러오는 중…'}</p>
        {joinError && <p className="text-[12px] leading-relaxed text-[var(--muted)]">{joinError}</p>}
        <div className="mt-2 flex gap-2">
          <Link href="/" className="tap rounded-xl border border-[var(--line)] bg-white/5 px-4 py-2.5 text-[12px] font-semibold">
            홈으로
          </Link>
          <button
            onClick={() => {
              setJoinError(null);
              setCred(null);
            }}
            className="tap rounded-xl bg-[#f97316] px-4 py-2.5 text-[12px] font-bold text-[#1a0f00]"
          >
            비밀번호 다시 입력
          </button>
        </div>
      </main>
    );
  }

  const def = sportOf(state.sport);
  const isSet = state.config.setSport;
  const showCamera = cred.role === 'camera' && view === 'camera';

  return (
    <main className="safe-x safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-[520px] flex-col gap-2.5 px-3 pb-4 pt-2">
      {/* 헤더 */}
      <header className="flex items-center gap-2">
        {/* 홈(방 현황)으로 한 번에 나가기 — 방 정보는 기기에 남아 있어 다시 들어올 수 있다 */}
        <button
          onClick={() => void goHome()}
          aria-label="홈으로 (방 현황)"
          className="tap flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[var(--line)] bg-white/5 px-2 text-[11px] font-extrabold text-[var(--ink)]"
        >
          <span className="text-[13px] leading-none">🏠</span>
          홈
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[13px]">{def.emoji}</span>
            <h1 className="truncate text-[14px] font-extrabold">{state.name}</h1>
            <span className="score-font pill shrink-0 px-1.5 py-0.5 text-[10px] tracking-[0.15em]">{state.code}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[var(--muted)]">
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${status === 'live' ? 'bg-[#34d399] live-dot' : status === 'connecting' ? 'bg-[#fbbf24]' : 'bg-[#ef4444]'}`}
            />
            {peersText}
            {others > 0 && <span>· 조작 {others}대</span>}
            <span>· {cred.role === 'control' ? '컨트롤러' : cred.role === 'camera' ? '카메라' : '관전'}</span>
          </div>
        </div>
        <button
          onClick={() => {
            primeAudio();
            setSound((v) => !v);
          }}
          className="tap grid h-9 w-9 place-items-center rounded-xl border border-[var(--line)] bg-white/5 text-[14px]"
          aria-label="소리"
        >
          {sound ? '🔊' : '🔇'}
        </button>
        <button
          onClick={() => setMenu((v) => !v)}
          className="tap grid h-9 w-9 place-items-center rounded-xl border border-[var(--line)] bg-white/5 text-[14px]"
          aria-label="메뉴"
        >
          ⋯
        </button>
      </header>

      {menu && (
        <div className="card p-2">
          <button
            onClick={() => void goHome()}
            className="tap flex w-full items-center justify-between rounded-lg bg-[#f97316]/10 px-2 py-2 text-[12px] font-bold text-[#f97316]"
          >
            🏠 홈으로 (방 현황 보기)
            <span className="text-[10px] font-semibold text-[var(--muted)]">방은 그대로</span>
          </button>
          <div className="my-1 border-t border-[var(--line)]" />
          <p className="px-1 pb-1 text-[10px] font-semibold text-[var(--muted)]">이 폰의 역할 바꾸기</p>
          {(
            [
              ['control', '🎛️ 전광판 / 컨트롤러'],
              ['camera', '📷 카메라 자동 감지'],
              ['bench', '🪑 벤치 / 관전'],
            ] as Array<[Role, string]>
          ).map(([r, label]) => (
            <button
              key={r}
              onClick={() => void switchRole(r)}
              className="tap flex w-full items-center justify-between rounded-lg px-2 py-2 text-[12px] font-semibold"
              style={{ background: cred.role === r ? 'rgba(249,115,22,0.14)' : 'transparent' }}
            >
              {label}
              {cred.role === r && <span className="text-[10px] text-[#f97316]">사용 중</span>}
            </button>
          ))}
          <div className="mt-1 border-t border-[var(--line)] pt-1">
            <button
              onClick={() => {
                const url = `${window.location.origin}/room/${state.code}`;
                void navigator.clipboard?.writeText(url).catch(() => undefined);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              }}
              className="tap w-full rounded-lg px-2 py-2 text-left text-[12px] font-semibold"
            >
              {copied ? '✅ 링크 복사됨' : '🔗 초대 링크 복사'}
            </button>
            <button onClick={() => setShowHelp((v) => !v)} className="tap w-full rounded-lg px-2 py-2 text-left text-[12px] font-semibold">
              ❓ 사용법 {showHelp ? '닫기' : '보기'}
            </button>
            <button onClick={() => void leave()} className="tap w-full rounded-lg px-2 py-2 text-left text-[12px] font-semibold text-[#fca5a5]">
              🚪 방 나가기
            </button>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="card px-3.5 py-3 text-[11px] leading-relaxed text-[var(--muted)]">
          <p className="font-bold text-[var(--ink)]">이렇게 쓰면 됩니다</p>
          <p className="mt-1">
            한 폰을 ‘컨트롤러’로 두고 점수·타이머를 누르세요. 다른 폰은 ‘벤치/관전’으로 두면 큰 전광판이 됩니다.
            농구는 ‘카메라 자동 감지’ 폰을 골대 뒤에 세우면 골이 들어갈 때 자동으로 점수가 올라갑니다.
          </p>
          <p className="mt-1">모든 폰에서 같은 방 코드·비밀번호로 입장하면 1초 안에 서로 맞춰집니다.</p>
        </div>
      )}

      {showCamera ? (
        <>
          <CameraView
            state={state}
            onAutoScore={onAutoScore}
            onUndo={() => {
              const cur = stateRef.current;
              const c = cred;
              if (!cur || !c) return;
              const next = undoLast(cur, c.label);
              applyState(next);
              linkRef.current?.publish(next);
            }}
          />
          <button
            onClick={() => setView('board')}
            className="tap h-11 rounded-xl border border-[var(--line)] bg-white/5 text-[12px] font-bold"
          >
            전광판으로 돌아가기
          </button>
        </>
      ) : (
        <>
          {/* 시계 */}
          <section className="card flex items-center justify-between px-3.5 py-2.5">
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold text-[var(--muted)]">{def.short}</span>
              <span className="text-[15px] font-extrabold">{periodText(state)}</span>
            </div>
            <div className="flex flex-col items-center">
              {state.timer.useTimer ? (
                <span
                  className={`score-font text-[38px] leading-none ${state.phase === 'break' ? 'text-[#fbbf24]' : state.phase === 'ended' ? 'text-[#f87171]' : ''}`}
                >
                  {formatClock(remaining)}
                </span>
              ) : (
                <span className="rounded-lg border border-[var(--line)] bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-[var(--muted)]">
                  타이머 없음
                </span>
              )}
              <span className="mt-0.5 text-[10px] font-semibold" style={{ color: def.accent }}>
                {phaseLabel(state)}
              </span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[10px] font-semibold text-[var(--muted)]">{isSet ? '세트' : '누적'}</span>
              <span className="score-font text-[15px] font-extrabold">
                {isSet ? `${state.sets[0]} : ${state.sets[1]}` : `${state.score[0] + state.score[1]}점`}
              </span>
            </div>
          </section>

          {/* 점수판 */}
          <section className="grid min-h-0 flex-1 grid-cols-2 gap-2.5">
            {([0, 1] as const).map((i) => (
              <ScoreCard
                key={i}
                state={state}
                team={i}
                editable={canEdit}
                flash={flash[i]}
                onScore={(d) => commit((s) => applyScore(s, i, d, cred.label))}
                onFoul={() => commit((s) => applyFoul(s, i, cred.label))}
                onTimeout={() => commit((s) => applyTimeout(s, i, cred.label))}
              />
            ))}
          </section>

          {/* 조작 — 컨트롤러·카메라 모드 모두 여기서 점수와 시간을 바로 고칩니다 */}
          {canEdit ? (
            <section className="card px-3 py-2.5">
              {cred.role === 'camera' && (
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="min-w-0 text-[10px] leading-snug text-[var(--muted)]">
                    📷 카메라 모드 — 자동 감지와 함께 점수·시간을 바로 고칠 수 있어요
                  </p>
                  <button
                    onClick={() => void switchRole('control')}
                    className="tap shrink-0 rounded-lg border border-[var(--line)] bg-white/5 px-2 py-1.5 text-[10px] font-bold"
                  >
                    컨트롤러로
                  </button>
                </div>
              )}
              <button
                onClick={() => commit((s) => (s.timer.running ? pauseTimer(s, cred.label) : startTimer(s, cred.label)))}
                disabled={!state.timer.useTimer}
                className="tap flex h-[46px] w-full items-center justify-center gap-1.5 rounded-xl text-[14px] font-extrabold disabled:opacity-30"
                style={{ background: state.timer.running ? '#fbbf24' : def.accent, color: '#1a0f00' }}
              >
                {state.timer.running ? '❚❚ 일시정지' : '▶ 시작'}
              </button>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                <button
                  onClick={() => commit((s) => adjustTimer(s, -60000, cred.label))}
                  disabled={!state.timer.useTimer}
                  className="tap h-11 rounded-xl border border-[var(--line)] bg-white/5 text-[12px] font-bold disabled:opacity-30"
                >
                  −1분
                </button>
                <button
                  onClick={() => commit((s) => resetTimer(s, cred.label))}
                  disabled={!state.timer.useTimer}
                  className="tap h-11 rounded-xl border border-[var(--line)] bg-white/5 text-[12px] font-bold disabled:opacity-30"
                >
                  ⟲ 리셋
                </button>
                <button
                  onClick={() => commit((s) => adjustTimer(s, 60000, cred.label))}
                  disabled={!state.timer.useTimer}
                  className="tap h-11 rounded-xl border border-[var(--line)] bg-white/5 text-[12px] font-bold disabled:opacity-30"
                >
                  +1분
                </button>
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                <button
                  onClick={() => commit((s) => nextPeriod(s, cred.label))}
                  className="tap h-10 rounded-xl border border-[var(--line)] bg-white/5 text-[11px] font-bold"
                >
                  다음 {isSet ? '세트' : '쿼터'}
                </button>
                <button
                  onClick={() => commit((s) => startBreak(s, cred.label))}
                  className="tap h-10 rounded-xl border border-[var(--line)] bg-white/5 text-[11px] font-bold"
                >
                  휴식
                </button>
                <button
                  onClick={() => commit((s) => undoLast(s, cred.label))}
                  disabled={!state.undo}
                  className="tap h-10 rounded-xl border border-[#ef4444]/40 bg-[#ef4444]/10 text-[11px] font-bold text-[#fca5a5] disabled:opacity-30"
                >
                  ↩ 되돌리기
                </button>
              </div>
              {cred.role === 'control' && def.camera && (
                <button
                  onClick={async () => {
                    // 역할을 카메라로 바꾸고 바로 카메라 화면을 연다
                    await switchRole('camera');
                    setView('camera');
                  }}
                  className="tap mt-1.5 h-10 w-full rounded-xl border border-[var(--dashed,#334155)] bg-white/[0.03] text-[11px] font-bold text-[var(--muted)]"
                >
                  📷 이 폰을 카메라로 쓰기
                </button>
              )}
            </section>
          ) : (
            <section className="card flex items-center justify-between px-3.5 py-3">
              <p className="text-[11px] leading-relaxed text-[var(--muted)]">
                관전 모드 — 이 폰에서는 점수를 바꿀 수 없습니다.
              </p>
              <button
                onClick={() => void switchRole('control')}
                className="tap shrink-0 rounded-lg border border-[var(--line)] bg-white/5 px-2.5 py-2 text-[11px] font-bold"
              >
                조작 맡기
              </button>
            </section>
          )}

          {cred.role === 'camera' && (
            <button
              onClick={() => setView('camera')}
              className="tap h-12 rounded-xl bg-[#f97316] text-[13px] font-extrabold text-[#1a0f00]"
            >
              📷 카메라 자동 감지 화면 열기
            </button>
          )}
        </>
      )}

      <p className="mt-auto px-1 pt-1 text-center text-[10px] leading-relaxed text-[var(--muted)]">
        {status === 'live'
          ? '같은 방 코드로 다른 폰도 입장할 수 있어요 · 화면은 자동으로 켜진 채 유지됩니다'
          : status === 'connecting'
            ? '방에 연결하는 중입니다…'
            : '연결이 끊겼습니다. 잠시 후 자동으로 다시 시도합니다.'}
      </p>
    </main>
  );
}
