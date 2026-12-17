export interface Pt2D {
  x: number;
  y: number;
}

export interface TriangulatedPattern {
  outline: Pt2D[];
  foldLines: [Pt2D, Pt2D][];
  seamLines: [Pt2D, Pt2D][];
  lapOutline: Pt2D[];
  minX: number;
  minY: number;
  width: number;
  height: number;
}

function dist3(a: [number, number, number], b: [number, number, number]): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Exact 2D circle-circle intersection.
 * Returns the intersection point on the chosen side (+1 = left of p1->p2, -1 = right of p1->p2).
 */
export function intersectCircles(p1: Pt2D, r1: number, p2: Pt2D, r2: number, side: 1 | -1): Pt2D {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-9) {
    return { x: p1.x + r1, y: p1.y };
  }
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const hSq = Math.max(0, r1 * r1 - a * a);
  const h = Math.sqrt(hSq);
  const xm = p1.x + (a * dx) / d;
  const ym = p1.y + (a * dy) / d;
  const rx = (-dy * h) / d;
  const ry = (dx * h) / d;
  return side === 1
    ? { x: xm + rx, y: ym + ry }
    : { x: xm - rx, y: ym - ry };
}

function normalizePattern(
  outline: Pt2D[],
  foldLines: [Pt2D, Pt2D][],
  seamLines: [Pt2D, Pt2D][],
  lapOutline: Pt2D[]
): TriangulatedPattern {
  const allPts = [...outline, ...lapOutline];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of allPts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  if (!Number.isFinite(minX)) {
    minX = 0; minY = 0; maxX = 1; maxY = 1;
  }
  const shift = (p: Pt2D): Pt2D => ({ x: p.x - minX, y: p.y - minY });
  return {
    outline: outline.map(shift),
    foldLines: foldLines.map(([a, b]) => [shift(a), shift(b)]),
    seamLines: seamLines.map(([a, b]) => [shift(a), shift(b)]),
    lapOutline: lapOutline.map(shift),
    minX: 0,
    minY: 0,
    width: Math.max(0.1, maxX - minX),
    height: Math.max(0.1, maxY - minY),
  };
}

function addTangentLap(bEnd: Pt2D, tEnd: Pt2D, lap: number): { lapOutline: Pt2D[]; seam: [Pt2D, Pt2D] } {
  const dx = tEnd.x - bEnd.x;
  const dy = tEnd.y - bEnd.y;
  const len = Math.hypot(dx, dy) || 1;
  // Right-hand outward normal of (bEnd -> tEnd)
  const nx = dy / len;
  const ny = -dx / len;
  const bLap = { x: bEnd.x + nx * lap, y: bEnd.y + ny * lap };
  const tLap = { x: tEnd.x + nx * lap, y: tEnd.y + ny * lap };
  return {
    lapOutline: [bEnd, bLap, tLap, tEnd],
    seam: [bEnd, tEnd],
  };
}

/**
 * Samples a point at normalized arc-length fraction t in [0, 1] around a stadium / obround
 * of major length L (along X) and minor width W (along Y), starting at (+L/2, 0) going CCW.
 */
export function sampleObroundPoint(ovalL: number, ovalW: number, t: number): Pt2D {
  const W = Math.max(1, Math.min(ovalL, ovalW));
  const L = Math.max(W, ovalL);
  const r = W / 2;
  const straight = Math.max(0, L - W);
  const halfS = straight / 2;
  const qArc = (Math.PI / 2) * r;
  const perim = Math.PI * W + 2 * straight;
  const frac = ((t % 1) + 1) % 1;
  let s = frac * perim;

  // 1. Upper-right quarter arc: angle 0 -> pi/2
  if (s <= qArc) {
    const a = s / r;
    return { x: halfS + r * Math.cos(a), y: r * Math.sin(a) };
  }
  s -= qArc;

  // 2. Top straight side: x from +halfS -> -halfS, y = +r
  if (s <= straight) {
    return { x: halfS - s, y: r };
  }
  s -= straight;

  // 3. Left semicircle: angle pi/2 -> 3pi/2
  if (s <= 2 * qArc) {
    const a = Math.PI / 2 + s / r;
    return { x: -halfS + r * Math.cos(a), y: r * Math.sin(a) };
  }
  s -= 2 * qArc;

  // 4. Bottom straight side: x from -halfS -> +halfS, y = -r
  if (s <= straight) {
    return { x: -halfS + s, y: -r };
  }
  s -= straight;

  // 5. Lower-right quarter arc: angle 3pi/2 -> 2pi
  const a = (3 * Math.PI) / 2 + Math.min(qArc, s) / r;
  return { x: halfS + r * Math.cos(a), y: r * Math.sin(a) };
}

