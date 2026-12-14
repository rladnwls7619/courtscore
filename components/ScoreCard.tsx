'use client';

import type { RoomState } from '@/lib/types';
import { sportOf } from '@/lib/sports';
import { accentOf, nameColorOf, withAlpha } from '@/lib/colors';

export default function ScoreCard({
  state,
  team,
  editable,
  onScore,
  onFoul,
  onTimeout,
  flash,
}: {
  state: RoomState;
  team: 0 | 1;
  editable: boolean;
  onScore: (delta: number) => void;
  onFoul: () => void;
  onTimeout: () => void;
  flash: boolean;
}) {
  const t = state.teams[team];
  const accent = accentOf(t.color);
  const buttons = state.config.scoreButtons;
  const def = sportOf(state.sport);

  return (
    <div
      className={`card relative flex h-full flex-col overflow-hidden px-2.5 pb-2.5 pt-2.5 transition ${flash ? 'flash-ring' : ''}`}
      style={{ borderColor: withAlpha(t.color, '66') }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px]" style={{ background: accent }} />
      <div className="flex items-center gap-1.5 px-0.5">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/30" style={{ background: t.color }} />
        <span className="truncate text-[12px] font-bold" style={{ color: nameColorOf(t.color) }}>
          {t.name}
        </span>
      </div>

      <div className="score-font flex flex-1 items-center justify-center py-1.5 text-[clamp(56px,21vw,110px)] leading-none">
        {state.score[team]}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1 text-[10px] text-[var(--muted)]">
        {state.config.setSport ? (
          <span className="pill px-2 py-0.5">세트 {state.sets[team]}</span>
        ) : (
          state.config.periods > 1 && <span className="pill px-2 py-0.5">쿼터 {state.period}</span>
        )}
        {def.hasFouls && <span className="pill px-2 py-0.5">파울 {state.fouls[team]}</span>}
        {state.timeouts[team] > 0 && <span className="pill px-2 py-0.5">T/O {state.timeouts[team]}</span>}
      </div>

      {editable && (
        <div className="mt-2 flex flex-col gap-1.5">
          <div className="flex gap-1.5">
            {buttons.map((b) => (
              <button
                key={b}
                onClick={() => onScore(b)}
                className="tap flex h-11 flex-1 items-center justify-center rounded-xl text-[16px] font-extrabold text-white"
                style={{ background: withAlpha(t.color, '26'), border: `1px solid ${withAlpha(t.color, '77')}` }}
              >
                +{b}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => onScore(-1)}
              className="tap flex h-9 flex-1 items-center justify-center rounded-lg border border-[var(--line)] bg-white/5 text-[13px] font-bold text-[var(--muted)]"
            >
              −1
            </button>
            {def.hasFouls && (
              <button
                onClick={onFoul}
                className="tap flex h-9 flex-1 items-center justify-center rounded-lg border border-[var(--line)] bg-white/5 text-[12px] font-bold text-[var(--muted)]"
              >
                파울
              </button>
            )}
            {def.hasTimeouts && (
              <button
                onClick={onTimeout}
                className="tap flex h-9 flex-1 items-center justify-center rounded-lg border border-[var(--line)] bg-white/5 text-[12px] font-bold text-[var(--muted)]"
              >
                T/O
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
