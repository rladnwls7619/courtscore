import { SPORTS, type SportKey, type Team } from './sports';
import type { RoomState, Snapshot, TimerState } from './types';

export const DEFAULT_TEAMS: [Team, Team] = [
  { name: '화이트', color: '#F8FAFC' },
  { name: '블랙', color: '#1F2937' },
];

export function makeTimer(useTimer: boolean, durationMs: number): TimerState {
  return { useTimer, durationMs, remainingMs: durationMs, running: false, endsAt: null };
}

export function createState(input: {
  code: string;
  name: string;
  sport: SportKey;
  teams: [Team, Team];
  periods: number;
  periodMs: number;
  breakMs: number;
  useTimer: boolean;
  target?: number;
  setsToWin?: number;
  cap?: number;
  lastSetTarget?: number;
}): RoomState {
  const sport = SPORTS[input.sport];
  return {
    v: 1,
    code: input.code,
    name: input.name,
    sport: input.sport,
    teams: input.teams,
    score: [0, 0],
    sets: [0, 0],
    period: 1,
    phase: 'ready',
    timer: makeTimer(input.useTimer, input.periodMs),
    fouls: [0, 0],
    timeouts: [0, 0],
    config: {
      periods: input.periods,
      periodMs: input.periodMs,
      breakMs: input.breakMs,
      useTimer: input.useTimer,
      scoreButtons: sport.scoreButtons,
      setSport: sport.setSport,
      target: input.target ?? undefined,
      lastSetTarget: input.lastSetTarget ?? undefined,
      cap: input.cap ?? undefined,
      setsToWin: input.setsToWin ?? sport.setsToWin,
    },
    undo: null,
    lastEvent: null,
    rev: 0,
    updatedAt: Date.now(),
    by: '',
  };
}

export function snapshotOf(s: RoomState): Snapshot {
  return {
    score: [...s.score] as [number, number],
    sets: [...s.sets] as [number, number],
    period: s.period,
    phase: s.phase,
    timer: { ...s.timer },
    fouls: [...s.fouls] as [number, number],
    timeouts: [...s.timeouts] as [number, number],
  };
}

function bump(s: RoomState, prev: Snapshot, by: string, text: string, team = -1, points = 0): RoomState {
  return {
    ...s,
    undo: prev,
    lastEvent: { at: Date.now(), team, points, text, by },
    rev: s.rev + 1,
    updatedAt: Date.now(),
    by,
  };
}

/** 목표 점수에 도달했는지 (2점 차 또는 상한) */
function isSetWon(score: number, other: number, target: number, cap?: number): boolean {
  if (cap && score >= cap) return true;
  return score >= target && score - other >= 2;
}

function targetForSet(s: RoomState): number {
  const { setSport, target, lastSetTarget, periods } = s.config;
  if (!setSport || !target) return 0;
  if (lastSetTarget && periods > 0 && s.period >= periods) return lastSetTarget;
  return target;
}

export function applyScore(state: RoomState, team: 0 | 1, delta: number, by: string): RoomState {
  const prev = snapshotOf(state);
  const s: RoomState = { ...state, score: [...state.score] as [number, number] };
  s.score[team] = Math.max(0, s.score[team] + delta);

  const sport = SPORTS[s.sport];
  const label = s.teams[team].name;

  if (sport.setSport && s.config.target) {
    const target = targetForSet(s);
    const other = s.score[team === 0 ? 1 : 0];
    if (isSetWon(s.score[team], other, target, s.config.cap)) {
      s.sets = [...s.sets] as [number, number];
      s.sets[team] += 1;
      const won = s.sets[team];
      const need = s.config.setsToWin ?? 2;
      if (won >= need) {
        s.phase = 'ended';
        s.timer = { ...s.timer, running: false, endsAt: null };
        return bump(s, prev, by, `${label} 세트 ${s.score[team]}:${other} — 경기 종료!`, team, delta);
      }
      s.score = [0, 0];
      s.period = Math.min(s.period + 1, (s.config.setsToWin ?? 2) * 2 - 1);
      s.phase = 'ready';
      s.timer = makeTimer(false, s.timer.durationMs);
      return bump(s, prev, by, `${label} ${s.period - 1}세트 획득 (${s.sets[0]}:${s.sets[1]})`, team, delta);
    }
  }

  const text = delta >= 0 ? `${label} +${delta}` : `${label} ${delta}`;
  return bump(s, prev, by, text, team, delta);
}

export function applyFoul(state: RoomState, team: 0 | 1, by: string): RoomState {
  const prev = snapshotOf(state);
  const s: RoomState = { ...state, fouls: [...state.fouls] as [number, number] };
  s.fouls[team] += 1;
  return bump(s, prev, by, `${s.teams[team].name} 파울 ${s.fouls[team]}`, team, 0);
}

