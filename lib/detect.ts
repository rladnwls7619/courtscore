'use client';

export type Roi = { x: number; y: number; w: number; h: number }; // 0~1 정규화

export type DetectorConfig = {
  sensitivity: number; // 0.1 ~ 1 (클수록 예민)
  cooldownMs: number;
  roi: Roi;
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

  private step(src: CanvasImageSource, t: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      ctx.drawImage(src, 0, 0, W, H);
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
    this.canvas.width = 640;
    this.canvas.height = 480;
    this.ctx = this.canvas.getContext('2d');
  }
  start() {
    this.t0 = performance.now();
    const draw = () => {
      const c = this.ctx;
      if (!c) return;
      const t = (performance.now() - this.t0) / 1000;
      c.fillStyle = '#0B1220';
      c.fillRect(0, 0, 640, 480);
      // 코트 배경
      c.strokeStyle = 'rgba(148,163,184,0.35)';
      c.lineWidth = 4;
      c.strokeRect(40, 40, 560, 400);
      // 골대
      c.strokeStyle = '#F97316';
      c.lineWidth = 10;
      c.beginPath();
      c.ellipse(320, 215, 120, 30, 0, 0, Math.PI * 2);
      c.stroke();
      // 공: 2.5초마다 림을 통과
      const cycle = t % 3;
      if (cycle < 1.2) {
        const p = cycle / 1.2;
        const y = 40 + p * 300;
        c.fillStyle = '#FBBF24';
        c.beginPath();
        c.arc(320 + Math.sin(p * 6) * 4, y, 46, 0, Math.PI * 2);
        c.fill();
      }
      // 노이즈(조명 깜빡임)
      c.fillStyle = `rgba(255,255,255,${0.01 + 0.01 * Math.sin(t * 9)})`;
      c.fillRect(0, 0, 640, 480);
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }
  get element(): HTMLCanvasElement {
    return this.canvas;
  }
}