/**
 * True 2D triangulation unfolding for Concentric & Eccentric Reducers.
 * Unfolds exact element lengths E_i and diagonal lengths D_i between large (d1) and small (d2) circles.
 */
export function unfoldReducerPattern(
  d1: number,
  d2: number,
  height: number,
  offset: number,
  divisions = 24,
  lap = 1.5
): TriangulatedPattern & { diagonals: number[]; elements: number[]; bottomChord: number; topChord: number } {
  const N = Math.max(8, divisions);
  const r1 = d1 / 2;
  const r2 = d2 / 2;
  const h = Math.max(0.5, height);

  const B3: [number, number, number][] = [];
  const T3: [number, number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const phi = (i * 2 * Math.PI) / N;
    B3.push([r1 * Math.cos(phi), r1 * Math.sin(phi), 0]);
    T3.push([r2 * Math.cos(phi) + offset, r2 * Math.sin(phi), h]);
  }

  const bottomChord = 2 * r1 * Math.sin(Math.PI / N);
  const topChord = 2 * r2 * Math.sin(Math.PI / N);
  const elements: number[] = [];
  const diagonals: number[] = [];

  for (let i = 0; i <= N; i++) {
    elements.push(dist3(B3[i], T3[i]));
    if (i < N) {
      diagonals.push(dist3(B3[i], T3[i + 1]));
    }
  }

  const bPts: Pt2D[] = [{ x: 0, y: 0 }];
  const tPts: Pt2D[] = [{ x: 0, y: elements[0] }];
  const foldLines: [Pt2D, Pt2D][] = [];

  for (let i = 0; i < N; i++) {
    const bi = bPts[i];
    const ti = tPts[i];
    // T_{i+1} is to the RIGHT (-1) of vector B_i -> T_i
    const tNext = intersectCircles(bi, diagonals[i], ti, topChord, -1);
    // B_{i+1} is to the RIGHT (-1) of vector B_i -> T_{i+1}
    const bNext = intersectCircles(bi, bottomChord, tNext, elements[i + 1], -1);

    tPts.push(tNext);
    bPts.push(bNext);
    foldLines.push([bi, tNext]);
    foldLines.push([bNext, tNext]);
  }

  const outline: Pt2D[] = [...bPts, ...[...tPts].reverse()];
  const { lapOutline, seam } = lap > 0
    ? addTangentLap(bPts[N], tPts[N], lap)
    : { lapOutline: [], seam: [bPts[N], tPts[N]] as [Pt2D, Pt2D] };

  const norm = normalizePattern(outline, foldLines, lap > 0 ? [seam] : [], lapOutline);
  return { ...norm, diagonals, elements, bottomChord, topChord };
}

/**
 * True 2D triangulation unfolding for Stadium / Obround Oval-to-Round transitions.
 * Pairs equal-arc-length stations around the obround base (L × W) with equal stations
 * around the top round collar (roundD) at vertical elevation height, unfolding exact
 * true-length elements and diagonals into a full flat pattern with tangent seam lap.
 */
export function unfoldOvalToRoundPattern(
  ovalL: number,
  ovalW: number,
  roundD: number,
  height: number,
  divisions = 16,
  lap = 1.5
): TriangulatedPattern & {
  elements: number[];
  diagonals: number[];
  basePerimeter: number;
  topPerimeter: number;
} {
  const N = Math.max(12, Math.round(divisions / 4) * 4);
  const W = Math.max(2, Math.min(ovalL, ovalW));
  const L = Math.max(W, ovalL);
  const rTop = Math.max(1, roundD) / 2;
  const h = Math.max(0.5, height);
  const straight = Math.max(0, L - W);
  const basePerimeter = Math.PI * W + 2 * straight;
  const topPerimeter = Math.PI * (rTop * 2);

  const B3: [number, number, number][] = [];
  const T3: [number, number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const frac = i / N;
    const bp = i === N ? sampleObroundPoint(L, W, 0) : sampleObroundPoint(L, W, frac);
    const phi = frac * 2 * Math.PI;
    B3.push([bp.x, bp.y, 0]);
    T3.push([rTop * Math.cos(phi), rTop * Math.sin(phi), h]);
  }

  const topChord = 2 * rTop * Math.sin(Math.PI / N);
  const elements: number[] = [];
  const diagonals: number[] = [];
  const baseChords: number[] = [];

  for (let i = 0; i <= N; i++) {
    elements.push(dist3(B3[i], T3[i]));
    if (i < N) {
      diagonals.push(dist3(B3[i], T3[i + 1]));
      baseChords.push(dist3(B3[i], B3[i + 1]));
    }
  }

  const bPts: Pt2D[] = [{ x: 0, y: 0 }];
  const tPts: Pt2D[] = [{ x: 0, y: elements[0] }];
  const foldLines: [Pt2D, Pt2D][] = [];

  for (let i = 0; i < N; i++) {
    const bi = bPts[i];
    const ti = tPts[i];
    const tNext = intersectCircles(bi, diagonals[i], ti, topChord, -1);
    const bNext = intersectCircles(bi, baseChords[i], tNext, elements[i + 1], -1);
    tPts.push(tNext);
    bPts.push(bNext);
    foldLines.push([bi, tNext]);
    foldLines.push([bNext, tNext]);
  }

  const outline: Pt2D[] = [...bPts, ...[...tPts].reverse()];
  const { lapOutline, seam } = lap > 0
    ? addTangentLap(bPts[N], tPts[N], lap)
    : { lapOutline: [], seam: [bPts[N], tPts[N]] as [Pt2D, Pt2D] };

  const norm = normalizePattern(outline, foldLines, lap > 0 ? [seam] : [], lapOutline);
  return { ...norm, elements, diagonals, basePerimeter, topPerimeter };
}

