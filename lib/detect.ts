'use client';

export type Roi = { x: number; y: number; w: number; h: number }; // 0~1 정규화 (화면에 보이는 영상 기준)

export type DetectorConfig = {
  sensitivity: number; // 0.1 ~ 1 (클수록 예민)
  cooldownMs: number;
  roi: Roi;
  /** 영상이 보이는 영역의 가로/세로 비율 — object-fit: cover 로 잘리는 부분을 보정한다 */
  aspect: number;
};

export type DetectInfo = { ratio: number; at: number };

const W = 160;
const H = 120;
const PIXEL_DIFF = 26;

export class MotionDetector {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private prev: Uint8ClampedArray | null = null;
  private raf = 0;
  private lastRaf = 0;
  private config: DetectorConfig;
  private onDetect: (info: DetectInfo) => void;
  private hot = 0;
  private lastFire = 0;
  private running = false;

  constructor(onDetect: (info: DetectInfo) => void, config: DetectorConfig) {
    this.onDetect = onDetect;
    this.config = config;
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
  }

  update(config: Partial<DetectorConfig>) {
    this.config = { ...this.config, ...config };
  }

  start(getSource: () => CanvasImageSource | null) {
    if (this.running) return;
    this.running = true;
    const loop = (t: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      if (t - this.lastRaf < 70) return; // 약 14fps
      this.lastRaf = t;
      const src = getSource();
      if (!src || !this.ctx) return;
      this.step(src, t);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.prev = null;
    this.hot = 0;
  }

  /** 화면에 보이는 것과 같은 프레임을 160x120 으로 그린다 (cover 잘림 보정) */
  private drawCover(src: CanvasImageSource) {
    const ctx = this.ctx;
    if (!ctx) return;
    const srcW =
      (src as HTMLVideoElement).videoWidth || (src as HTMLCanvasElement).width || (src as ImageBitmap).width;
    const srcH =
      (src as HTMLVideoElement).videoHeight || (src as HTMLCanvasElement).height || (src as ImageBitmap).height;
    if (!srcW || !srcH) return;
    const srcAR = srcW / srcH;
    const dstAR = this.config.aspect > 0 ? this.config.aspect : W / H;
    if (srcAR > dstAR) {
      const w = srcH * dstAR;
      const x = (srcW - w) / 2;
      ctx.drawImage(src, x, 0, w, srcH, 0, 0, W, H);
    } else {
      const h = srcW / dstAR;
      const y = (srcH - h) / 2;
      ctx.drawImage(src, 0, y, srcW, h, 0, 0, W, H);
    }
  }

  private step(src: CanvasImageSource, t: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      this.drawCover(src);
    } catch {
      return;
    }
    const roi = this.config.roi;
    const x0 = Math.max(0, Math.floor(roi.x * W));
    const y0 = Math.max(0, Math.floor(roi.y * H));
    const w = Math.max(4, Math.min(W - x0, Math.floor(roi.w * W)));
    const h = Math.max(4, Math.min(H - y0, Math.floor(roi.h * H)));
    const img = ctx.getImageData(x0, y0, w, h).data;

    if (this.prev && this.prev.length === img.length) {
      let changed = 0;
      const total = w * h;
      for (let i = 0; i < img.length; i += 4) {
        const d =
          Math.abs(img[i] - this.prev[i]) +
          Math.abs(img[i + 1] - this.prev[i + 1]) +
          Math.abs(img[i + 2] - this.prev[i + 2]);
        if (d > PIXEL_DIFF * 3) changed += 1;
      }
      const ratio = changed / total;
      const trigger = 0.02 + (1 - Math.min(1, Math.max(0.1, this.config.sensitivity))) * 0.22;
      if (ratio > trigger) this.hot += 1;
      else this.hot = 0;

      if (this.hot >= 2 && t - this.lastFire > this.config.cooldownMs) {
        this.lastFire = t;
        this.hot = 0;
        this.onDetect({ ratio, at: Date.now() });
      }
    }
    this.prev = new Uint8ClampedArray(img);
  }
}

/** 카메라 없이 감지 로직을 확인하는 데모용 합성 화면 (공이 림을 지나가는 장면) */
export class DemoScene {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private t0 = performance.now();
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 600;
    this.canvas.height = 800;
    this.ctx = this.canvas.getContext('2d');
  }
  start() {
    this.t0 = performance.now();
    const draw = () => {
      const c = this.ctx;
      if (!c) return;
      const t = (performance.now() - this.t0) / 1000;
      c.fillStyle = '#0B1220';
      c.fillRect(0, 0, 600, 800);
      c.strokeStyle = 'rgba(148,163,184,0.35)';
      c.lineWidth = 4;
      c.strokeRect(40, 60, 520, 680);
      // 백보드
      c.fillStyle = 'rgba(226,232,240,0.12)';
      c.fillRect(210, 120, 180, 90);
      c.strokeRect(210, 120, 180, 90);
      // 림
      c.strokeStyle = '#F97316';
      c.lineWidth = 12;
      c.beginPath();
      c.ellipse(300, 400, 105, 28, 0, 0, Math.PI * 2);
      c.stroke();
      // 공: 3초마다 림을 통과
      const cycle = t % 3;
      if (cycle < 1.3) {
        const p = cycle / 1.3;
        const y = 260 + p * 300;
        c.fillStyle = '#FBBF24';
        c.beginPath();
        c.arc(300 + Math.sin(p * 7) * 6, y, 52, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(120,53,15,0.9)';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(300 + Math.sin(p * 7) * 6, y, 52, 0, Math.PI * 2);
        c.stroke();
      }
      // 림을 지나는 순간의 밝은 스치는 빛 — 데모 감지가 확실히 걸리게 하는 신호
      if (cycle > 0.42 && cycle < 0.64) {
        const k = (cycle - 0.42) / 0.22; // 0→1
        const alpha = 0.6 * Math.sin(k * Math.PI);
        c.fillStyle = `rgba(255,238,196,${alpha.toFixed(3)})`;
        c.beginPath();
        c.ellipse(300, 400, 150 + k * 40, 62 + k * 26, 0, 0, Math.PI * 2);
        c.fill();
      }
      // 조명 깜빡임(약한 노이즈)
      c.fillStyle = `rgba(255,255,255,${0.008 + 0.008 * Math.sin(t * 7)})`;
      c.fillRect(0, 0, 600, 800);
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }
  get element(): HTMLCanvasElement {
    return this.canvas;
  }
}
