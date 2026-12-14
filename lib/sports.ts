export type SportKey = 'basketball' | 'futsal' | 'badminton' | 'volleyball' | 'free';

export type Phase = 'ready' | 'playing' | 'paused' | 'break' | 'ended';

export type Team = { name: string; color: string };

export type SportDef = {
  key: SportKey;
  emoji: string;
  name: string;
  short: string;
  accent: string;
  accentSoft: string;
  /** 세트제 종목 여부 (배드민턴·배구) */
  setSport: boolean;
  /** 세트제가 아닐 때의 기본 쿼터(피리어드) 수 */
  periods: number;
  /** 피리어드 이름 */
  periodLabel: (n: number) => string;
  /** 기본 피리어드 길이(ms) */
  periodMs: number;
  /** 기본 휴식 길이(ms) */
  breakMs: number;
  /** 점수 버튼 */
  scoreButtons: number[];
  hasFouls: boolean;
  hasTimeouts: boolean;
  /** 카메라 골대 감지 지원 */
  camera: boolean;
  /** 기본 타이머 사용 여부 */
  useTimer: boolean;
  /** 세트 목표 점수 */
  target?: number;
  /** 마지막 세트 목표 점수 (배구 5세트 15점) */
  lastSetTarget?: number;
  /** 세트 상한 (배드민턴 21점제 듀스 상한 30) */
  cap?: number;
  /** 이겨야 하는 세트 수 */
  setsToWin?: number;
};

export const SPORTS: Record<SportKey, SportDef> = {
  basketball: {
    key: 'basketball',
    emoji: '🏀',
    name: '농구',
    short: '농구',
    accent: '#FF7A18',
    accentSoft: 'rgba(255,122,24,0.16)',
    setSport: false,
    periods: 4,
    periodLabel: (n) => `${n}쿼터`,
    periodMs: 10 * 60 * 1000,
    breakMs: 2 * 60 * 1000,
    scoreButtons: [1, 2, 3],
    hasFouls: true,
    hasTimeouts: true,
    camera: true,
    useTimer: true,
  },
  futsal: {
    key: 'futsal',
    emoji: '⚽',
    name: '풋살 / 축구',
    short: '풋살',
    accent: '#22C55E',
    accentSoft: 'rgba(34,197,94,0.16)',
    setSport: false,
    periods: 2,
    periodLabel: (n) => (n === 1 ? '전반' : n === 2 ? '후반' : `연장 ${n - 2}`),
    periodMs: 25 * 60 * 1000,
    breakMs: 10 * 60 * 1000,
    scoreButtons: [1],
    hasFouls: false,
    hasTimeouts: true,
    camera: false,
    useTimer: true,
  },
  badminton: {
    key: 'badminton',
    emoji: '🏸',
    name: '배드민턴 / 탁구',
    short: '배드민턴',
    accent: '#38BDF8',
    accentSoft: 'rgba(56,189,248,0.16)',
    setSport: true,
    periods: 3,
    periodLabel: (n) => `${n}세트`,
    periodMs: 0,
    breakMs: 60 * 1000,
    scoreButtons: [1],
    hasFouls: false,
    hasTimeouts: false,
    camera: false,
    useTimer: false,
    target: 21,
    cap: 30,
    setsToWin: 2,
  },
  volleyball: {
    key: 'volleyball',
    emoji: '🏐',
    name: '배구 / 족구',
    short: '배구',
    accent: '#A78BFA',
    accentSoft: 'rgba(167,139,250,0.16)',
    setSport: true,
    periods: 5,
    periodLabel: (n) => `${n}세트`,
    periodMs: 0,
    breakMs: 60 * 1000,
    scoreButtons: [1],
    hasFouls: false,
    hasTimeouts: true,
    camera: false,
    useTimer: false,
    target: 25,
    lastSetTarget: 15,
    setsToWin: 3,
  },
  free: {
    key: 'free',
    emoji: '⏱️',
    name: '자유 매치',
    short: '자유',
    accent: '#F472B6',
    accentSoft: 'rgba(244,114,182,0.16)',
    setSport: false,
    periods: 1,
    periodLabel: (n) => (n === 1 ? '경기' : `${n}피리어드`),
    periodMs: 10 * 60 * 1000,
    breakMs: 2 * 60 * 1000,
    scoreButtons: [1, 2],
    hasFouls: false,
    hasTimeouts: true,
    camera: false,
    useTimer: true,
  },
};

export const SPORT_LIST: SportDef[] = [
  SPORTS.basketball,
  SPORTS.futsal,
  SPORTS.badminton,
  SPORTS.volleyball,
  SPORTS.free,
];

export function sportOf(key: string): SportDef {
  return SPORTS[(key as SportKey) in SPORTS ? (key as SportKey) : 'free'];
}