/**
 * True 2D triangulation unfolding for Square-to-Round transitions.
 * Splits cleanly at back-side center seam (0, -L/2) -> (offX, -r) and unfolds
 * all 4 flat side triangles + 4 corner cones around the full 360° perimeter.
 */
export function unfoldSquareToRoundPattern(
  baseW: number,
  baseL: number,
  topD: number,
  height: number,
  offX = 0,
  lap = 1.5,
  divisions = 12
): TriangulatedPattern {
  const hw = baseW / 2;
  const hl = baseL / 2;
  const r = topD / 2;
  const h = Math.max(0.5, height);
  const N = Math.max(8, Math.round(divisions / 4) * 4);
  const q = N / 4;

  // N points around top circle starting at -90 deg (bottom/back center) going CCW
  const T3: [number, number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / N;
    T3.push([r * Math.cos(ang) + offX, r * Math.sin(ang), h]);
  }
  const topChord = 2 * r * Math.sin(Math.PI / N);

  // Base points in CCW order starting & ending at back-side midpoint M0
  const M0: [number, number, number] = [0, -hl, 0];
  const C1: [number, number, number] = [hw, -hl, 0];  // Bottom-Right
  const C2: [number, number, number] = [hw, hl, 0];   // Top-Right
  const C3: [number, number, number] = [-hw, hl, 0];  // Top-Left
  const C4: [number, number, number] = [-hw, -hl, 0]; // Bottom-Left

  // Start seam edge vertically: M0 -> T0
  const seamLen = dist3(M0, T3[0]);
  const bPts: Pt2D[] = [{ x: 0, y: 0 }];
  const tPts: Pt2D[] = [{ x: 0, y: seamLen }];
  const foldLines: [Pt2D, Pt2D][] = [];

  let curB3 = M0;
  let curB2 = bPts[0];
  let curTIdx = 0;
  let curT2 = tPts[0];

  const advanceBaseTo = (nextB3: [number, number, number]) => {
    const baseStep = dist3(curB3, nextB3);
    const tl = dist3(nextB3, T3[curTIdx]);
    // nextB2 is to the RIGHT (-1) of curB2 -> curT2
    const nextB2 = intersectCircles(curB2, baseStep, curT2, tl, -1);
    bPts.push(nextB2);
    foldLines.push([nextB2, curT2]);
    curB3 = nextB3;
    curB2 = nextB2;
  };

  const advanceTopFan = (steps: number) => {
    for (let s = 0; s < steps; s++) {
      const nextTIdx = curTIdx + 1;
      const tl = dist3(curB3, T3[nextTIdx]);
      // nextT2 is to the RIGHT (-1) of curB2 -> curT2
      const nextT2 = intersectCircles(curB2, tl, curT2, topChord, -1);
      tPts.push(nextT2);
      foldLines.push([curB2, nextT2]);
      curTIdx = nextTIdx;
      curT2 = nextT2;
    }
  };

  // Unfold full 360° sequence:
  // Half back side -> C1 -> Q1 fan (0..3) -> C2 -> Q2 fan (3..6) -> C3 -> Q3 fan (6..9) -> C4 -> Q4 fan (9..12) -> M0
  advanceBaseTo(C1);
  advanceTopFan(q);
  advanceBaseTo(C2);
  advanceTopFan(q);
  advanceBaseTo(C3);
  advanceTopFan(q);
  advanceBaseTo(C4);
  advanceTopFan(q);
  advanceBaseTo(M0);

  const outline: Pt2D[] = [...bPts, ...[...tPts].reverse()];
  const { lapOutline, seam } = lap > 0
    ? addTangentLap(curB2, curT2, lap)
    : { lapOutline: [], seam: [curB2, curT2] as [Pt2D, Pt2D] };

  return normalizePattern(outline, foldLines, lap > 0 ? [seam] : [], lapOutline);
}
