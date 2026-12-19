export type Vec3 = [number, number, number];
export interface Pt2 { x: number; y: number; }

export interface OrbitAngles {
  yaw: number;   // degrees around Y axis
  pitch: number; // degrees around X axis
}

export const DEFAULT_ORBIT: OrbitAngles = { yaw: 35, pitch: 28 };

export const ORBIT_PRESETS: { id: 'iso' | 'front' | 'top' | 'side'; label: string; orbit: OrbitAngles }[] = [
  { id: 'iso', label: 'Iso', orbit: { yaw: 35, pitch: 28 } },
  { id: 'front', label: 'Front', orbit: { yaw: 0, pitch: 0 } },
  { id: 'top', label: 'Top', orbit: { yaw: 0, pitch: 88 } },
  { id: 'side', label: 'Side', orbit: { yaw: 90, pitch: 0 } },
];

export type ShadeTint = 'default' | 'steel' | 'insul' | 'jacket';

export interface RawWireLine {
  pts3: Vec3[];
  closed?: boolean;
  stroke: string;
  strokeWidth?: number;
  dash?: string;
  opacity?: number;
  /**
   * Optional shell group identifier. Rings with a loftGroup only loft shaded
   * quad strips with consecutive rings sharing the same loftGroup.
   * Set to 'none' to prevent a ring from lofting.
   */
  loftGroup?: string;
  /** Optional metallic tint for shaded loft faces. */
  shadeTint?: ShadeTint;
}

export interface WirePolyline {
  pts: Pt2[];
  closed?: boolean;
  stroke: string;
  strokeWidth?: number;
  dash?: string;
  opacity?: number;
  isHidden?: boolean;
  avgZ?: number;
}

export interface ShadedFace {
  pts: Pt2[];
  fill: string;
  stroke?: string;
  opacity: number;
  avgZ: number;
}

export interface WireframeScene {
  lines: WirePolyline[];
  faces: ShadedFace[];
  width: number;
  height: number;
}

interface ProjPt3 {
  x: number;
  y: number;
  z: number;
}

const LIGHT_X = -0.35;
const LIGHT_Y = -0.45;
const LIGHT_Z = 0.82;

/**
 * Orthographic 3D orbit projection around origin with yaw (Y) then pitch (X).
 * Returns 2D screen coordinates (SVG +Y down) and depth z (positive = closer to viewer).
 */
