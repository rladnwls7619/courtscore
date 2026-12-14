/** 팀 색상이 어두우면(검정 계열) 화면에서 보이도록 밝게 보정한 강조색을 돌려줍니다. */
export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0');
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function mix(hex: string, target: [number, number, number], ratio: number): string {
  const [r, g, b] = hexToRgb(hex);
  const out = [r, g, b].map((v, i) => Math.round(v + (target[i] - v) * ratio));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** 테두리·버튼에 쓰는 강조색 */
export function accentOf(hex: string): string {
  const lum = luminance(hex);
  if (lum < 0.16) return mix(hex, [148, 163, 184], 0.72); // 거의 검정 → 회청색
  if (lum < 0.3) return mix(hex, [226, 232, 240], 0.55); // 어두운 남색 → 밝게
  return hex;
}

/** 카드 위 팀 이름 글자색 */
export function nameColorOf(hex: string): string {
  const lum = luminance(hex);
  return lum < 0.45 ? '#e8eef8' : hex;
}

export function withAlpha(hex: string, alpha: string): string {
  return `${accentOf(hex)}${alpha}`;
}
