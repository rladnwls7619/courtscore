'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoomState } from '@/lib/types';
import { sportOf } from '@/lib/sports';
import { DemoScene, MotionDetector, type Roi } from '@/lib/detect';
import { playBucket, primeAudio } from '@/lib/sound';

type CamMode = 'off' | 'starting' | 'on' | 'demo';
type Facing = 'environment' | 'user';

/** 카카오톡·인스타그램 등 앱 안의 브라우저는 카메라를 막는 경우가 많다 */
const IN_APP_RE =
  /KAKAOTALK|Instagram|FBAN|FBAV|FB_IAB|NAVER\(inapp|Line\/|DaumApps|everytimeApp|Twitter|Snapchat|Pinterest/i;

function inAppName(): string | null {
  try {
    const ua = navigator.userAgent;
    if (/KAKAOTALK/i.test(ua)) return '카카오톡';
    if (/Instagram/i.test(ua)) return '인스타그램';
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return '페이스북';
    if (/NAVER\(inapp/i.test(ua)) return '네이버 앱';
    if (/Line\//i.test(ua)) return '라인';
    if (/DaumApps/i.test(ua)) return '다음 앱';
    if (IN_APP_RE.test(ua)) return '앱 안의 브라우저';
    return null;
  } catch {
    return null;
  }
}

function isIosDevice() {
  try {
    const ua = navigator.userAgent;
    return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  } catch {
    return false;
  }
}

/** iOS 사파리에서 카메라가 안 열릴 때 원인별로 실제로 눌러야 하는 곳을 알려 준다 */
function mediaErrorText(err: unknown): { title: string; detail: string } {
  const app = inAppName();
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return {
      title: '보안 주소(https)가 아니라 카메라가 막혔습니다',
      detail: 'https://courtscore-live.vercel.app 주소로 다시 열어 주세요.',
    };
  }
  if (app) {
    return {
      title: `${app} 안에서는 카메라를 쓸 수 없습니다`,
      detail: '오른쪽 위(또는 아래) ⋯ 버튼 → “Safari로 열기”를 누른 뒤 사파리에서 다시 시도해 주세요. 아래 “링크 복사”로 주소를 복사해 사파리에 붙여 넣어도 됩니다.',
    };
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return {
      title: '이 브라우저는 카메라 기능을 지원하지 않습니다',
      detail: '아이폰은 사파리(iOS 14.3 이상)에서 열어 주세요. 다른 앱 안의 브라우저에서는 동작하지 않습니다.',
    };
  }
  const name = (err as { name?: string })?.name ?? '';
  const ios = isIosDevice();
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return {
        title: '카메라 권한이 꺼져 있습니다',
        detail: ios
          ? '아이폰 설정 → 앱 → Safari → 카메라를 “확인” 또는 “허용”으로 바꿔 주세요. 그다음 주소창 왼쪽 “ᄀ” 버튼 → 웹사이트 설정에서 카메라를 허용하고 새로고침하세요.'
          : '주소창 왼쪽 자물쇠(또는 ⓘ) → 카메라 → 허용으로 바꾼 뒤 새로고침해 주세요.',
      };
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return {
        title: '카메라를 찾지 못했습니다',
        detail: '다른 앱이 카메라를 잡고 있지 않은지 확인해 주세요. 카메라가 없어도 “테스트 화면”으로 감지 동작을 볼 수 있습니다.',
      };
    case 'NotReadableError':
    case 'TrackStartError':
      return {
        title: '카메라를 다른 앱이 쓰고 있습니다',
        detail: '카메라·줌·영상통화 앱을 완전히 닫고 “다시 시도”를 눌러 주세요.',
      };
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return {
        title: '요청한 카메라 설정을 쓸 수 없습니다',
        detail: '“다시 시도”를 누르면 기본 카메라로 다시 엽니다.',
      };
    case 'AbortError':
      return {
        title: '카메라를 여는 중에 중단됐습니다',
        detail: '“다시 시도”를 눌러 주세요.',
      };
    case 'PlayFailed':
      return {
        title: '카메라는 열렸지만 화면이 재생되지 않았습니다',
        detail: '아이폰은 영상 자동재생을 막는 경우가 있습니다. “다시 시도”를 누르거나, 잠금 화면·저전력 모드를 해제한 뒤 시도해 주세요.',
      };
    default:
      return {
        title: '카메라를 열 수 없습니다',
        detail: `원인: ${name || '알 수 없음'}. 사파리에서 새로고침한 뒤 “다시 시도”를 눌러 주세요.`,
      };
  }
}

/** iOS 사파리에서 카메라를 열 때 쓰는 제약 — exact 가 아니라 ideal 로 두고, 실패하면 단계적으로 넓힌다 */
function attempts(facing: Facing): MediaStreamConstraints[] {
  return [
    { video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
    { video: { facingMode: { ideal: facing } }, audio: false },
    { video: { facingMode: facing }, audio: false },
    { video: true, audio: false },
  ];
}

const FATAL = new Set(['NotAllowedError', 'PermissionDeniedError', 'SecurityError']);

async function requestStream(facing: Facing): Promise<MediaStream> {
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia) {
    const e = new Error('getUserMedia 없음');
    e.name = 'Unsupported';
    throw e;
  }
  let lastErr: unknown = null;
  for (const c of attempts(facing)) {
    try {
      return await md.getUserMedia(c);
    } catch (err) {
      lastErr = err;
      const name = (err as { name?: string })?.name ?? '';
      if (FATAL.has(name) || name === 'NotReadableError' || name === 'TrackStartError') break;
    }
  }
  throw lastErr ?? new Error('카메라를 열 수 없습니다');
}

/** srcObject 를 붙이고 재생시킨다. iOS 는 메타데이터 전에 play() 하면 거부하므로 몇 번 다시 시도한다 */
async function attachAndPlay(v: HTMLVideoElement, stream: MediaStream): Promise<boolean> {
  v.setAttribute('playsinline', '');
  v.setAttribute('webkit-playsinline', '');
  v.setAttribute('x5-playsinline', '');
  v.playsInline = true;
  v.muted = true;
  v.srcObject = stream;
  for (let i = 0; i < 8; i++) {
    try {
      await v.play();
      if (!v.paused) return true;
    } catch {
      /* 다음 시도 */
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  return false;
}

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
  const streamRef = useRef<MediaStream | null>(null);
  const openedRef = useRef(false);
  const [facing, setFacing] = useState<Facing>('environment');
  const [mode, setMode] = useState<CamMode>('off');
  const [camError, setCamError] = useState<{ title: string; detail: string } | null>(null);
  const [detectOn, setDetectOn] = useState(false);
  const [team, setTeam] = useState<0 | 1>(0);
  const [points, setPoints] = useState(2);
  const [sensitivity, setSensitivity] = useState(0.55);
  const [size, setSize] = useState(0.4);
  const [cooldown, setCooldown] = useState(3000);
  const [roi, setRoi] = useState<Roi>({ x: 0.3, y: 0.3, w: 0.4, h: 0.3 });
  const [aspect, setAspect] = useState(0.75);
  const [hits, setHits] = useState(0);
  const [burst, setBurst] = useState(0);
  const [copied, setCopied] = useState(false);

  const demo = mode === 'demo';
  const live = mode === 'on';

  const stopStream = useCallback(() => {
    const s = streamRef.current;
    streamRef.current = null;
    s?.getTracks().forEach((t) => t.stop());
    const v = videoRef.current;
    if (v) {
      try {
        v.pause();
      } catch {
        /* 무시 */
      }
      v.srcObject = null;
    }
  }, []);

  /* ---------- 카메라 열기: 반드시 사용자가 버튼을 누른 순간에만 호출한다 ----------
     iOS 사파리는 페이지가 뜨자마자(제스처 없이) getUserMedia 를 부르면
     권한 창을 띄우지 않고 조용히 막는 경우가 있다. */
  const openCamera = useCallback(
    async (want?: Facing): Promise<boolean> => {
      const f = want ?? facing;
      setCamError(null);
      setMode('starting');
      stopStream();
      try {
        const stream = await requestStream(f); // 제스처 안에서 바로 호출
        streamRef.current = stream;
        const v = videoRef.current;
        if (!v) throw Object.assign(new Error('video 없음'), { name: 'PlayFailed' });
        // 후면 카메라 고해상도를 못 쓰면 브라우저가 자동으로 낮춰 주지만,
        // 실제 트랙 설정과 화면 방향을 확인해 둔다.
        const ok = await attachAndPlay(v, stream);
        setMode('on');
        openedRef.current = true;
        if (!ok) {
          setCamError(mediaErrorText({ name: 'PlayFailed' }));
          return false;
        }
        return true;
      } catch (err) {
        stopStream();
        setCamError(mediaErrorText(err));
        setMode('off');
        return false;
      }
    },
    [facing, stopStream]
  );

  const closeCamera = useCallback(() => {
    stopStream();
    setDetectOn(false);
    setMode('off');
  }, [stopStream]);

  // 화면을 떠날 때 카메라를 반드시 끈다 (아이폰 상단 초록 표시가 남지 않도록)
  useEffect(() => {
    return () => {
      const s = streamRef.current;
      streamRef.current = null;
      s?.getTracks().forEach((t) => t.stop());
    };
  }, []);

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
      if (!v || v.readyState < 2 || !v.videoWidth) return null;
      return v;
    });
    return () => det.stop();
  }, [detectOn, demo, mode]);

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

  const startDrag = useCallback((e: React.PointerEvent) => {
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
  }, []);

  const startResize = useCallback((e: React.PointerEvent) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = wrap.getBoundingClientRect();
    const move = (ev: PointerEvent) => {
      const nx = (ev.clientX - rect.left) / rect.width;
      const ny = (ev.clientY - rect.top) / rect.height;
      setRoi((r) => {
        const w = Math.min(0.9, Math.max(0.12, nx - r.x));
        const h = Math.min(0.9, Math.max(0.1, ny - r.y));
        setSize(w);
        return { ...r, w: Math.min(w, 1 - r.x), h: Math.min(h, 1 - r.y) };
      });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }, []);

  const toggleDetect = useCallback(async () => {
    primeAudio();
    if (detectOn) {
      setDetectOn(false);
      return;
    }
    if (mode !== 'on' && mode !== 'demo') {
      const ok = await openCamera();
      if (!ok) return;
    }
    setDetectOn(true);
  }, [detectOn, mode, openCamera]);

  const flip = useCallback(async () => {
    const next: Facing = facing === 'environment' ? 'user' : 'environment';
    setFacing(next);
    if (mode === 'on' || mode === 'starting') await openCamera(next);
  }, [facing, mode, openCamera]);

  const copyLink = useCallback(() => {
    void navigator.clipboard?.writeText(window.location.href).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }, []);

  const sport = sportOf(state.sport);
  const recent = burst > 0 && Date.now() - burst < 700;

  return (
    <div className="flex flex-col gap-2.5">
      <div
        ref={wrapRef}
        className="relative h-[46vh] max-h-[540px] min-h-[250px] w-full overflow-hidden rounded-2xl border border-[var(--line)] bg-black"
      >
        {/* video 는 항상 DOM 에 두고(테스트 모드에서만 숨김) srcObject 를 붙인다 */}
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          preload="auto"
          disablePictureInPicture
          className={`absolute inset-0 h-full w-full object-cover ${demo ? 'invisible' : ''}`}
          style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }}
        />
        {demo && <div ref={holderRef} className="absolute inset-0" />}

        {/* 감지 영역 */}
        {(live || demo) && (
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
              골대 림을 여기에 · 끌어서 이동 · 모서리로 크기 조절
            </span>
            <span
              onPointerDown={startResize}
              className="absolute -bottom-3 -right-3 grid h-9 w-9 touch-none place-items-center rounded-full border-2 border-[#f97316] bg-black/70 text-[13px] text-white"
              aria-label="감지 영역 크기 조절"
            >
              ⤡
            </span>
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-semibold text-white/60">
              감지 영역
            </span>
          </div>
        )}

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

        {/* 카메라를 켜기 전 안내 + 시작 버튼 (iOS: 탭 안에서 getUserMedia 호출) */}
        {mode === 'off' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 bg-[#050a13]/92 px-5 text-center">
            {camError ? (
              <>
                <span className="text-2xl">📷</span>
                <p className="text-[13px] font-bold leading-snug text-[#fca5a5]">{camError.title}</p>
                <p className="text-[11px] leading-relaxed text-white/65">{camError.detail}</p>
                <div className="mt-1 flex w-full max-w-[320px] flex-col gap-1.5">
                  <button
                    onClick={() => void openCamera()}
                    className="tap h-11 rounded-xl bg-[#f97316] text-[13px] font-extrabold text-[#1a0f00]"
                  >
                    🔄 다시 시도
                  </button>
                  <div className="flex gap-1.5">
                    <button
                      onClick={copyLink}
                      className="tap h-10 flex-1 rounded-xl border border-[var(--line)] bg-white/5 text-[11px] font-bold text-white/85"
                    >
                      {copied ? '✅ 복사됨' : '🔗 링크 복사'}
                    </button>
                    <button
                      onClick={() => {
                        setMode('demo');
                        setCamError(null);
                      }}
                      className="tap h-10 flex-1 rounded-xl border border-[var(--line)] bg-white/5 text-[11px] font-bold text-white/85"
                    >
                      🧪 테스트 화면
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <span className="text-2xl">📷</span>
                <p className="text-[13px] font-bold text-white/90">카메라를 켜면 골대를 보고 자동으로 점수를 올립니다</p>
                <p className="text-[11px] leading-relaxed text-white/55">
                  아이폰 사파리는 아래 버튼을 직접 눌러야 카메라를 엽니다.
                  {isIosDevice() ? ' 권한 창이 뜨면 “허용”을 눌러 주세요.' : ''}
                </p>
                <button
                  onClick={() => void openCamera()}
                  className="tap mt-1 h-12 w-full max-w-[320px] rounded-xl bg-[#f97316] text-[14px] font-extrabold text-[#1a0f00]"
                >
                  📷 카메라 켜기
                </button>
                <button
                  onClick={() => setMode('demo')}
                  className="tap h-9 w-full max-w-[320px] rounded-xl border border-[var(--line)] bg-white/5 text-[11px] font-bold text-white/80"
                >
                  🧪 카메라 없이 테스트 화면 보기
                </button>
              </>
            )}
          </div>
        )}

        {mode === 'starting' && (
          <div className="absolute inset-0 z-20 grid place-items-center bg-black/80">
            <div className="text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-[#f97316]" />
              <p className="mt-3 text-[12px] font-semibold text-white/80">카메라 여는 중…</p>
              <p className="mt-1 text-[10px] text-white/50">권한 창이 뜨면 “허용”을 눌러 주세요</p>
            </div>
          </div>
        )}

        {/* 하단 조작 */}
        <div className="absolute inset-x-2 bottom-2 z-10 flex items-center justify-between gap-2">
          <button
            onClick={() => void flip()}
            className="tap rounded-xl bg-black/60 px-3 py-2 text-[11px] font-semibold text-white/90 backdrop-blur"
          >
            🔄 {facing === 'environment' ? '후면' : '전면'}
          </button>
          <button
            onClick={() => void toggleDetect()}
            className="tap flex-1 rounded-xl px-3 py-2 text-[12px] font-extrabold"
            style={{
              background: detectOn ? '#34d399' : '#f97316',
              color: detectOn ? '#052e16' : '#1a0f00',
            }}
          >
            {detectOn ? '● 자동 감지 중 — 끄기' : live || demo ? '▶ 자동 감지 시작' : '▶ 카메라 켜고 감지 시작'}
          </button>
          <button
            onClick={() => {
              if (demo) {
                setMode('off');
                void openCamera();
              } else {
                closeCamera();
                setMode('demo');
              }
            }}
            className="tap rounded-xl bg-black/60 px-3 py-2 text-[11px] font-semibold text-white/90 backdrop-blur"
          >
            {demo ? '📷 카메라' : '🧪 테스트'}
          </button>
        </div>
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
            onChange={(e) => { const v=Number(e.target.value); setSize(v); setRoi((r)=>({ ...r, w: Math.min(v,1-r.x), h: Math.min(v*0.75,1-r.y) })); }}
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