export function orbitProject([x, y, z]: Vec3, yawDeg: number, pitchDeg: number): ProjPt3 {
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

function computeQuadDiffuse(a0: ProjPt3, a1: ProjPt3, b1: ProjPt3, b0: ProjPt3): number | null {
  // Edge vectors in projected space (SVG +Y is down, so negate Y for right-hand normal)
  const ux = a1.x - a0.x, uy = -(a1.y - a0.y), uz = a1.z - a0.z;
  const vx = b0.x - a0.x, vy = -(b0.y - a0.y), vz = b0.z - a0.z;
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const nLen = Math.hypot(nx, ny, nz);
  if (nLen < 1e-6) return null;
  nx /= nLen; ny /= nLen; nz /= nLen;

  // Flip normal toward viewer for double-sided sheet metal shells
  if (nz < 0) {
    nx = -nx; ny = -ny; nz = -nz;
  }
  return Math.max(0.18, Math.min(1, nx * LIGHT_X + ny * LIGHT_Y + nz * LIGHT_Z));
}

function computeShadeFill(diffuse: number, daylightMode: boolean, tint: ShadeTint = 'default'): { fill: string; opacity: number } {
  if (tint === 'insul') {
    const r = daylightMode ? Math.round(195 + diffuse * 55) : Math.round(150 + diffuse * 95);
    const g = daylightMode ? Math.round(125 + diffuse * 65) : Math.round(85 + diffuse * 85);
    const b = daylightMode ? Math.round(25 + diffuse * 35) : Math.round(15 + diffuse * 30);
    return {
      fill: `rgb(${Math.min(255, r)}, ${Math.min(255, g)}, ${Math.min(255, b)})`,
      opacity: daylightMode ? 0.24 + diffuse * 0.22 : 0.18 + diffuse * 0.24,
    };
  }
  if (tint === 'steel') {
    const s = daylightMode ? Math.round(110 + diffuse * 80) : Math.round(55 + diffuse * 85);
    return {
      fill: `rgb(${s}, ${Math.min(255, s + 6)}, ${Math.min(255, s + 14)})`,
      opacity: daylightMode ? 0.28 + diffuse * 0.2 : 0.22 + diffuse * 0.22,
    };
  }
  if (tint === 'jacket') {
    const r = daylightMode ? Math.round(30 + diffuse * 75) : Math.round(18 + diffuse * 55);
    const g = daylightMode ? Math.round(115 + diffuse * 85) : Math.round(95 + diffuse * 95);
    const b = daylightMode ? Math.round(185 + diffuse * 65) : Math.round(155 + diffuse * 95);
    return {
      fill: `rgb(${Math.min(255, r)}, ${Math.min(255, g)}, ${Math.min(255, b)})`,
      opacity: daylightMode ? 0.22 + diffuse * 0.22 : 0.16 + diffuse * 0.24,
    };
  }
  // Default metallic slate-blue shading (adapts cleanly to dark blueprint vs daylight mode)
  const shade = daylightMode
    ? Math.round(145 + diffuse * 85)
    : Math.round(35 + diffuse * 95);
  return {
    fill: daylightMode
      ? `rgb(${Math.max(100, shade - 30)}, ${Math.max(120, shade - 10)}, ${Math.min(255, shade + 15)})`
      : `rgb(${Math.max(15, shade - 18)}, ${Math.min(220, shade + 18)}, ${Math.min(255, shade + 48)})`,
    opacity: daylightMode ? 0.24 + diffuse * 0.22 : 0.16 + diffuse * 0.24,
  };
}

function loftRingPair(
  ringA: { ptsProj: ProjPt3[]; closed?: boolean; shadeTint?: ShadeTint },
  ringB: { ptsProj: ProjPt3[]; closed?: boolean; shadeTint?: ShadeTint },
  scale: number,
  daylightMode: boolean,
  faces: ShadedFace[]
): void {
  const n = ringA.ptsProj.length;
  if (n !== ringB.ptsProj.length || n < 2) return;
  const wrap = Boolean(ringA.closed && ringB.closed);
  const segCount = wrap ? n : n - 1;
  const tint = ringA.shadeTint ?? ringB.shadeTint ?? 'default';

  for (let i = 0; i < segCount; i++) {
    const j = wrap ? (i + 1) % n : i + 1;
    const a0 = ringA.ptsProj[i];
    const a1 = ringA.ptsProj[j];
    const b1 = ringB.ptsProj[j];
    const b0 = ringB.ptsProj[i];

    const diffuse = computeQuadDiffuse(a0, a1, b1, b0);
    if (diffuse === null) continue;
    const avgZ = (a0.z + a1.z + b1.z + b0.z) / 4;
    const { fill, opacity } = computeShadeFill(diffuse, daylightMode, tint);

    faces.push({
      pts: [
        { x: a0.x * scale, y: a0.y * scale },
        { x: a1.x * scale, y: a1.y * scale },
        { x: b1.x * scale, y: b1.y * scale },
        { x: b0.x * scale, y: b0.y * scale },
      ],
      fill,
      opacity,
      avgZ,
    });
  }
}

/**
 * Build an orthographic 3D scene with optional shaded translucent surfaces
 * synthesized between consecutive matching rings, plus hidden-line tagging.
 */
export function buildWireframeScene(
  rawLines: RawWireLine[],
  maxWidth = 230,
  maxHeight = 165,
  orbit: OrbitAngles = DEFAULT_ORBIT,
  options?: { shaded?: boolean; hiddenLines?: boolean; daylightMode?: boolean }
): WireframeScene {
  const shaded = options?.shaded ?? true;
  const hiddenLines = options?.hiddenLines ?? true;
  const daylightMode = options?.daylightMode ?? false;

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
    return { lines: [], faces: [], width: 1, height: 1 };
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

  // Synthesize translucent shaded quad strips between matching rings
  const faces: ShadedFace[] = [];
  if (shaded) {
    // 1. Explicitly grouped rings (supports both closed >= 4 rings and open >= 2 cutaway arcs)
    const grouped = new Map<string, typeof projected>();
    for (const p of projected) {
      if (!p.loftGroup || p.loftGroup === 'none') continue;
      const minPts = p.closed ? 4 : 2;
      if (p.ptsProj.length < minPts) continue;
      const list = grouped.get(p.loftGroup) ?? [];
      list.push(p);
      grouped.set(p.loftGroup, list);
    }
    for (const rings of grouped.values()) {
      for (let r = 0; r < rings.length - 1; r++) {
        loftRingPair(rings[r], rings[r + 1], scale, daylightMode, faces);
      }
    }

    // 2. Legacy ungrouped closed rings (>= 4 pts, spatially adjacent)
    const ungroupedClosed = projected.filter(
      (p) => p.loftGroup === undefined && p.closed && p.ptsProj.length >= 4
    );
    for (let r = 0; r < ungroupedClosed.length - 1; r++) {
      const ringA = ungroupedClosed[r];
      const ringB = ungroupedClosed[r + 1];
      if (ringA.ptsProj.length !== ringB.ptsProj.length) continue;
      const dist0 = Math.hypot(
        ringA.pts3[0][0] - ringB.pts3[0][0],
        ringA.pts3[0][1] - ringB.pts3[0][1],
        ringA.pts3[0][2] - ringB.pts3[0][2]
      );
      if (dist0 > maxRadius * 1.98) continue;
      loftRingPair(ringA, ringB, scale, daylightMode, faces);
    }

    faces.sort((a, b) => a.avgZ - b.avgZ);
  }

  // Back-to-front painter's order with subtle depth cueing & hidden-line tagging
  projected.sort((a, b) => a.avgZ - b.avgZ);

  const lines: WirePolyline[] = projected
    .filter((l) => (l.opacity ?? 0.92) > 0)
    .map((l) => {
      const depthNorm = Math.max(-1, Math.min(1, l.avgZ / maxRadius));
      const isHidden = hiddenLines && !l.closed && depthNorm < -0.18;
      const depthFactor = isHidden ? 0.36 : 0.72 + 0.28 * ((depthNorm + 1) / 2);
      return {
        closed: l.closed,
        stroke: l.stroke,
        strokeWidth: isHidden ? Math.max(0.65, (l.strokeWidth ?? 1.2) * 0.72) : l.strokeWidth,
        dash: isHidden ? '3 2.5' : l.dash,
        opacity: (l.opacity ?? 0.92) * depthFactor,
        isHidden,
        avgZ: l.avgZ,
        pts: l.ptsProj.map((p) => ({
          x: p.x * scale,
          y: p.y * scale,
        })),
      };
    });

  const diameter = 2 * maxRadius * scale;
  return { lines, faces, width: diameter, height: diameter };
}

/**
 * Interactive 2D <-> 3D Roll/Fold preview for ordinate-based sheet-metal patterns.
 * foldProgress = 0 -> completely flat 2D sheet; foldProgress = 1 -> rolled 360° 3D shell.
 */
export function buildRollFoldScene(
  ordinates: { label: string; value: number }[],
  stretchoutIn: number,
  lapIn: number,
  foldProgress: number,
  orbit: OrbitAngles = DEFAULT_ORBIT,
  options?: { selectedIndex?: number | null; shaded?: boolean; daylightMode?: boolean }
): WireframeScene {
  const t = Math.max(0, Math.min(1, Number.isFinite(foldProgress) ? foldProgress : 0));
  const vals = ordinates.length >= 2 ? ordinates.map((o) => Math.max(0.5, Number(o.value) || 1)) : [6, 8, 10, 8, 6, 8, 10, 8, 6];
  const n = vals.length;
  const W = Math.max(4, Number.isFinite(stretchoutIn) && stretchoutIn > 0 ? stretchoutIn : 24);
  const lap = Math.max(0, Math.min(W * 0.25, Number.isFinite(lapIn) ? lapIn : 1.5));
  const maxH = Math.max(...vals, 2);
  const daylightMode = options?.daylightMode ?? false;

  // Total angular sweep: 0.001 rad (flat) to 2*pi (closed cylinder)
  const thetaTotal = Math.max(0.001, t * Math.PI * 2);
  const R = W / thetaTotal;

  const mapPoint = (s: number, yVal: number): Vec3 => {
    const sCentered = s - W / 2;
    if (t < 0.005) {
      return [sCentered, yVal - maxH / 2, 0];
    }
    const theta = (sCentered / W) * thetaTotal;
    const zShift = R * (1 - Math.cos(thetaTotal / 2)) * 0.5;
    const x = R * Math.sin(theta);
    const z = R * (Math.cos(theta) - 1) + zShift;
    return [x, yVal - maxH / 2, z];
  };

  const basePts: Vec3[] = [];
  const topPts: Vec3[] = [];
  const rawLines: RawWireLine[] = [];

  for (let i = 0; i < n; i++) {
    const s = (i / (n - 1)) * W;
    const bPt = mapPoint(s, 0);
    const tPt = mapPoint(s, vals[i]);
    basePts.push(bPt);
    topPts.push(tPt);

    const isSelected = options?.selectedIndex === i;
    rawLines.push({
      pts3: [bPt, tPt],
      stroke: isSelected ? '#f59e0b' : (daylightMode ? '#0284c7' : '#38bdf8'),
      strokeWidth: isSelected ? 2.6 : 0.9,
      opacity: isSelected ? 1 : 0.72,
    });
  }

  // Base edge (straight square-up edge)
  rawLines.push({
    pts3: basePts,
    stroke: daylightMode ? '#0f172a' : '#e2e8f0',
    strokeWidth: 1.5,
  });

  // Top cut curve (bold rose)
  rawLines.push({
    pts3: topPts,
    stroke: '#f43f5e',
    strokeWidth: 2.2,
  });

  // Lap allowance flap at end of sheet
  const hasLap = lap > 0.05;
  const lapEndBase = hasLap ? mapPoint(W + lap, 0) : null;
  const lapEndTop = hasLap ? mapPoint(W + lap, vals[n - 1]) : null;
  if (hasLap && lapEndBase && lapEndTop) {
    rawLines.push({
      pts3: [basePts[n - 1], lapEndBase, lapEndTop, topPts[n - 1]],
      stroke: '#3b82f6',
      strokeWidth: 1.4,
      dash: '4 2',
      opacity: 0.9,
    });
  }

  // Single-pass bounding sphere calculation shared by lines and shaded quads
  let minX3 = Infinity, maxX3 = -Infinity;
  let minY3 = Infinity, maxY3 = -Infinity;
  let minZ3 = Infinity, maxZ3 = -Infinity;
  for (const l of rawLines) {
    for (const [x, y, z] of l.pts3) {
      if (x < minX3) minX3 = x; if (x > maxX3) maxX3 = x;
      if (y < minY3) minY3 = y; if (y > maxY3) maxY3 = y;
      if (z < minZ3) minZ3 = z; if (z > maxZ3) maxZ3 = z;
    }
  }
  const cx3 = (minX3 + maxX3) / 2;
  const cy3 = (minY3 + maxY3) / 2;
  const cz3 = (minZ3 + maxZ3) / 2;
  let maxRadius = 1e-3;
  for (const l of rawLines) {
    for (const [x, y, z] of l.pts3) {
      const r = Math.hypot(x - cx3, y - cy3, z - cz3);
      if (r > maxRadius) maxRadius = r;
    }
  }
  const scale = Math.min(215, 165) / (2 * maxRadius);
  const proj = (v: Vec3): ProjPt3 => orbitProject([v[0] - cx3, v[1] - cy3, v[2] - cz3], orbit.yaw, orbit.pitch);

  const projectedLines = rawLines.map((l) => {
    const ptsProj = l.pts3.map(proj);
    const avgZ = ptsProj.length > 0 ? ptsProj.reduce((acc, p) => acc + p.z, 0) / ptsProj.length : 0;
    return { ...l, ptsProj, avgZ };
  });
  projectedLines.sort((a, b) => a.avgZ - b.avgZ);

  const hiddenLines = t > 0.35;
  const lines: WirePolyline[] = projectedLines.map((l) => {
    const depthNorm = Math.max(-1, Math.min(1, l.avgZ / maxRadius));
    const isHidden = hiddenLines && !l.closed && depthNorm < -0.18;
    const depthFactor = isHidden ? 0.36 : 0.72 + 0.28 * ((depthNorm + 1) / 2);
    return {
      closed: l.closed,
      stroke: l.stroke,
      strokeWidth: isHidden ? Math.max(0.65, (l.strokeWidth ?? 1.2) * 0.72) : l.strokeWidth,
      dash: isHidden ? '3 2.5' : l.dash,
      opacity: (l.opacity ?? 0.92) * depthFactor,
      isHidden,
      avgZ: l.avgZ,
      pts: l.ptsProj.map((p) => ({ x: p.x * scale, y: p.y * scale })),
    };
  });

  // Surface-normal directional metallic lighting for rolled sheet panels + lap flap
  const faces: ShadedFace[] = [];
  if (options?.shaded !== false) {
    const baseProj = basePts.map(proj);
    const topProj = topPts.map(proj);
    for (let i = 0; i < n - 1; i++) {
      const a0 = baseProj[i];
      const a1 = baseProj[i + 1];
      const b1 = topProj[i + 1];
      const b0 = topProj[i];
      const diffuse = computeQuadDiffuse(a0, a1, b1, b0) ?? 0.55;
      const avgZ = (a0.z + a1.z + b1.z + b0.z) / 4;
      const isHighlight = options?.selectedIndex === i || options?.selectedIndex === i + 1;
      const { fill, opacity } = isHighlight
        ? { fill: '#f59e0b', opacity: 0.36 }
        : computeShadeFill(diffuse, daylightMode, 'jacket');

      faces.push({
        pts: [
          { x: a0.x * scale, y: a0.y * scale },
          { x: a1.x * scale, y: a1.y * scale },
          { x: b1.x * scale, y: b1.y * scale },
          { x: b0.x * scale, y: b0.y * scale },
        ],
        fill,
        opacity,
        avgZ,
      });
    }

    if (hasLap && lapEndBase && lapEndTop) {
      const a0 = baseProj[n - 1];
      const a1 = proj(lapEndBase);
      const b1 = proj(lapEndTop);
      const b0 = topProj[n - 1];
      const diffuse = computeQuadDiffuse(a0, a1, b1, b0) ?? 0.55;
      const avgZ = (a0.z + a1.z + b1.z + b0.z) / 4;
      faces.push({
        pts: [
          { x: a0.x * scale, y: a0.y * scale },
          { x: a1.x * scale, y: a1.y * scale },
          { x: b1.x * scale, y: b1.y * scale },
          { x: b0.x * scale, y: b0.y * scale },
        ],
        fill: daylightMode ? '#2563eb' : '#3b82f6',
        opacity: 0.16 + diffuse * 0.18,
        avgZ,
      });
    }

    faces.sort((a, b) => a.avgZ - b.avgZ);
  }

  const diameter = 2 * maxRadius * scale;
  return { lines, faces, width: diameter, height: diameter };
}

/** Project unit X, Y, Z axes for the 3D orientation triad gizmo. */
export function projectAxisTriad(orbit: OrbitAngles, length = 14): {
  axis: 'X' | 'Y' | 'Z';
  x: number;
  y: number;
  z: number;
  color: string;
}[] {
  const axes: { axis: 'X' | 'Y' | 'Z'; vec: Vec3; color: string }[] = [
    { axis: 'X', vec: [1, 0, 0], color: '#f43f5e' },
    { axis: 'Y', vec: [0, 1, 0], color: '#10b981' },
    { axis: 'Z', vec: [0, 0, 1], color: '#38bdf8' },
  ];
  return axes
    .map((a) => {
      const p = orbitProject(a.vec, orbit.yaw, orbit.pitch);
      return {
        axis: a.axis,
        x: Number((p.x * length).toFixed(2)),
        y: Number((p.y * length).toFixed(2)),
        z: p.z,
        color: a.color,
      };
    })
    .sort((a, b) => a.z - b.z);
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

/**
 * 3-Layer Concentric Cutaway 3D Model:
 * Bare steel pipe core (inner) + Insulation wall (middle, 270° cutaway) + Outer jacketing shell (240° cutaway)
 * with color-coded heel/throat/lap seam markers and per-layer shaded shells.
 */
export function buildCutawayPipeScene(
  bareOdIn: number,
  insulThkIn: number,
  orbit: OrbitAngles = DEFAULT_ORBIT,
  daylightMode = false
): WireframeScene {
  const rPipe = Math.max(0.75, (Number.isFinite(bareOdIn) && bareOdIn > 0 ? bareOdIn : 6.625) / 2);
  const thk = Math.max(0.25, Number.isFinite(insulThkIn) && insulThkIn > 0 ? insulThkIn : 1.5);
  const rInsul = rPipe + thk;
  const rJacket = rInsul + Math.max(0.08, thk * 0.08);
  const halfLen = Math.max(rJacket * 1.45, 6);

  const arcRing = (y: number, r: number, startDeg: number, endDeg: number, segs = 24): Vec3[] => {
    const pts: Vec3[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = ((startDeg + ((endDeg - startDeg) * i) / segs) * Math.PI) / 180;
      pts.push([r * Math.cos(a), y, r * Math.sin(a)]);
    }
    return pts;
  };

  const rawLines: RawWireLine[] = [
    // Inner bare steel pipe (full 360° core extending slightly beyond insulation)
    { pts3: circleXZ(0, -halfLen * 1.12, 0, rPipe, 24), closed: true, loftGroup: 'pipe', shadeTint: 'steel', stroke: daylightMode ? '#475569' : '#94a3b8', strokeWidth: 1.5 },
    { pts3: circleXZ(0, halfLen * 1.12, 0, rPipe, 24), closed: true, loftGroup: 'pipe', shadeTint: 'steel', stroke: daylightMode ? '#475569' : '#94a3b8', strokeWidth: 1.5 },
    { pts3: [[rPipe, -halfLen * 1.12, 0], [rPipe, halfLen * 1.12, 0]], stroke: daylightMode ? '#475569' : '#94a3b8', strokeWidth: 1.0 },
    { pts3: [[-rPipe, -halfLen * 1.12, 0], [-rPipe, halfLen * 1.12, 0]], stroke: daylightMode ? '#475569' : '#94a3b8', strokeWidth: 1.0 },

    // Insulation wall (cut away front 90° window: 45° to 315°, open-arc shaded loft)
    { pts3: arcRing(-halfLen * 0.92, rInsul, 45, 315, 22), loftGroup: 'insul', shadeTint: 'insul', stroke: '#f59e0b', strokeWidth: 1.6 },
    { pts3: arcRing(halfLen * 0.92, rInsul, 45, 315, 22), loftGroup: 'insul', shadeTint: 'insul', stroke: '#f59e0b', strokeWidth: 1.6 },
    // Cutaway radial cross-section walls showing insulation thickness
    {
      pts3: [
        [rPipe * Math.cos(Math.PI / 4), -halfLen * 0.92, rPipe * Math.sin(Math.PI / 4)],
        [rInsul * Math.cos(Math.PI / 4), -halfLen * 0.92, rInsul * Math.sin(Math.PI / 4)],
        [rInsul * Math.cos(Math.PI / 4), halfLen * 0.92, rInsul * Math.sin(Math.PI / 4)],
        [rPipe * Math.cos(Math.PI / 4), halfLen * 0.92, rPipe * Math.sin(Math.PI / 4)],
      ],
      closed: true,
      loftGroup: 'none',
      stroke: '#f59e0b',
      strokeWidth: 1.3,
    },
    {
      pts3: [
        [rPipe * Math.cos(-Math.PI / 4), -halfLen * 0.92, rPipe * Math.sin(-Math.PI / 4)],
        [rInsul * Math.cos(-Math.PI / 4), -halfLen * 0.92, rInsul * Math.sin(-Math.PI / 4)],
        [rInsul * Math.cos(-Math.PI / 4), halfLen * 0.92, rInsul * Math.sin(-Math.PI / 4)],
        [rPipe * Math.cos(-Math.PI / 4), halfLen * 0.92, rPipe * Math.sin(-Math.PI / 4)],
      ],
      closed: true,
      loftGroup: 'none',
      stroke: '#f59e0b',
      strokeWidth: 1.3,
    },

    // Outer jacketing shell (cut away wider front window: 70° to 290°, open-arc shaded loft)
    { pts3: arcRing(-halfLen * 0.72, rJacket, 70, 290, 20), loftGroup: 'jacket', shadeTint: 'jacket', stroke: daylightMode ? '#0369a1' : '#38bdf8', strokeWidth: 1.9 },
    { pts3: arcRing(halfLen * 0.72, rJacket, 70, 290, 20), loftGroup: 'jacket', shadeTint: 'jacket', stroke: daylightMode ? '#0369a1' : '#38bdf8', strokeWidth: 1.9 },
    // Lap seam marker at 180° (watershed / CLR seam)
    { pts3: [[-rJacket, -halfLen * 0.72, 0], [-rJacket, halfLen * 0.72, 0]], stroke: '#f43f5e', strokeWidth: 2.2, dash: '5 2' },
  ];

  return buildWireframeScene(rawLines, 210, 175, orbit, {
    shaded: true,
    hiddenLines: true,
    daylightMode,
  });
}
