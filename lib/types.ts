import type { Phase, SportKey, Team } from './sports';

export type TimerState = {
  useTimer: boolean;
  durationMs: number;
  /** 일시정지 상태의 남은 시간 */
  remainingMs: number;
  running: boolean;
  /** 실행 중일 때 종료 시각 (epoch ms) — 모든 폰이 같은 시각을 기준으로 남은 시간을 계산 */
  endsAt: number | null;
};

export type Snapshot = {
  score: [number, number];
  sets: [number, number];
  period: number;
  phase: Phase;
  timer: TimerState;
  fouls: [number, number];
  timeouts: [number, number];
};

export type LastEvent = {
  at: number;
  team: number;
  points: number;
  text: string;
  /** 화면 표시용 라벨 */
  by?: string;
};

export type RoomState = {
  v: 1;
  code: string;
  name: string;
  sport: SportKey;
  teams: [Team, Team];
  score: [number, number];
  sets: [number, number];
  period: number;
  phase: Phase;
  timer: TimerState;
  fouls: [number, number];
  timeouts: [number, number];
  config: {
    periods: number;
    periodMs: number;
    breakMs: number;
    useTimer: boolean;
    scoreButtons: number[];
    setSport: boolean;
    target?: number;
    lastSetTarget?: number;
    cap?: number;
    setsToWin?: number;
  };
  undo: Snapshot | null;
  lastEvent: LastEvent | null;
  rev: number;
  updatedAt: number;
  by: string;
  /** 방 비밀번호 확인용 해시 (기기 밖으로는 코드와 함께 해시만 오갑니다) */
};

export type RoomMeta = {
  code: string;
  name: string;
  sport: SportKey;
  rev: number;
  updatedAt: number;
};

export type Role = 'control' | 'camera' | 'bench';

export type RoomEnvelope = {
  code: string;
  name: string;
  sport: SportKey;
  state: RoomState;
  rev: number;
};
