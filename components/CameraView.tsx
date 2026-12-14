'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoomState } from '@/lib/types';
import { sportOf } from '@/lib/sports';
import { DemoScene, MotionDetector, type Roi } from '@/lib/detect';
import { playBucket, primeAudio } from '@/lib/sound';

export default function CameraView({
  state,
  onAutoScore,
  onUndo,
}: {
  state: RoomState;
  onAutoScore: (team: 0 | 1, points: number) => void;
  onUndo: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const detectorRef = useRef<MotionDetector | null>(null);
  const demoRef = useRef<DemoScene | null>(null);
  const holderRef = useRef<HTMLDivElement | null>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [camError, setCamError] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [detectOn, setDetectOn] = useState(false);
  const [demo, setDemo] = useState(false);
  const [team, setTeam] = useState<0 | 1>(0);
  const [points, setPoints] = useState(2);
  const [sensitivity, setSensitivity] = useState(0.55);
  const [size, setSize] = useState(0.4);
  const [cooldown, setCooldown] = useState(3000);
  const [roi, setRoi] = useState<Roi>({ x: 0.3, y: 0.3, w: 0.4, h: 0.3 });
  const [aspect, setAspect] = useState(0.75);
  const [hits, setHits] = useState(0);
  const [burst, setBurst] = useState(0);

  useEffect(() => {
    setRoi((r) => ({ ...r, w: size, h: size * 0.75 }));
  }, [size]);

  // 카메라 시작
  useEffect(() => {
    if (demo) return;
    let stopped = false;
    let localStream: MediaStream | null = null;
    setCamError(null);
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then((stream) => {
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStream = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
        setStreaming(true);
      })
      .catch((err: DOMException) => {
        setCamError(
          err?.name === 'NotAllowedError'
            ? '카메라 권한이 필요합니다. 브라우저 주소창의 권한을 허용해 주세요.'
            : '카메라를 열 수 없습니다. 다른 앱이 쓰고 있지 않은지 확인해 주세요.'
        );
        setStreaming(false);
      });
    return () => {
      stopped = true;
      localStream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing, demo]);

  // 감지기
  useEffect(() => {
    const det = new MotionDetector(
      () => {
        primeAudio();
        playBucket();
        setHits((h) => h + 1);
        setBurst(Date.now());
        onAutoScore(team, points);
      },
      { sensitivity, cooldownMs: cooldown, roi, aspect }
    );
    detectorRef.current = det;
    return () => det.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    detectorRef.current?.update({ sensitivity, cooldownMs: cooldown, roi, aspect });
  }, [sensitivity, cooldown, roi, aspect]);

  // 화면에 보이는 영역의 비율을 재서 감지 좌표와 맞춘다
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setAspect(r.width / r.height);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const det = detectorRef.current;
    if (!det) return;
    if (!detectOn) {
      det.stop();
      return;
    }
    det.start(() => {
      if (demo) return demoRef.current?.element ?? null;
      const v = videoRef.current;
      if (!v || v.readyState < 2) return null;
      return v;
    });
    return () => det.stop();
  }, [detectOn, demo, streaming]);

  useEffect(() => {
    if (!demo) return;
    const scene = new DemoScene();
    demoRef.current = scene;
    scene.start();
    const el = scene.element;
    el.style.width = '100%';
    el.style.height = '100%';
    el.style.objectFit = 'cover';
    const holder = holderRef.current;
    if (holder) {
      holder.replaceChildren(el);
    }
    return () => {
      demoRef.current = null;
      holder?.replaceChildren();
    };
  }, [demo]);

  const startDrag = useCallback(
    (e: React.PointerEvent) => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const rect = wrap.getBoundingClientRect();
      const move = (ev: PointerEvent) => {
        const nx = (ev.clientX - rect.left) / rect.width;
        const ny = (ev.clientY - rect.top) / rect.height;
        setRoi((r) => ({
          ...r,
          x: Math.min(1 - r.w, Math.max(0, nx - r.w / 2)),
          y: Math.min(1 - r.h, Math.max(0, ny - r.h / 2)),
        }));
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    },
    []
  );

  const sport = sportOf(state.sport);
  const recent = burst > 0 && Date.now() - burst < 700;

  return (
    <div className="flex flex-col gap-2.5">
      <div
        ref={wrapRef}
        className="relative h-[46vh] max-h-[540px] min-h-[250px] w-full overflow-hidden rounded-2xl border border-[var(--line)] bg-black"
      >
        {demo ? (
          <div ref={holderRef} className="absolute inset-0" />
        ) : (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="absolute inset-0 h-full w-full object-cover"
            style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }}
          />
        )}

        {/* 감지 영역 */}
        <div
          onPointerDown={startDrag}
          className="absolute touch-none rounded-lg border-2"
          style={{
            left: `${roi.x * 100}%`,
            top: `${roi.y * 100}%`,
            width: `${roi.w * 100}%`,
            height: `${roi.h * 100}%`,
            borderColor: detectOn ? (recent ? '#34d399' : '#f97316') : 'rgba(249,115,22,0.6)',
            background: recent ? 'rgba(52,211,153,0.25)' : 'rgba(249,115,22,0.08)',
            boxShadow: detectOn ? '0 0 0 9999px rgba(0,0,0,0.28)' : 'none',
          }}
        >
          <span className="absolute -top-6 left-0 whitespace-nowrap rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white/90">
            골대 림을 여기에 · 끌어서 이동
          </span>
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-semibold text-white/60">
            감지 영역
          </span>
        </div>

        {recent && (
          <div className="absolute inset-x-0 top-3 flex justify-center">
            <span className="rounded-full bg-[#34d399] px-3 py-1 text-[12px] font-extrabold text-[#052e16]">
              +{points} 자동 기록!
            </span>
          </div>
        )}

        {/* 미니 전광판 */}
        <div className="absolute inset-x-2 top-2 z-10 flex items-center justify-between rounded-xl bg-black/55 px-2.5 py-1.5 backdrop-blur">
          <span className="text-[11px] font-semibold text-white/80">{state.name}</span>
          <span className="score-font text-[15px] font-extrabold">
            <span style={{ color: state.teams[0].color }}>{state.score[0]}</span>
            <span className="mx-1 text-white/40">:</span>
            <span style={{ color: state.teams[1].color }}>{state.score[1]}</span>
          </span>
        </div>

        <div className="absolute inset-x-2 bottom-2 z-10 flex items-center justify-between gap-2">
          <button
            onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
            className="tap rounded-xl bg-black/60 px-3 py-2 text-[11px] font-semibold text-white/90 backdrop-blur"
          >
            🔄 {facing === 'environment' ? '후면' : '전면'}
          </button>
          <button
            onClick={() => {
              primeAudio();
              setDetectOn((v) => !v);
            }}
            className="tap flex-1 rounded-xl px-3 py-2 text-[12px] font-extrabold"
            style={{
              background: detectOn ? '#34d399' : '#f97316',
              color: detectOn ? '#052e16' : '#1a0f00',
            }}
          >
            {detectOn ? '● 자동 감지 중 — 끄기' : '▶ 자동 감지 시작'}
          </button>
          <button
            onClick={() => setDemo((v) => !v)}
            className="tap rounded-xl bg-black/60 px-3 py-2 text-[11px] font-semibold text-white/90 backdrop-blur"
          >
            {demo ? '📷 카메라' : '🧪 테스트'}
          </button>
        </div>

        {camError && !demo && (
          <div className="absolute inset-x-0 top-14 bottom-16 z-[5] grid place-items-center bg-black/80 p-6 text-center">
            <div>
              <p className="text-[13px] font-semibold text-[#fca5a5]">{camError}</p>
              <p className="mt-2 text-[11px] leading-relaxed text-white/60">
                카메라가 없어도 ‘🧪 테스트’로 감지 동작을 확인할 수 있습니다.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="card px-3 py-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className="text-[11px] font-semibold text-[var(--muted)]">기록할 팀</p>
            <div className="mt-1.5 flex gap-1.5">
              {([0, 1] as const).map((i) => (
                <button
                  key={i}
                  onClick={() => setTeam(i)}
                  className="tap flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border text-[12px] font-bold"
                  style={{
                    borderColor: team === i ? state.teams[i].color : 'var(--line)',
                    background: team === i ? `${state.teams[i].color}22` : 'rgba(255,255,255,0.03)',
                  }}
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: state.teams[i].color }} />
                  {state.teams[i].name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[var(--muted)]">감지 시 점수</p>
            <div className="mt-1.5 flex gap-1.5">
              {[1, 2, 3].map((p) => (
                <button
                  key={p}
                  onClick={() => setPoints(p)}
                  className="tap flex h-10 flex-1 items-center justify-center rounded-xl border text-[13px] font-extrabold"
                  style={{
                    borderColor: points === p ? sport.accent : 'var(--line)',
                    background: points === p ? sport.accentSoft : 'rgba(255,255,255,0.03)',
                    color: points === p ? sport.accent : undefined,
                  }}
                >
                  +{p}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="mt-3 block">
          <span className="flex items-center justify-between text-[11px] font-semibold text-[var(--muted)]">
            <span>감지 영역 크기</span>
            <span>{Math.round(size * 100)}%</span>
          </span>
          <input
            type="range"
            min={0.15}
            max={0.8}
            step={0.05}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="mt-1 w-full accent-[#f97316]"
          />
        </label>

        <label className="mt-2 block">
          <span className="flex items-center justify-between text-[11px] font-semibold text-[var(--muted)]">
            <span>민감도 (낮을수록 오인식↓)</span>
            <span>{Math.round(sensitivity * 100)}%</span>
          </span>
          <input
            type="range"
            min={0.15}
            max={1}
            step={0.05}
            value={sensitivity}
            onChange={(e) => setSensitivity(Number(e.target.value))}
            className="mt-1 w-full accent-[#f97316]"
          />
        </label>

        <div className="mt-2.5 flex gap-1.5">
          {[2000, 3000, 5000].map((c) => (
            <button
              key={c}
              onClick={() => setCooldown(c)}
              className="tap flex h-9 flex-1 items-center justify-center rounded-lg border text-[11px] font-semibold"
              style={{
                borderColor: cooldown === c ? '#f97316' : 'var(--line)',
                background: cooldown === c ? 'rgba(249,115,22,0.12)' : 'rgba(255,255,255,0.03)',
                color: cooldown === c ? '#f97316' : 'var(--muted)',
              }}
            >
              쿨다운 {c / 1000}초
            </button>
          ))}
        </div>

        <div className="mt-2.5 flex gap-2">
          <button
            onClick={() => {
              onUndo();
            }}
            className="tap flex h-12 flex-[1.2] items-center justify-center rounded-xl border border-[#ef4444]/50 bg-[#ef4444]/15 text-[13px] font-extrabold text-[#fca5a5]"
          >
            ↩ 잘못 잡았어요 (−{points})
          </button>
          <div className="flex h-12 flex-1 items-center justify-center rounded-xl border border-[var(--line)] bg-black/25 text-[11px] text-[var(--muted)]">
            자동 기록 {hits}회
          </div>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-[var(--muted)]">
          프레임 변화가 감지 영역에서 {cooldown / 1000}초 쿨다운으로 한 번만 기록됩니다. 오인식이 생기면 되돌리기로 바로 취소하세요.
          {state.config.setSport ? '' : ' 감지된 점수는 설정한 팀에 더해집니다.'}
        </p>
      </div>
    </div>
  );
}

