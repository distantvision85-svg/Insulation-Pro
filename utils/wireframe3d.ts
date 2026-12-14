export type Vec3 = [number, number, number];
export interface Pt2 { x: number; y: number; }

export interface OrbitAngles {
  yaw: number;   // degrees around Y axis
  pitch: number; // degrees around X axis
}

export const DEFAULT_ORBIT: OrbitAngles = { yaw: 35, pitch: 28 };

export interface WirePolyline {
  pts: Pt2[];
  closed?: boolean;
  stroke: string;
  strokeWidth?: number;
  dash?: string;
  opacity?: number;
}

/**
 * Orthographic 3D orbit projection around origin with yaw (Y) then pitch (X).
 * Returns 2D screen coordinates (SVG +Y down) and depth z (positive = closer to viewer).
 */
export function orbitProject([x, y, z]: Vec3, yawDeg: number, pitchDeg: number): { x: number; y: number; z: number } {
  const yr = (yawDeg * Math.PI) / 180;
  const pr = (pitchDeg * Math.PI) / 180;
  const cy = Math.cos(yr), sy = Math.sin(yr);
  const cp = Math.cos(pr), sp = Math.sin(pr);

  // Rotate around Y (yaw)
  const x1 = x * cy - z * sy;
  const z1 = x * sy + z * cy;
  // Rotate around X (pitch)
  const y2 = y * cp - z1 * sp;
  const z2 = y * sp + z1 * cp;

  return { x: x1, y: -y2, z: z2 };
}

export function buildWireframeScene(
  rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[],
  maxWidth = 230,
  maxHeight = 165,
  orbit: OrbitAngles = DEFAULT_ORBIT
): { lines: WirePolyline[]; width: number; height: number } {
  let minX3 = Infinity, maxX3 = -Infinity;
  let minY3 = Infinity, maxY3 = -Infinity;
  let minZ3 = Infinity, maxZ3 = -Infinity;

  for (const l of rawLines) {
    for (const [x, y, z] of l.pts3) {
      if (x < minX3) minX3 = x;
      if (x > maxX3) maxX3 = x;
      if (y < minY3) minY3 = y;
      if (y > maxY3) maxY3 = y;
      if (z < minZ3) minZ3 = z;
      if (z > maxZ3) maxZ3 = z;
    }
  }
  if (!Number.isFinite(minX3)) {
    return { lines: [], width: 1, height: 1 };
  }

  const cx3 = (minX3 + maxX3) / 2;
  const cy3 = (minY3 + maxY3) / 2;
  const cz3 = (minZ3 + maxZ3) / 2;

  // Use fixed 3D bounding sphere radius so rotating never causes visual pulsing/zooming
  let maxRadius = 1e-3;
  for (const l of rawLines) {
    for (const [x, y, z] of l.pts3) {
      const r = Math.hypot(x - cx3, y - cy3, z - cz3);
      if (r > maxRadius) maxRadius = r;
    }
  }
  const scale = Math.min(maxWidth, maxHeight) / (2 * maxRadius);

  const projected = rawLines.map((l) => {
    const ptsProj = l.pts3.map(([x, y, z]) => orbitProject([x - cx3, y - cy3, z - cz3], orbit.yaw, orbit.pitch));
    const avgZ = ptsProj.length > 0 ? ptsProj.reduce((acc, p) => acc + p.z, 0) / ptsProj.length : 0;
    return { ...l, ptsProj, avgZ };
  });

  // Back-to-front painter's order with subtle depth cueing
  projected.sort((a, b) => a.avgZ - b.avgZ);

  const lines: WirePolyline[] = projected.map((l) => {
    const depthNorm = Math.max(-1, Math.min(1, l.avgZ / maxRadius));
    const depthFactor = 0.72 + 0.28 * ((depthNorm + 1) / 2);
    return {
      closed: l.closed,
      stroke: l.stroke,
      strokeWidth: l.strokeWidth,
      dash: l.dash,
      opacity: (l.opacity ?? 0.92) * depthFactor,
      pts: l.ptsProj.map((p) => ({
        x: p.x * scale,
        y: p.y * scale,
      })),
    };
  });

  const diameter = 2 * maxRadius * scale;
  return { lines, width: diameter, height: diameter };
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
