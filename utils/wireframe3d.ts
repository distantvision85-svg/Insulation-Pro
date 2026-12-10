export type Vec3 = [number, number, number];
export interface Pt2 { x: number; y: number; }

const COS30 = Math.cos(Math.PI / 6);
const SIN30 = 0.5;

/**
 * Standard technical isometric projection:
 * +X goes down-right, +Z goes down-left, +Y goes straight up.
 */
export function isoProject([x, y, z]: Vec3): Pt2 {
  return {
    x: (x - z) * COS30,
    y: -y + (x + z) * SIN30,
  };
}

export interface WirePolyline {
  pts: Pt2[];
  closed?: boolean;
  stroke: string;
  strokeWidth?: number;
  dash?: string;
  opacity?: number;
}

export function buildWireframeScene(
  rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[],
  maxWidth = 230,
  maxHeight = 165
): { lines: WirePolyline[]; width: number; height: number } {
  const projected = rawLines.map((l) => ({
    ...l,
    pts: l.pts3.map(isoProject),
  }));

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const l of projected) {
    for (const p of l.pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
  }
  if (!Number.isFinite(minX)) {
    return { lines: [], width: 1, height: 1 };
  }
  const rawW = Math.max(1e-3, maxX - minX);
  const rawH = Math.max(1e-3, maxY - minY);
  const scale = Math.min(maxWidth / rawW, maxHeight / rawH);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const lines: WirePolyline[] = projected.map((l) => ({
    closed: l.closed,
    stroke: l.stroke,
    strokeWidth: l.strokeWidth,
    dash: l.dash,
    opacity: l.opacity,
    pts: l.pts.map((p) => ({
      x: (p.x - cx) * scale,
      y: (p.y - cy) * scale,
    })),
  }));

  return { lines, width: rawW * scale, height: rawH * scale };
}

export function ptsToPath(pts: Pt2[], closed = false): string {
  if (pts.length === 0) return '';
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  return closed ? `${d} Z` : d;
}

/** Generate a 3D circle in the XZ plane at height y with center (cx, y, cz). */
export function circleXZ(cx: number, y: number, cz: number, r: number, segs = 28): Vec3[] {
  const pts: Vec3[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push([cx + r * Math.cos(a), y, cz + r * Math.sin(a)]);
  }
  return pts;
}

/** Generate a 3D circle in the YZ plane at x with center (x, cy, cz). */
export function circleYZ(x: number, cy: number, cz: number, r: number, segs = 28): Vec3[] {
  const pts: Vec3[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push([x, cy + r * Math.cos(a), cz + r * Math.sin(a)]);
  }
  return pts;
}