export function applyTimeout(state: RoomState, team: 0 | 1, by: string): RoomState {
  const prev = snapshotOf(state);
  const s: RoomState = { ...state, timeouts: [...state.timeouts] as [number, number] };
  s.timeouts[team] += 1;
  return bump(s, prev, by, `${s.teams[team].name} 타임아웃 ${s.timeouts[team]}`, team, 0);
}

export function undoLast(state: RoomState, by: string): RoomState {
  if (!state.undo) return state;
  const u = state.undo;
  return {
    ...state,
    score: u.score,
    sets: u.sets,
    period: u.period,
    phase: u.phase,
    timer: u.timer,
    fouls: u.fouls,
    timeouts: u.timeouts,
    undo: null,
    lastEvent: { at: Date.now(), team: -1, points: 0, text: '되돌리기', by },
    rev: state.rev + 1,
    updatedAt: Date.now(),
    by,
  };
}

export function startTimer(state: RoomState, by: string): RoomState {
  if (!state.timer.useTimer) return state;
  const prev = snapshotOf(state);
  const base = state.timer.remainingMs > 0 ? state.timer.remainingMs : state.timer.durationMs;
  const s: RoomState = {
    ...state,
    phase: state.phase === 'break' ? 'break' : 'playing',
    timer: { ...state.timer, running: true, remainingMs: base, endsAt: Date.now() + base },
  };
  return bump(s, prev, by, '타이머 시작');
}

export function pauseTimer(state: RoomState, by: string): RoomState {
  if (!state.timer.running) return state;
  const prev = snapshotOf(state);
  const left = Math.max(0, (state.timer.endsAt ?? 0) - Date.now());
  const s: RoomState = {
    ...state,
    phase: state.phase === 'break' ? 'break' : 'paused',
    timer: { ...state.timer, running: false, endsAt: null, remainingMs: left },
  };
  return bump(s, prev, by, '일시정지');
}

export function resetTimer(state: RoomState, by: string): RoomState {
  const prev = snapshotOf(state);
  const s: RoomState = {
    ...state,
    phase: 'ready',
    timer: makeTimer(state.timer.useTimer, state.timer.durationMs),
  };
  return bump(s, prev, by, '타이머 리셋');
}

export function startBreak(state: RoomState, by: string): RoomState {
  const prev = snapshotOf(state);
  const dur = state.config.breakMs;
  const s: RoomState = {
    ...state,
    phase: 'break',
    timer: { useTimer: true, durationMs: dur, remainingMs: dur, running: true, endsAt: Date.now() + dur },
  };
  return bump(s, prev, by, '휴식 시작');
}

export function nextPeriod(state: RoomState, by: string): RoomState {
  const prev = snapshotOf(state);
  const atLast = state.period >= state.config.periods;
  if (atLast && !state.config.setSport) {
    const s: RoomState = {
      ...state,
      phase: 'ended',
      timer: { ...state.timer, running: false, endsAt: null },
    };
    return bump(s, prev, by, '경기 종료');
  }
  const s: RoomState = {
    ...state,
    period: Math.min(state.period + 1, state.config.periods),
    phase: 'ready',
    score: state.config.setSport ? ([0, 0] as [number, number]) : state.score,
    timer: makeTimer(state.timer.useTimer, state.timer.durationMs),
  };
  return bump(s, prev, by, `${SPORTS[state.sport].periodLabel(s.period)} 시작`);
}

export function adjustTimer(state: RoomState, ms: number, by: string): RoomState {
  const prev = snapshotOf(state);
  const t = { ...state.timer };
  if (t.running && t.endsAt) {
    t.endsAt = t.endsAt + ms;
  }
  t.remainingMs = Math.max(0, t.remainingMs + ms);
  return bump({ ...state, timer: t }, prev, by, ms > 0 ? `시간 +${ms / 1000}초` : `시간 ${ms / 1000}초`);
}

export function remainingOf(state: RoomState, now: number): number {
  const t = state.timer;
  if (!t.useTimer) return 0;
  if (t.running && t.endsAt) return Math.max(0, t.endsAt - now);
  return Math.max(0, t.remainingMs);
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (ms >= 60 * 60 * 1000) {
    const h = Math.floor(m / 60);
    return `${h}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function phaseLabel(state: RoomState): string {
  if (state.phase === 'break') return '휴식';
  if (state.phase === 'ended') return '경기 종료';
  if (state.phase === 'paused') return '일시정지';
  if (state.phase === 'ready') return '대기';
  return '진행 중';
}

export function periodText(state: RoomState): string {
  const sport = SPORTS[state.sport];
  if (state.phase === 'ended') return '종료';
  return sport.periodLabel(state.period);
}

export function scoreText(state: RoomState, team: 0 | 1): string {
  const a = state.score[team];
  const b = state.score[team === 0 ? 1 : 0];
  const t = state.config.setSport ? targetForSet(state) : 0;
  if (state.config.setSport && t) {
    if (a >= t - 1 && b >= t - 1 && Math.abs(a - b) < 2) return '듀스';
  }
  return '';
}
