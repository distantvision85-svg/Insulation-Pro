import { AppSettings, CalculationResult, LayoutParams, Ordinate } from '../types';
import { resolveEndCapDims } from '../features/layout/modules/endCapModule';
import { formatLength, formatResultValue } from './units';
import { Pt2D, TriangulatedPattern, unfoldOvalToRoundPattern, unfoldReducerPattern, unfoldSquareToRoundPattern } from './triangulation';
import { calculateValveBoxSpec, CatalogComponentType, PressureClass } from './pipingCatalog';
import { calculateRectDuctSpec, calculateTankHeadSpec, HeadProfileType } from './vesselCalc';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractStretchoutInches(params: LayoutParams, results: CalculationResult[], ordinates: Ordinate[]): number {
  for (const r of results) {
    if (/stretchout/i.test(r.label)) {
      const n = typeof r.value === 'number' ? r.value : parseFloat(String(r.value));
      if (!isNaN(n) && n > 0) return n;
    }
  }
  const od = (params.mainDiameter || 6.625) + 2 * (params.insulationThickness ?? params.thickness ?? 1.5);
  const lap = params.lap ?? 1.5;
  return Math.max(6, Math.PI * od + lap);
}

function extractConeGeometry(results: CalculationResult[]): { largeR: number; smallR: number; angleDeg: number } | null {
  let largeR = 0;
  let smallR = 0;
  let angleDeg = 0;
  for (const r of results) {
    const n = typeof r.value === 'number' ? r.value : parseFloat(String(r.value));
    if (isNaN(n)) continue;
    if (/Pattern Radius \(R|Cut Slant Radius \(s|Slant Radius \(s\)/i.test(r.label)) largeR = n;
    else if (/Pattern Radius \(r/i.test(r.label)) smallR = n;
    else if (/Radial Arc Angle|Sector Angle \(θ/i.test(r.label)) angleDeg = n;
  }
  if (largeR > 0 && angleDeg > 0) {
    return { largeR, smallR: Math.max(0, smallR), angleDeg: Math.min(359, angleDeg) };
  }
  return null;
}

function getTriangulatedPattern(params: LayoutParams): TriangulatedPattern | null {
  const lap = Math.max(0, params.lap ?? 1.5);
  if (params.type === 'reducer') {
    const rawD1 = params.mainDiameter || 8.625;
    const rawD2 = params.branchDiameter && params.branchDiameter < rawD1 ? params.branchDiameter : Math.min(rawD1, 6.625);
    const insul = Math.max(0, params.insulationThickness ?? 1.5);
    const d1 = rawD1 + insul * 2;
    const d2 = rawD2 + insul * 2;
    const h = Math.max(0.5, params.height || 12);
    const off = params.offset || 0;
    const ordCount = params.ordinateCount || 12;
    return unfoldReducerPattern(d1, d2, h, off, ordCount, lap);
  }
  if (params.type === 'oblique-cone') {
    const insul = Math.max(0, params.insulationThickness ?? params.thickness ?? 1.5);
    const d1 = (params.mainDiameter || 12) + 2 * insul;
    const d2 = Math.max(1.5, (params.branchDiameter || 5) + 2 * insul);
    const h = Math.max(2, params.height || 12);
    const off = params.offset ?? 4.0;
    const ordCount = params.ordinateCount || 12;
    return unfoldReducerPattern(d1, d2, h, off, ordCount, lap);
  }
  if (params.type === 'square-to-round') {
    const insul = Math.max(0, params.insulationThickness ?? 0);
    const baseW = (params.sideLength || 10) + 2 * insul;
    const baseL = (params.sideWidth || 10) + 2 * insul;
    const topD = (params.branchDiameter || 6) + 2 * insul;
    const h = Math.max(0.5, params.height || 12);
    const ordCount = Math.max(8, Math.round((params.ordinateCount || 12) / 4) * 4);
    return unfoldSquareToRoundPattern(baseW, baseL, topD, h, params.offset || 0, lap, ordCount);
  }
  if (params.type === 'oval-to-round') {
    const insul = Math.max(0, params.insulationThickness ?? params.thickness ?? 1.5);
    const ovalL = Math.max(4, (params.sideLength || 14) + 2 * insul);
    const ovalW = Math.max(2, Math.min(ovalL, (params.sideWidth || 8) + 2 * insul));
    const roundD = Math.max(2, (params.branchDiameter || 6) + 2 * insul);
    const h = Math.max(2, params.height || 12);
    const ordCount = Math.max(12, Math.round((params.ordinateCount || 12) / 4) * 4);
    return unfoldOvalToRoundPattern(ovalL, ovalW, roundD, h, ordCount, lap);
  }
  return null;
}

export interface TeeHeaderOpening {
  pts: Pt2D[];
  length: number;
  arcWidth: number;
  angleDeg: number;
}

export function computeTeeHeaderOpening(params: LayoutParams, steps = 48): TeeHeaderOpening | null {
  if (params.type !== 'tee') return null;
  const mainOD = params.mainDiameter || 6.625;
  const branchOD = params.branchDiameter || 4.5;
  const insul = Math.max(0, params.insulationThickness ?? 1.5);
  const mainR = (mainOD + 2 * insul) / 2;
  const brR = Math.min((branchOD + 2 * insul) / 2, mainR);
  if (mainR <= 0 || brR <= 0) return null;

  const angDeg = Math.min(90, Math.max(30, params.angle ?? 90));
  const angRad = (angDeg * Math.PI) / 180;
  const sinA = Math.sin(angRad);
  const cotA = Math.cos(angRad) / sinA;

  const raw: Pt2D[] = [];
  for (let k = 0; k < steps; k++) {
    const phi = (k / steps) * Math.PI * 2;
    const z = brR * Math.sin(phi);
    const u = brR * Math.cos(phi);
    const arcY = mainR * Math.asin(Math.max(-1, Math.min(1, z / mainR)));
    const ySurf = Math.sqrt(Math.max(0, mainR * mainR - z * z));
    const axialX = (u / sinA) + ((mainR - ySurf) * cotA);
    raw.push({ x: axialX, y: arcY });
  }

  const minX = Math.min(...raw.map(pt => pt.x));
  const maxX = Math.max(...raw.map(pt => pt.x));
  const minY = Math.min(...raw.map(pt => pt.y));
  const maxY = Math.max(...raw.map(pt => pt.y));

  return {
    pts: raw.map(pt => ({ x: pt.x - minX, y: pt.y - minY })),
    length: Math.max(0.1, maxX - minX),
    arcWidth: Math.max(0.1, maxY - minY),
    angleDeg: angDeg,
  };
}

export function buildDxfContent(
  params: LayoutParams,
  results: CalculationResult[],
  ordinates: Ordinate[],
  unitSystem: 'imperial' | 'metric' = 'imperial'
): string {
  const isMetric = unitSystem === 'metric';
  const scale = isMetric ? 25.4 : 1;
  const insUnits = isMetric ? '4' : '1'; // 1 = inches, 4 = millimeters

  const lines: string[] = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$INSUNITS', '70', insUnits,
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES'
  ];

  const addLine = (x1: number, y1: number, x2: number, y2: number, layer = 'PATTERN') => {
    lines.push(
      '0', 'LINE',
      '8', layer,
      '10', (x1 * scale).toFixed(4), '20', (y1 * scale).toFixed(4), '30', '0.0',
      '11', (x2 * scale).toFixed(4), '21', (y2 * scale).toFixed(4), '31', '0.0'
    );
  };

  const addPolygon = (pts: Pt2D[], layer: string) => {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      addLine(a.x, a.y, b.x, b.y, layer);
    }
  };

  const addArc = (cx: number, cy: number, radius: number, startDeg: number, endDeg: number, layer = 'OUTLINE') => {
    lines.push(
      '0', 'ARC',
      '8', layer,
      '10', (cx * scale).toFixed(4), '20', (cy * scale).toFixed(4), '30', '0.0',
      '40', (radius * scale).toFixed(4),
      '50', startDeg.toFixed(4),
      '51', endDeg.toFixed(4)
    );
  };

  const addCircle = (cx: number, cy: number, radius: number, layer = 'OUTLINE') => {
    lines.push(
      '0', 'CIRCLE',
      '8', layer,
      '10', (cx * scale).toFixed(4), '20', (cy * scale).toFixed(4), '30', '0.0',
      '40', (radius * scale).toFixed(4)
    );
  };

  // 1. True 2D Triangulated Flat Pattern (Reducer & Square-to-Round)
  const tri = getTriangulatedPattern(params);
  if (tri) {
    addPolygon(tri.outline, 'OUTLINE');
    if (tri.lapOutline.length > 0) {
      addPolygon(tri.lapOutline, 'SEAM_ALLOWANCE');
    }
    for (const [a, b] of tri.foldLines) {
      addLine(a.x, a.y, b.x, b.y, 'FOLD_LINE');
    }
    for (const [a, b] of tri.seamLines) {
      addLine(a.x, a.y, b.x, b.y, 'SEAM_LINE');
    }
    lines.push('0', 'ENDSEC', '0', 'EOF');
    return lines.join('\n') + '\n';
  }

  // 2. Radial arc sector export for cones / bevel endcaps / conical caps
  if (params.type === 'cone' || params.type === 'conical-cap') {
    const cone = extractConeGeometry(results);
    if (cone) {
      const { largeR, smallR, angleDeg } = cone;
      const rad = (angleDeg * Math.PI) / 180;
      addArc(0, 0, largeR, 0, angleDeg, 'OUTLINE');
      if (smallR > 0.05) {
        addArc(0, 0, smallR, 0, angleDeg, 'OUTLINE');
      }
      addLine(smallR, 0, largeR, 0, 'OUTLINE');
      addLine(
        smallR * Math.cos(rad),
        smallR * Math.sin(rad),
        largeR * Math.cos(rad),
        largeR * Math.sin(rad),
        'OUTLINE'
      );
      lines.push('0', 'ENDSEC', '0', 'EOF');
      return lines.join('\n') + '\n';
    }
  }

  // 2b. 1-PC Blind End Cap (Outer R + Bead + Crimp concentric circles)
  if (params.type === 'endcap-1pc') {
    const { jacketR: bendR, bead, beadR, cutR } = resolveEndCapDims(params);
    addCircle(0, 0, cutR, 'OUTLINE');
    if (bead > 0) addCircle(0, 0, beadR, 'BEAD_LINE');
    addCircle(0, 0, bendR, 'FOLD_LINE');
    lines.push('0', 'ENDSEC', '0', 'EOF');
    return lines.join('\n') + '\n';
  }

  // 2c. 2-PC Split Penetration End Cap (Part B w/ Lap + Part A w/ Hem)
  if (params.type === 'endcap-2pc') {
    const { pipeR, jacketR: bendR, bead, beadR, cutR, lap, hem } = resolveEndCapDims(params);
    // Piece 1: PART B (with full Lap tab past centerline)
    addArc(0, 0, cutR, 270, 90, 'OUTLINE');
    addArc(0, 0, pipeR, 270, 90, 'OUTLINE');
    if (bead > 0) addArc(0, 0, beadR, 270, 90, 'BEAD_LINE');
    addArc(0, 0, bendR, 270, 90, 'FOLD_LINE');
    addLine(-lap, cutR, 0, cutR, 'OUTLINE');
    addLine(-lap, -cutR, 0, -cutR, 'OUTLINE');
    addLine(-lap, pipeR, 0, pipeR, 'OUTLINE');
    addLine(-lap, -pipeR, 0, -pipeR, 'OUTLINE');
    addLine(-lap, pipeR, -lap, cutR, 'OUTLINE');
    addLine(-lap, -cutR, -lap, -pipeR, 'OUTLINE');
    addLine(0, pipeR, 0, cutR, 'SEAM_ALLOWANCE');
    addLine(0, -cutR, 0, -pipeR, 'SEAM_ALLOWANCE');
    // Piece 2: PART A (with Hem fold allowance along centerline, offset to the right)
    const ox = cutR + hem + 2.0;
    addArc(ox, 0, cutR, 270, 90, 'OUTLINE');
    addArc(ox, 0, pipeR, 270, 90, 'OUTLINE');
    if (bead > 0) addArc(ox, 0, beadR, 270, 90, 'BEAD_LINE');
    addArc(ox, 0, bendR, 270, 90, 'FOLD_LINE');
    if (hem > 0) {
      addLine(ox - hem, cutR, ox, cutR, 'OUTLINE');
      addLine(ox - hem, -cutR, ox, -cutR, 'OUTLINE');
      addLine(ox - hem, pipeR, ox, pipeR, 'OUTLINE');
      addLine(ox - hem, -pipeR, ox, -pipeR, 'OUTLINE');
      addLine(ox - hem, pipeR, ox - hem, cutR, 'OUTLINE');
      addLine(ox - hem, -cutR, ox - hem, -pipeR, 'OUTLINE');
      addLine(ox, pipeR, ox, cutR, 'HEM_LINE');
      addLine(ox, -cutR, ox, -pipeR, 'HEM_LINE');
    } else {
      addLine(ox, pipeR, ox, cutR, 'OUTLINE');
      addLine(ox, -cutR, ox, -pipeR, 'OUTLINE');
    }
    lines.push('0', 'ENDSEC', '0', 'EOF');
    return lines.join('\n') + '\n';
  }

  // 2d. ASME Valve / Flange Box (rectangular wrapper + 2-PC split end-disc half)
  if (params.type === 'valve-box') {
    const spec = calculateValveBoxSpec({
      nominal: params.nominal || params.mainNominal || '6',
      pressureClass: (params.pressureClass === 300 || params.pressureClass === 600 || params.pressureClass === 900 || params.pressureClass === 1500 ? params.pressureClass : 150) as PressureClass,
      componentType: (params.componentType as CatalogComponentType) || 'gate',
      insulationThickness: Math.max(0.5, params.insulationThickness ?? params.thickness ?? 1.5),
      boltPullClearance: params.boltPullClearance,
      lap: params.lap ?? 1.5,
    });
    const w = spec.wrapperStretchout;
    const h = spec.boxLength;
    const lap = params.lap ?? 1.5;
    // Box wrapper rectangle
    addLine(0, 0, w, 0, 'OUTLINE');
    addLine(w, 0, w, h, 'OUTLINE');
    addLine(w, h, 0, h, 'OUTLINE');
    addLine(0, h, 0, 0, 'OUTLINE');
    addLine(w - lap, 0, w - lap, h, 'SEAM_ALLOWANCE');
    // Centered bonnet cutout circle on top of wrapper for valves
    if (spec.hasBonnet && spec.bonnetDiameter > 0) {
      addCircle((w - lap) / 2, h / 2, spec.bonnetDiameter / 2, 'OUTLINE');
      if (spec.stemCutoutDiameter > 0) {
        addCircle((w - lap) / 2, h / 2, spec.stemCutoutDiameter / 2, 'FOLD_LINE');
      }
    }
    // End-disc 2-PC half placed to the right of wrapper
    const cx = w + 3;
    const cy = h / 2;
    addArc(cx, cy, spec.endDiscCutOD / 2, 270, 90, 'OUTLINE');
    addArc(cx, cy, spec.boxOD / 2, 270, 90, 'FOLD_LINE');
    addArc(cx, cy, spec.pipeJacketOD / 2, 270, 90, 'OUTLINE');
    lines.push('0', 'ENDSEC', '0', 'EOF');
    return lines.join('\n') + '\n';
  }

  // 2e. Tank Head Gore or Rectangular Duct Wrapper
  if (params.type === 'vessel-head') {
    if (params.vesselMode === 'rect-duct') {
      const duct = calculateRectDuctSpec({
        width: Number(params.sideWidth ?? 24),
        height: Number(params.sideLength ?? 18),
        lengthFt: Number(params.height ?? 10),
        insulationThickness: Number(params.insulationThickness ?? params.thickness ?? 2.0),
        cornerAllowance: Number(params.lap ?? 1.0),
      });
      const w = duct.stretchoutWidth;
      const h = 36;
      addLine(0, 0, w, 0, 'OUTLINE');
      addLine(w, 0, w, h, 'OUTLINE');
      addLine(w, h, 0, h, 'OUTLINE');
      addLine(0, h, 0, 0, 'OUTLINE');
      const b1 = duct.insulatedWidth;
      const b2 = duct.insulatedWidth + duct.insulatedHeight;
      const b3 = 2 * duct.insulatedWidth + duct.insulatedHeight;
      addLine(b1, 0, b1, h, 'FOLD_LINE');
      addLine(b2, 0, b2, h, 'FOLD_LINE');
      addLine(b3, 0, b3, h, 'FOLD_LINE');
      lines.push('0', 'ENDSEC', '0', 'EOF');
      return lines.join('\n') + '\n';
    }
    const head = calculateTankHeadSpec({
      bareDiameter: Number(params.mainDiameter ?? 48),
      insulationThickness: Number(params.insulationThickness ?? params.thickness ?? 2.0),
      headProfile: (params.headProfile as HeadProfileType) || '2to1-ellipsoidal',
      shellLengthFt: Number(params.height ?? 10),
      numGores: Number(params.numPieces ?? 12),
      lapAllowance: Number(params.lap ?? 1.5),
      stationCount: 12,
    });
    addLine(0, 0, 0, head.meridianLength, 'FOLD_LINE');
    for (let i = 0; i < head.stations.length - 1; i++) {
      const a = head.stations[i];
      const b = head.stations[i + 1];
      addLine(-a.halfWidth, a.arcFromBase, -b.halfWidth, b.arcFromBase, 'OUTLINE');
      addLine(a.halfWidth, a.arcFromBase, b.halfWidth, b.arcFromBase, 'OUTLINE');
    }
    const base = head.stations[0];
    if (base) addLine(-base.halfWidth, 0, base.halfWidth, 0, 'OUTLINE');
    lines.push('0', 'ENDSEC', '0', 'EOF');
    return lines.join('\n') + '\n';
  }

  // 2f. Expansion Joint / Bellows Cover (Wrapper + Seam + End Ring Collars)
  if (params.type === 'expansion-joint') {
    const insul = Math.max(0, params.insulationThickness ?? params.thickness ?? 2.0);
    const pipeOD = params.mainDiameter || 6.625;
    const bellowsOD = Math.max(pipeOD + 2, params.branchDiameter || pipeOD + 4.5);
    const coverOD = bellowsOD + 2 * insul;
    const coverLen = Math.max(6, (params.height || 12) + 6);
    const lap = Math.max(0, params.lap ?? 2.5);
    const flange = Math.max(0, params.beadCrimpAllowance ?? 0.625);
    const w = Math.PI * coverOD + lap;
    addLine(0, 0, w, 0, 'OUTLINE');
    addLine(w, 0, w, coverLen, 'OUTLINE');
    addLine(w, coverLen, 0, coverLen, 'OUTLINE');
    addLine(0, coverLen, 0, 0, 'OUTLINE');
    if (lap > 0) addLine(w - lap, 0, w - lap, coverLen, 'SEAM_ALLOWANCE');
    const outerR = (coverOD + 2 * flange) / 2;
    const bendR = coverOD / 2;
    const pipeR = (pipeOD + 2 * insul) / 2;
    const cx = w + outerR + 2;
    const cy = Math.max(outerR, coverLen / 2);
    addCircle(cx, cy, outerR, 'OUTLINE');
    addCircle(cx, cy, bendR, 'FOLD_LINE');
    addCircle(cx, cy, pipeR, 'OUTLINE');
    lines.push('0', 'ENDSEC', '0', 'EOF');
    return lines.join('\n') + '\n';
  }

  // 2g. Rectangular Duct Elbow (Cheek Arcs + Throat & Heel Wrappers)
  if (params.type === 'duct-elbow') {
    const insul = Math.max(0, params.insulationThickness ?? params.thickness ?? 1.5);
    const w = Math.max(4, (params.sideWidth || 16) + 2 * insul);
    const d = Math.max(4, (params.sideLength || 12) + 2 * insul);
    const rThroat = Math.max(2, params.radius ?? Math.round(w / 2));
    const rHeel = rThroat + w;
    const angle = Math.max(15, Math.min(180, params.angle || 90));
    const rad = (angle * Math.PI) / 180;
    const seam = Math.max(0, params.beadCrimpAllowance ?? 0.625);
    const throatLen = 2 * Math.PI * rThroat * (angle / 360);
    const heelLen = 2 * Math.PI * rHeel * (angle / 360);
    addArc(0, 0, rHeel, 0, angle, 'OUTLINE');
    addArc(0, 0, rThroat, 0, angle, 'OUTLINE');
    addLine(rThroat, 0, rHeel, 0, 'OUTLINE');
    addLine(rThroat * Math.cos(rad), rThroat * Math.sin(rad), rHeel * Math.cos(rad), rHeel * Math.sin(rad), 'OUTLINE');
    const wx = rHeel + 2;
    const wrapH = d + 2 * seam;
    addLine(wx, 0, wx + throatLen, 0, 'OUTLINE');
    addLine(wx + throatLen, 0, wx + throatLen, wrapH, 'OUTLINE');
    addLine(wx + throatLen, wrapH, wx, wrapH, 'OUTLINE');
    addLine(wx, wrapH, wx, 0, 'OUTLINE');
    if (seam > 0) {
      addLine(wx, seam, wx + throatLen, seam, 'SEAM_ALLOWANCE');
      addLine(wx, wrapH - seam, wx + throatLen, wrapH - seam, 'SEAM_ALLOWANCE');
    }
    const hy = wrapH + 2;
    addLine(wx, hy, wx + heelLen, hy, 'OUTLINE');
    addLine(wx + heelLen, hy, wx + heelLen, hy + wrapH, 'OUTLINE');
    addLine(wx + heelLen, hy + wrapH, wx, hy + wrapH, 'OUTLINE');
    addLine(wx, hy + wrapH, wx, hy, 'OUTLINE');
    if (seam > 0) {
      addLine(wx, hy + seam, wx + heelLen, hy + seam, 'SEAM_ALLOWANCE');
      addLine(wx, hy + wrapH - seam, wx + heelLen, hy + wrapH - seam, 'SEAM_ALLOWANCE');
    }
    lines.push('0', 'ENDSEC', '0', 'EOF');
    return lines.join('\n') + '\n';
  }

  // 3. Parallel-line stretchout export (Elbow, Tee, Bullhead, Offset, Specialty Saddles)
  const stretchout = extractStretchoutInches(params, results, ordinates);
  const lap = params.lap ?? 1.5;
  const bodyWidth = Math.max(1, stretchout - lap);
  const maxOrdRaw = ordinates.length > 0 ? Math.max(...ordinates.map((o) => o.value), 1) : 6;
  // Sleeve collar above saddle crown so station 1 never pinches to 0"
  const isSaddleType = ['tee', 'bullhead-tee', 'offset-tee', 'true-wye', 'pipe-on-cone', 'pipe-sphere', 'roof-flashing'].includes(params.type);
  const teeCollar = isSaddleType ? Math.max(2, Math.round(maxOrdRaw * 0.5 * 4) / 4) : 0;
  const maxOrd = maxOrdRaw + teeCollar;
  const lapLeft = params.type === 'gored-elbow' && params.lapDirection === 'left';
  const bodyX0 = lapLeft ? lap : 0;
  const bodyX1 = bodyX0 + bodyWidth;
  const crimpAllow = params.type === 'gored-elbow' ? Math.max(0, params.beadCrimpAllowance ?? 0.5) : 0;

  addLine(0, 0, stretchout, 0, 'OUTLINE');
  if (lap > 0) {
    addLine(lapLeft ? lap : bodyX1, 0, lapLeft ? lap : bodyX1, maxOrd, 'SEAM_ALLOWANCE');
  }
  const firstOrdY = (ordinates[0]?.value ?? maxOrdRaw) + teeCollar;
  const endOrdY = (ordinates[ordinates.length - 1]?.value ?? maxOrdRaw) + teeCollar;
  addLine(stretchout, 0, stretchout, endOrdY, 'OUTLINE');

  if (ordinates.length >= 2) {
    const step = bodyWidth / (ordinates.length - 1);
    addLine(0, 0, 0, firstOrdY, 'OUTLINE');
    if (lapLeft && lap > 0) {
      addLine(0, firstOrdY, lap, firstOrdY, 'OUTLINE');
    }
    for (let i = 0; i < ordinates.length; i++) {
      const x = bodyX0 + i * step;
      const y = ordinates[i].value + teeCollar;
      addLine(x, 0, x, y, 'ORDINATE');
      if (i > 0) {
        const prevX = bodyX0 + (i - 1) * step;
        const prevY = ordinates[i - 1].value + teeCollar;
        addLine(prevX, prevY, x, y, 'OUTLINE');
        if (crimpAllow > 0) {
          addLine(prevX, Math.max(0, prevY - crimpAllow), x, Math.max(0, y - crimpAllow), 'CRIMP_LINE');
        }
      }
    }
    if (!lapLeft && lap > 0) {
      addLine(bodyX1, endOrdY, stretchout, endOrdY, 'OUTLINE');
    }
    if (crimpAllow > 0) {
      addLine(0, crimpAllow, stretchout, crimpAllow, 'BEAD_LINE');
    }
  } else {
    addLine(0, 0, 0, maxOrd, 'OUTLINE');
    addLine(0, maxOrd, stretchout, maxOrd, 'OUTLINE');
  }

  // 3b. Universal Tee / Lateral Header Opening Cutout (FIG. 99)
  const teeOpening = computeTeeHeaderOpening(params, 48);
  if (teeOpening) {
    const yOff = maxOrd + 1.5;
    const shifted = teeOpening.pts.map(pt => ({ x: pt.x, y: pt.y + yOff }));
    addPolygon(shifted, 'HEADER_OPENING');
    // Axial & circumferential centerlines for field alignment
    addLine(0, yOff + teeOpening.arcWidth / 2, teeOpening.length, yOff + teeOpening.arcWidth / 2, 'CENTERLINE');
    addLine(teeOpening.length / 2, yOff, teeOpening.length / 2, yOff + teeOpening.arcWidth, 'CENTERLINE');
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n') + '\n';
}

export function downloadDxfPattern(
  params: LayoutParams,
  results: CalculationResult[],
  ordinates: Ordinate[],
  unitSystem: 'imperial' | 'metric' = 'imperial'
) {
  const dxf = buildDxfContent(params, results, ordinates, unitSystem);
  const blob = new Blob([dxf], { type: 'application/dxf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const suffix = unitSystem === 'metric' ? 'mm' : 'in';
  a.download = `insulation-pro-${params.type}-1to1-${suffix}.dxf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSvgPattern(svgElement: SVGSVGElement | null, fittingType: string) {
  if (!svgElement) return;
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('style', 'background:#020617');
  const serializer = new XMLSerializer();
  const svgString = '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(clone);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `insulation-pro-${fittingType}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildTiledPrintHtml(
  params: LayoutParams,
  results: CalculationResult[],
  ordinates: Ordinate[],
  settings: AppSettings
): string {
  const tileW = 7.25;
  const tileH = 9.25;
  const lap = params.lap ?? 1.5;
  const tri = getTriangulatedPattern(params);
  const cone = !tri && params.type === 'cone' ? extractConeGeometry(results) : null;

  let patternW = 0;
  let patternH = 0;
  let svgInner = '';
  let stretchoutLabel = '';

  if (tri) {
    patternW = tri.width + 0.4;
    patternH = tri.height + 0.4;
    stretchoutLabel = `Unfolded Flat Pattern: ${tri.width.toFixed(2)}" × ${tri.height.toFixed(2)}"`;
    const toSvgPath = (pts: Pt2D[]) =>
      pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x + 0.2).toFixed(4)},${(tri.height - p.y + 0.2).toFixed(4)}`).join(' ') + ' Z';
    const folds = tri.foldLines
      .map(([a, b]) => `<line x1="${(a.x + 0.2).toFixed(4)}" y1="${(tri.height - a.y + 0.2).toFixed(4)}" x2="${(b.x + 0.2).toFixed(4)}" y2="${(tri.height - b.y + 0.2).toFixed(4)}" stroke="#64748b" stroke-width="0.015" stroke-dasharray="0.06,0.06" />`)
      .join('');
    const seams = tri.seamLines
      .map(([a, b]) => `<line x1="${(a.x + 0.2).toFixed(4)}" y1="${(tri.height - a.y + 0.2).toFixed(4)}" x2="${(b.x + 0.2).toFixed(4)}" y2="${(tri.height - b.y + 0.2).toFixed(4)}" stroke="#ea580c" stroke-width="0.025" stroke-dasharray="0.12,0.08" />`)
      .join('');
    const lapSvg = tri.lapOutline.length > 0
      ? `<path d="${toSvgPath(tri.lapOutline)}" fill="none" stroke="#ea580c" stroke-width="0.02" stroke-dasharray="0.1,0.06" />`
      : '';
    svgInner = `${folds}${lapSvg}${seams}<path d="${toSvgPath(tri.outline)}" fill="none" stroke="#0f172a" stroke-width="0.03" />`;
  } else if (cone) {
    const { largeR, smallR, angleDeg } = cone;
    const rad = (angleDeg * Math.PI) / 180;
    const largeArc = angleDeg > 180 ? 1 : 0;
    const cx = largeR + 0.25;
    const cy = largeR + 0.25;
    const x1o = cx + largeR;
    const y1o = cy;
    const x2o = cx + largeR * Math.cos(rad);
    const y2o = cy + largeR * Math.sin(rad);
    const x1i = cx + smallR;
    const y1i = cy;
    const x2i = cx + smallR * Math.cos(rad);
    const y2i = cy + smallR * Math.sin(rad);

    patternW = largeR * 2 + 0.5;
    patternH = largeR * 2 + 0.5;
    stretchoutLabel = `Radial Arc: R=${largeR.toFixed(3)}", r=${smallR.toFixed(3)}", θ=${angleDeg.toFixed(1)}°`;
    const sectorPath = smallR > 0.05
      ? `M ${x1o.toFixed(4)},${y1o.toFixed(4)} A ${largeR.toFixed(4)},${largeR.toFixed(4)} 0 ${largeArc},1 ${x2o.toFixed(4)},${y2o.toFixed(4)} L ${x2i.toFixed(4)},${y2i.toFixed(4)} A ${smallR.toFixed(4)},${smallR.toFixed(4)} 0 ${largeArc},0 ${x1i.toFixed(4)},${y1i.toFixed(4)} Z`
      : `M ${cx.toFixed(4)},${cy.toFixed(4)} L ${x1o.toFixed(4)},${y1o.toFixed(4)} A ${largeR.toFixed(4)},${largeR.toFixed(4)} 0 ${largeArc},1 ${x2o.toFixed(4)},${y2o.toFixed(4)} Z`;
    svgInner = `
      <circle cx="${cx.toFixed(4)}" cy="${cy.toFixed(4)}" r="0.06" fill="#ea580c" />
      <line x1="${cx.toFixed(4)}" y1="${cy.toFixed(4)}" x2="${x1o.toFixed(4)}" y2="${y1o.toFixed(4)}" stroke="#94a3b8" stroke-width="0.015" stroke-dasharray="0.08,0.06" />
      <line x1="${cx.toFixed(4)}" y1="${cy.toFixed(4)}" x2="${x2o.toFixed(4)}" y2="${y2o.toFixed(4)}" stroke="#94a3b8" stroke-width="0.015" stroke-dasharray="0.08,0.06" />
      <path d="${sectorPath}" fill="none" stroke="#0f172a" stroke-width="0.03" />
    `;
  } else if (params.type === 'endcap-1pc') {
    const { jacketR: bendR, bead, crimp, beadR, cutR } = resolveEndCapDims(params);
    const cx = cutR + 0.25;
    const cy = cutR + 0.25;
    patternW = cutR * 2 + 0.5;
    patternH = cutR * 2 + 0.5;
    stretchoutLabel = `1-PC Cap Blank: Outer R=${bendR.toFixed(3)}", Bead=${bead.toFixed(3)}", Crimp=${crimp.toFixed(3)}", Cut R=${cutR.toFixed(3)}"`;
    svgInner = `
      <circle cx="${cx.toFixed(4)}" cy="${cy.toFixed(4)}" r="0.06" fill="#ea580c" />
      <circle cx="${cx.toFixed(4)}" cy="${cy.toFixed(4)}" r="${bendR.toFixed(4)}" fill="none" stroke="#10b981" stroke-width="0.02" stroke-dasharray="0.12,0.08" />
      ${bead > 0 ? `<circle cx="${cx.toFixed(4)}" cy="${cy.toFixed(4)}" r="${beadR.toFixed(4)}" fill="none" stroke="#0284c7" stroke-width="0.018" stroke-dasharray="0.08,0.06" />` : ''}
      <circle cx="${cx.toFixed(4)}" cy="${cy.toFixed(4)}" r="${cutR.toFixed(4)}" fill="none" stroke="#0f172a" stroke-width="0.03" />
    `;
  } else if (params.type === 'endcap-2pc') {
    const { pipeR, jacketR: bendR, bead, crimp, beadR, cutR, lap: splitLap, hem: partAHem } = resolveEndCapDims(params);
    const cxB = splitLap + 0.25;
    const cxA = cxB + cutR + partAHem + 0.75;
    const cy = cutR + 0.25;
    patternW = cxA + cutR + 0.25;
    patternH = cutR * 2 + 0.5;
    stretchoutLabel = `2-PC Cap (Part B Lap + Part A Hem): Outer R=${bendR.toFixed(3)}", Inner r=${pipeR.toFixed(3)}", Bead=${bead.toFixed(3)}", Crimp=${crimp.toFixed(3)}", A Hem=${partAHem.toFixed(3)}", B Lap=${splitLap.toFixed(3)}"`;
    const partBD = `M ${(cxB - splitLap).toFixed(4)},${(cy - cutR).toFixed(4)} L ${cxB.toFixed(4)},${(cy - cutR).toFixed(4)} A ${cutR.toFixed(4)},${cutR.toFixed(4)} 0 0,1 ${cxB.toFixed(4)},${(cy + cutR).toFixed(4)} L ${(cxB - splitLap).toFixed(4)},${(cy + cutR).toFixed(4)} L ${(cxB - splitLap).toFixed(4)},${(cy + pipeR).toFixed(4)} L ${cxB.toFixed(4)},${(cy + pipeR).toFixed(4)} A ${pipeR.toFixed(4)},${pipeR.toFixed(4)} 0 0,0 ${cxB.toFixed(4)},${(cy - pipeR).toFixed(4)} L ${(cxB - splitLap).toFixed(4)},${(cy - pipeR).toFixed(4)} Z`;
    const partAD = `M ${(cxA - partAHem).toFixed(4)},${(cy - cutR).toFixed(4)} L ${cxA.toFixed(4)},${(cy - cutR).toFixed(4)} A ${cutR.toFixed(4)},${cutR.toFixed(4)} 0 0,1 ${cxA.toFixed(4)},${(cy + cutR).toFixed(4)} L ${(cxA - partAHem).toFixed(4)},${(cy + cutR).toFixed(4)} L ${(cxA - partAHem).toFixed(4)},${(cy + pipeR).toFixed(4)} L ${cxA.toFixed(4)},${(cy + pipeR).toFixed(4)} A ${pipeR.toFixed(4)},${pipeR.toFixed(4)} 0 0,0 ${cxA.toFixed(4)},${(cy - pipeR).toFixed(4)} L ${(cxA - partAHem).toFixed(4)},${(cy - pipeR).toFixed(4)} Z`;
    svgInner = `
      <circle cx="${cxB.toFixed(4)}" cy="${cy.toFixed(4)}" r="0.06" fill="#0284c7" />
      <line x1="${cxB.toFixed(4)}" y1="${(cy - cutR).toFixed(4)}" x2="${cxB.toFixed(4)}" y2="${(cy + cutR).toFixed(4)}" stroke="#2563eb" stroke-width="0.02" stroke-dasharray="0.12,0.08" />
      <path d="M ${cxB.toFixed(4)},${(cy - bendR).toFixed(4)} A ${bendR.toFixed(4)},${bendR.toFixed(4)} 0 0,1 ${cxB.toFixed(4)},${(cy + bendR).toFixed(4)}" fill="none" stroke="#10b981" stroke-width="0.02" stroke-dasharray="0.12,0.08" />
      ${bead > 0 ? `<path d="M ${cxB.toFixed(4)},${(cy - beadR).toFixed(4)} A ${beadR.toFixed(4)},${beadR.toFixed(4)} 0 0,1 ${cxB.toFixed(4)},${(cy + beadR).toFixed(4)}" fill="none" stroke="#0284c7" stroke-width="0.018" stroke-dasharray="0.08,0.06" />` : ''}
      <path d="${partBD}" fill="none" stroke="#0f172a" stroke-width="0.03" />
      <circle cx="${cxA.toFixed(4)}" cy="${cy.toFixed(4)}" r="0.06" fill="#ea580c" />
      ${partAHem > 0 ? `<line x1="${cxA.toFixed(4)}" y1="${(cy - cutR).toFixed(4)}" x2="${cxA.toFixed(4)}" y2="${(cy + cutR).toFixed(4)}" stroke="#9333ea" stroke-width="0.02" stroke-dasharray="0.10,0.05,0.03,0.05" />` : ''}
      <path d="M ${cxA.toFixed(4)},${(cy - bendR).toFixed(4)} A ${bendR.toFixed(4)},${bendR.toFixed(4)} 0 0,1 ${cxA.toFixed(4)},${(cy + bendR).toFixed(4)}" fill="none" stroke="#10b981" stroke-width="0.02" stroke-dasharray="0.12,0.08" />
      ${bead > 0 ? `<path d="M ${cxA.toFixed(4)},${(cy - beadR).toFixed(4)} A ${beadR.toFixed(4)},${beadR.toFixed(4)} 0 0,1 ${cxA.toFixed(4)},${(cy + beadR).toFixed(4)}" fill="none" stroke="#0284c7" stroke-width="0.018" stroke-dasharray="0.08,0.06" />` : ''}
      <path d="${partAD}" fill="none" stroke="#0f172a" stroke-width="0.03" />
    `;
  } else if (params.type === 'valve-box') {
    const spec = calculateValveBoxSpec({
      nominal: params.nominal || params.mainNominal || '6',
      pressureClass: (params.pressureClass === 300 || params.pressureClass === 600 || params.pressureClass === 900 || params.pressureClass === 1500 ? params.pressureClass : 150) as PressureClass,
      componentType: (params.componentType as CatalogComponentType) || 'gate',
      insulationThickness: Math.max(0.5, params.insulationThickness ?? params.thickness ?? 1.5),
      boltPullClearance: params.boltPullClearance,
      lap,
      manufacturer: params.manufacturer,
      bonnetHeightOverride: params.bonnetHeight,
    });
    const ox = 0.25;
    const oy = 0.25;
    patternW = spec.wrapperStretchout + 0.5;
    patternH = spec.boxLength + 0.5;
    stretchoutLabel = `Valve Box Wrapper: ${spec.wrapperStretchout.toFixed(2)}" × ${spec.boxLength.toFixed(2)}" (Box OD ${spec.boxOD.toFixed(2)}")`;
    const bonnetCircle = spec.hasBonnet && spec.bonnetDiameter > 0
      ? `<circle cx="${(ox + (spec.wrapperStretchout - lap) / 2).toFixed(4)}" cy="${(oy + spec.boxLength / 2).toFixed(4)}" r="${(spec.bonnetDiameter / 2).toFixed(4)}" fill="none" stroke="#0f172a" stroke-width="0.03" />` +
        (spec.stemCutoutDiameter > 0
          ? `<circle cx="${(ox + (spec.wrapperStretchout - lap) / 2).toFixed(4)}" cy="${(oy + spec.boxLength / 2).toFixed(4)}" r="${(spec.stemCutoutDiameter / 2).toFixed(4)}" fill="none" stroke="#10b981" stroke-width="0.02" stroke-dasharray="0.1,0.06" />`
          : '')
      : '';
    svgInner = `
      <rect x="${ox}" y="${oy}" width="${spec.wrapperStretchout.toFixed(4)}" height="${spec.boxLength.toFixed(4)}" fill="none" stroke="#0f172a" stroke-width="0.03" />
      <line x1="${(ox + spec.wrapperStretchout - lap).toFixed(4)}" y1="${oy}" x2="${(ox + spec.wrapperStretchout - lap).toFixed(4)}" y2="${(oy + spec.boxLength).toFixed(4)}" stroke="#ea580c" stroke-width="0.02" stroke-dasharray="0.12,0.08" />
      ${bonnetCircle}
    `;
  } else if (params.type === 'expansion-joint') {
    const insul = Math.max(0, params.insulationThickness ?? params.thickness ?? 2.0);
    const pipeOD = params.mainDiameter || 6.625;
    const bellowsOD = Math.max(pipeOD + 2, params.branchDiameter || pipeOD + 4.5);
    const coverOD = bellowsOD + 2 * insul;
    const coverLen = Math.max(6, (params.height || 12) + 6);
    const ejLap = Math.max(0, params.lap ?? 2.5);
    const w = Math.PI * coverOD + ejLap;
    const ox = 0.25;
    const oy = 0.25;
    patternW = w + 0.5;
    patternH = coverLen + 0.5;
    stretchoutLabel = `Expansion Joint Wrapper: ${w.toFixed(2)}" × ${coverLen.toFixed(2)}" (Cover OD ${coverOD.toFixed(2)}")`;
    svgInner = `
      <rect x="${ox}" y="${oy}" width="${w.toFixed(4)}" height="${coverLen.toFixed(4)}" fill="none" stroke="#0f172a" stroke-width="0.03" />
      <line x1="${(ox + w - ejLap).toFixed(4)}" y1="${oy}" x2="${(ox + w - ejLap).toFixed(4)}" y2="${(oy + coverLen).toFixed(4)}" stroke="#ea580c" stroke-width="0.02" stroke-dasharray="0.12,0.08" />
    `;
  } else if (params.type === 'duct-elbow') {
    const insul = Math.max(0, params.insulationThickness ?? params.thickness ?? 1.5);
    const w = Math.max(4, (params.sideWidth || 16) + 2 * insul);
    const rThroat = Math.max(2, params.radius ?? Math.round(w / 2));
    const rHeel = rThroat + w;
    const angle = Math.max(15, Math.min(180, params.angle || 90));
    const rad = (angle * Math.PI) / 180;
    const largeArc = angle > 180 ? 1 : 0;
    const cx = 0.25;
    const cy = 0.25;
    const x1o = cx + rHeel;
    const y1o = cy;
    const x2o = cx + rHeel * Math.cos(rad);
    const y2o = cy + rHeel * Math.sin(rad);
    const x1i = cx + rThroat;
    const y1i = cy;
    const x2i = cx + rThroat * Math.cos(rad);
    const y2i = cy + rThroat * Math.sin(rad);
    patternW = rHeel + 0.75;
    patternH = rHeel + 0.75;
    stretchoutLabel = `Duct Elbow Cheek: r_t=${rThroat.toFixed(2)}", r_h=${rHeel.toFixed(2)}", θ=${angle.toFixed(1)}°`;
    const cheekPath = `M ${x1o.toFixed(4)},${y1o.toFixed(4)} A ${rHeel.toFixed(4)},${rHeel.toFixed(4)} 0 ${largeArc},1 ${x2o.toFixed(4)},${y2o.toFixed(4)} L ${x2i.toFixed(4)},${y2i.toFixed(4)} A ${rThroat.toFixed(4)},${rThroat.toFixed(4)} 0 ${largeArc},0 ${x1i.toFixed(4)},${y1i.toFixed(4)} Z`;
    svgInner = `
      <circle cx="${cx.toFixed(4)}" cy="${cy.toFixed(4)}" r="0.06" fill="#ea580c" />
      <path d="${cheekPath}" fill="none" stroke="#0f172a" stroke-width="0.03" />
    `;
  } else if (params.type === 'vessel-head') {
    if (params.vesselMode === 'rect-duct') {
      const duct = calculateRectDuctSpec({
        width: Number(params.sideWidth ?? 24),
        height: Number(params.sideLength ?? 18),
        lengthFt: Number(params.height ?? 10),
        insulationThickness: Number(params.insulationThickness ?? params.thickness ?? 2.0),
        cornerAllowance: Number(params.lap ?? 1.0),
      });
      const ox = 0.25;
      const oy = 0.25;
      const h = 36;
      patternW = duct.stretchoutWidth + 0.5;
      patternH = h + 0.5;
      stretchoutLabel = `Rect. Duct Wrapper (3-ft Section): ${duct.stretchoutWidth.toFixed(2)}" × 36.00"`;
      const b1 = ox + duct.insulatedWidth;
      const b2 = ox + duct.insulatedWidth + duct.insulatedHeight;
      const b3 = ox + 2 * duct.insulatedWidth + duct.insulatedHeight;
      svgInner = `
        <rect x="${ox}" y="${oy}" width="${duct.stretchoutWidth.toFixed(4)}" height="${h}" fill="none" stroke="#0f172a" stroke-width="0.03" />
        <line x1="${b1.toFixed(4)}" y1="${oy}" x2="${b1.toFixed(4)}" y2="${oy + h}" stroke="#10b981" stroke-width="0.02" stroke-dasharray="0.12,0.08" />
        <line x1="${b2.toFixed(4)}" y1="${oy}" x2="${b2.toFixed(4)}" y2="${oy + h}" stroke="#10b981" stroke-width="0.02" stroke-dasharray="0.12,0.08" />
        <line x1="${b3.toFixed(4)}" y1="${oy}" x2="${b3.toFixed(4)}" y2="${oy + h}" stroke="#10b981" stroke-width="0.02" stroke-dasharray="0.12,0.08" />
      `;
    } else {
      const head = calculateTankHeadSpec({
        bareDiameter: Number(params.mainDiameter ?? 48),
        insulationThickness: Number(params.insulationThickness ?? params.thickness ?? 2.0),
        headProfile: (params.headProfile as HeadProfileType) || '2to1-ellipsoidal',
        shellLengthFt: Number(params.height ?? 10),
        numGores: Number(params.numPieces ?? 12),
        lapAllowance: Number(params.lap ?? 1.5),
        stationCount: 12,
      });
      const cx = head.baseGoreWidth / 2 + 0.25;
      const yBase = head.meridianLength + 0.25;
      patternW = head.baseGoreWidth + 0.5;
      patternH = head.meridianLength + 0.5;
      stretchoutLabel = `Tank Head Gore (Cut ${head.numGores}×): Base ${head.baseGoreWidth.toFixed(2)}" × Arc ${head.meridianLength.toFixed(2)}"`;
      const leftPts = head.stations.map(s => `${(cx - s.halfWidth).toFixed(4)},${(yBase - s.arcFromBase).toFixed(4)}`);
      const rightPts = [...head.stations].reverse().map(s => `${(cx + s.halfWidth).toFixed(4)},${(yBase - s.arcFromBase).toFixed(4)}`);
      const goreD = `M ${leftPts.join(' L ')} L ${rightPts.join(' L ')} Z`;
      svgInner = `
        <line x1="${cx.toFixed(4)}" y1="0.25" x2="${cx.toFixed(4)}" y2="${yBase.toFixed(4)}" stroke="#64748b" stroke-width="0.015" stroke-dasharray="0.1,0.08" />
        <path d="${goreD}" fill="none" stroke="#0f172a" stroke-width="0.03" />
      `;
    }
  } else {
    const stretchout = extractStretchoutInches(params, results, ordinates);
    const bodyWidth = Math.max(1, stretchout - lap);
    const maxOrdRaw = ordinates.length > 0 ? Math.max(...ordinates.map((o) => o.value), 1) : 4;
    const isTee = params.type === 'tee' || params.type === 'bullhead-tee';
    const teeCollar = isTee ? Math.max(2, Math.round(maxOrdRaw * 0.5 * 4) / 4) : 0;
    const maxOrd = maxOrdRaw + teeCollar;
    patternW = stretchout;
    patternH = maxOrd + 0.5;
    stretchoutLabel = `Stretchout: ${stretchout.toFixed(3)}"`;

    let pathD = '';
    if (ordinates.length >= 2 && isTee) {
      // FIG. 98 Whole Pattern of Tee: straight top edge at y=0, downward curved saddle cut on bottom
      const step = bodyWidth / (ordinates.length - 1);
      const pts = ordinates.map((o, i) => `${(i * step).toFixed(4)},${(teeCollar + o.value).toFixed(4)}`);
      const endY = (teeCollar + ordinates[ordinates.length - 1].value).toFixed(4);
      pathD = `M 0,0 L ${stretchout.toFixed(4)},0 L ${stretchout.toFixed(4)},${endY} L ${pts.slice().reverse().join(' L ')} Z`;
    } else if (ordinates.length >= 2) {
      const step = bodyWidth / (ordinates.length - 1);
      const pts = ordinates.map((o, i) => `${(i * step).toFixed(4)},${(maxOrd - o.value).toFixed(4)}`);
      pathD = `M 0,${maxOrd.toFixed(4)} L ${pts.join(' L ')} L ${stretchout.toFixed(4)},${(maxOrd - ordinates[ordinates.length - 1].value).toFixed(4)} L ${stretchout.toFixed(4)},${maxOrd.toFixed(4)} Z`;
    } else {
      pathD = `M 0,0 L ${stretchout.toFixed(4)},0 L ${stretchout.toFixed(4)},${maxOrd.toFixed(4)} L 0,${maxOrd.toFixed(4)} Z`;
    }

    const ordGridLines = ordinates.length >= 2
      ? ordinates.map((o, i) => {
          const x = ((bodyWidth / (ordinates.length - 1)) * i).toFixed(4);
          if (isTee) {
            const yBot = (teeCollar + o.value).toFixed(4);
            return `<line x1="${x}" y1="0" x2="${x}" y2="${yBot}" stroke="#64748b" stroke-width="0.015" stroke-dasharray="0.06,0.06" />`;
          }
          const yTop = (maxOrd - o.value).toFixed(4);
          return `<line x1="${x}" y1="${yTop}" x2="${x}" y2="${maxOrd.toFixed(4)}" stroke="#64748b" stroke-width="0.015" stroke-dasharray="0.06,0.06" />`;
        }).join('')
      : '';

    const teeOpening = computeTeeHeaderOpening(params, 48);
    let openingSvg = '';
    if (teeOpening) {
      const ox = 0.25;
      const oy = maxOrd + 1.25;
      patternW = Math.max(patternW, teeOpening.length + 0.5);
      patternH = oy + teeOpening.arcWidth + 0.75;
      stretchoutLabel = `Stretchout: ${stretchout.toFixed(3)}" | Header Opening (FIG. 99): ${teeOpening.length.toFixed(2)}" × ${teeOpening.arcWidth.toFixed(2)}"`;
      const openPath = teeOpening.pts
        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${(ox + pt.x).toFixed(4)},${(oy + pt.y).toFixed(4)}`)
        .join(' ') + ' Z';
      openingSvg = `
        <line x1="${(ox - 0.15).toFixed(4)}" y1="${(oy + teeOpening.arcWidth / 2).toFixed(4)}" x2="${(ox + teeOpening.length + 0.15).toFixed(4)}" y2="${(oy + teeOpening.arcWidth / 2).toFixed(4)}" stroke="#64748b" stroke-width="0.015" stroke-dasharray="0.1,0.06" />
        <line x1="${(ox + teeOpening.length / 2).toFixed(4)}" y1="${(oy - 0.15).toFixed(4)}" x2="${(ox + teeOpening.length / 2).toFixed(4)}" y2="${(oy + teeOpening.arcWidth + 0.15).toFixed(4)}" stroke="#64748b" stroke-width="0.015" stroke-dasharray="0.1,0.06" />
        <path d="${openPath}" fill="none" stroke="#0284c7" stroke-width="0.032" />
        <text x="${(ox + teeOpening.length / 2).toFixed(4)}" y="${(oy + teeOpening.arcWidth + 0.35).toFixed(4)}" text-anchor="middle" font-size="0.18" font-weight="700" fill="#0f172a">HEADER OPENING CUTOUT (FIG. 99): ${teeOpening.length.toFixed(2)}" × ${teeOpening.arcWidth.toFixed(2)}"</text>
      `;
    }

    svgInner = `
      ${ordGridLines}
      <line x1="${bodyWidth.toFixed(4)}" y1="0" x2="${bodyWidth.toFixed(4)}" y2="${maxOrd.toFixed(4)}" stroke="#ea580c" stroke-width="0.02" stroke-dasharray="0.12,0.08" />
      <path d="${pathD}" fill="none" stroke="#0f172a" stroke-width="0.03" />
      ${openingSvg}
    `;
  }

  const cols = Math.max(1, Math.ceil(patternW / tileW));
  const rows = Math.max(1, Math.ceil(patternH / tileH));

  const crosshair = (x: number, y: number) => `
    <g stroke="#ea580c" stroke-width="0.015">
      <line x1="${(x - 0.14).toFixed(4)}" y1="${y.toFixed(4)}" x2="${(x + 0.14).toFixed(4)}" y2="${y.toFixed(4)}" />
      <line x1="${x.toFixed(4)}" y1="${(y - 0.14).toFixed(4)}" x2="${x.toFixed(4)}" y2="${(y + 0.14).toFixed(4)}" />
      <circle cx="${x.toFixed(4)}" cy="${y.toFixed(4)}" r="0.07" fill="none" />
    </g>`;

  const tilesHtml: string[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = c * tileW;
      const y0 = r * tileH;
      const vx = x0.toFixed(4);
      const vy = y0.toFixed(4);
      const joinBadges = [
        c < cols - 1 ? `TAPE RIGHT → R${r + 1}-C${c + 2}` : '',
        r < rows - 1 ? `TAPE BOTTOM ↓ R${r + 2}-C${c + 1}` : '',
      ].filter(Boolean).join(' • ');
      tilesHtml.push(`
        <div class="tile-page">
          <div class="tile-header">
            <span><strong>${params.type.toUpperCase()}</strong> — 1:1 Full-Scale Template (Sheet R${r + 1}-C${c + 1} of ${rows}×${cols})</span>
            <span>${joinBadges || 'FINAL EDGE'} | Lap: ${lap}"</span>
          </div>
          <svg width="${tileW}in" height="${tileH}in" viewBox="${vx} ${vy} ${tileW} ${tileH}" xmlns="http://www.w3.org/2000/svg" class="tile-svg">
            <rect x="${vx}" y="${vy}" width="${tileW}" height="${tileH}" fill="none" stroke="#94a3b8" stroke-width="0.012" stroke-dasharray="0.12,0.1" />
            ${crosshair(x0 + 0.18, y0 + 0.18)}
            ${crosshair(x0 + tileW - 0.18, y0 + 0.18)}
            ${crosshair(x0 + 0.18, y0 + tileH - 0.18)}
            ${crosshair(x0 + tileW - 0.18, y0 + tileH - 0.18)}
            ${svgInner}
          </svg>
        </div>
      `);
    }
  }

  const assemblyGridHtml = rows * cols > 1
    ? `<div style="margin:12px 0;padding:10px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;">
         <div style="font-size:8.5pt;font-weight:800;text-transform:uppercase;margin-bottom:6px;">Multi-Page Tile Assembly Map (${rows} Rows × ${cols} Cols — Align Orange ⌖ Crosshairs)</div>
         <div style="display:grid;grid-template-columns:repeat(${cols},minmax(44px,72px));gap:4px;">
           ${Array.from({ length: rows * cols }).map((_, i) => {
             const rr = Math.floor(i / cols) + 1;
             const cc = (i % cols) + 1;
             return `<div style="border:1px solid #64748b;padding:6px 4px;text-align:center;font-size:8pt;font-weight:700;background:#fff;">R${rr}-C${cc}</div>`;
           }).join('')}
         </div>
       </div>`
    : '';

  const ordRows = ordinates.map((o) => {
    const fmt = formatLength(o.value, settings.unitSystem, settings.precision, settings.imperialDisplay);
    const stepFmt = o.chordValue ? formatLength(o.chordValue, settings.unitSystem, settings.precision, settings.imperialDisplay) : null;
    return `<tr><td>Point ${escapeHtml(o.label)}</td><td><strong>${escapeHtml(fmt.value)} ${escapeHtml(fmt.unit)}</strong></td><td>${stepFmt ? `${escapeHtml(stepFmt.value)} ${escapeHtml(stepFmt.unit)}` : '—'}</td></tr>`;
  }).join('');

  const summaryRows = results.map((r) => {
    const fmt = formatResultValue(r.value, r.unit, settings.unitSystem, settings.precision, settings.imperialDisplay);
    return `<div class="kv"><span>${escapeHtml(r.label)}</span><strong>${escapeHtml(fmt.value)} ${escapeHtml(fmt.unit)}</strong></div>`;
  }).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Insulation Pro — ${escapeHtml(params.type.toUpperCase())} 1:1 Cut Sheet</title>
  <style>
    @page { size: letter; margin: 0.4in; }
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; }
    .summary-page { page-break-after: always; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
    .cal-box { width: 1in; height: 1in; border: 2px solid #0f172a; display: flex; align-items: center; justify-content: center; font-size: 9pt; font-weight: 700; text-align: center; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 14px; }
    .kv { border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px; display: flex; justify-content: space-between; font-size: 10pt; }
    table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 8px; text-align: left; }
    th { background: #f1f5f9; }
    .tile-page { page-break-after: always; }
    .tile-header { display: flex; justify-content: space-between; font-size: 8.5pt; border-bottom: 1px solid #94a3b8; padding-bottom: 4px; margin-bottom: 6px; }
    .tile-svg { display: block; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="summary-page">
    <div class="no-print" style="margin-bottom:12px;">
      <button onclick="window.print()" style="padding:8px 14px;font-weight:700;cursor:pointer;">Print 1:1 / Save PDF (Set Scale: 100% / Actual Size)</button>
    </div>
    <div class="header">
      <div>
        <h1 style="margin:0;font-size:18pt;">INSULATION PRO — SHOP CUT SHEET</h1>
        <p style="margin:4px 0 0;font-size:10pt;color:#475569;">Fitting: <strong>${escapeHtml(params.type.toUpperCase())}</strong> | Pipe: ${escapeHtml(params.nominal || '')}" (${escapeHtml(params.material || 'IPS')}) | ${escapeHtml(stretchoutLabel)}</p>
        <p style="margin:4px 0 0;font-size:9pt;color:#64748b;">Print at <strong>100% / Actual Size</strong> (do not Fit to Page). Verify the 1" × 1" calibration square before cutting.</p>
      </div>
      <div class="cal-box">1.00" × 1.00"<br/>CAL CHECK</div>
    </div>
    <div class="grid">${summaryRows}</div>
    ${assemblyGridHtml}
    ${ordinates.length > 0 ? `<table><thead><tr><th>Station</th><th>${tri ? 'True Length' : 'Cutback Ordinate'}</th><th>Divider Step</th></tr></thead><tbody>${ordRows}</tbody></table>` : ''}
  </div>
  ${tilesHtml.join('')}
</body>
</html>`;
}

export function printPattern1to1(
  params: LayoutParams,
  results: CalculationResult[],
  ordinates: Ordinate[],
  settings: AppSettings
) {
  const html = buildTiledPrintHtml(params, results, ordinates, settings);
  const win = window.open('', '_blank');
  if (win) {
    win.document.write(html);
    win.document.close();
    return;
  }
  // Fallback for standalone mobile PWAs where window.open popups are blocked
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        iframe.remove();
      };
      try {
        iframe.contentWindow?.addEventListener('afterprint', cleanup, { once: true });
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(cleanup, 60000);
      }
    }, 250);
  } catch {
    // Ignore print fallback errors
  }
}

export function buildCutListSummaryText(
  params: LayoutParams,
  results: CalculationResult[],
  ordinates: Ordinate[],
  settings: AppSettings,
  moduleLabel?: string
): string {
  const title = (moduleLabel || params.type.replace(/-/g, ' ')).toUpperCase();
  const lines: string[] = [
    `INSULATION PRO — CUT LIST`,
    `Fitting: ${title}`,
  ];
  if (params.nominal || params.mainNominal) {
    lines.push(`Pipe: ${params.mainNominal || params.nominal}" ${params.material || 'IPS'} | Insul: ${params.insulationThickness ?? params.thickness ?? 1.5}" | Lap: ${params.lap ?? settings.defaultLap ?? 1.5}"`);
  }
  if (results.length > 0) {
    lines.push('', 'KEY DIMENSIONS:');
    for (const r of results) {
      const fmt = formatResultValue(r.value, r.unit, settings.unitSystem, settings.precision, settings.imperialDisplay);
      lines.push(`• ${r.label}: ${fmt.value} ${fmt.unit}`);
    }
  }
  const opening = computeTeeHeaderOpening(params, 24);
  if (opening) {
    const lenFmt = formatLength(opening.length, settings.unitSystem, settings.precision, settings.imperialDisplay);
    const arcFmt = formatLength(opening.arcWidth, settings.unitSystem, settings.precision, settings.imperialDisplay);
    lines.push(`• Header Opening (FIG. 99): ${lenFmt.value} ${lenFmt.unit} × ${arcFmt.value} ${arcFmt.unit} arc`);
  }
  if (ordinates.length > 0) {
    lines.push('', `MARKING ORDINATES (${ordinates.length} pts):`);
    for (const o of ordinates) {
      const valFmt = formatLength(o.value, settings.unitSystem, settings.precision, settings.imperialDisplay);
      const stepFmt = o.chordValue ? formatLength(o.chordValue, settings.unitSystem, settings.precision, settings.imperialDisplay) : null;
      lines.push(`  Pt ${o.label}: ${valFmt.value} ${valFmt.unit}${stepFmt ? ` (step ${stepFmt.value} ${stepFmt.unit})` : ''}`);
    }
  }
  return lines.join('\n');
}

export function buildTakeOffCutListText(
  headerLine: string,
  specLine: string,
  results: CalculationResult[],
  settings: AppSettings,
  fittingsSummary?: string
): string {
  const lines: string[] = [
    'INSULATION PRO — TAKE-OFF CUT LIST',
    headerLine,
    specLine,
    '',
    'MATERIAL & FABRICATION SUMMARY:',
  ];
  for (const r of results) {
    const fmt = formatResultValue(r.value, r.unit, settings.unitSystem, settings.precision, settings.imperialDisplay);
    lines.push(`• ${r.label}: ${fmt.value} ${fmt.unit}`);
  }
  if (fittingsSummary) {
    lines.push('', `FITTINGS: ${fittingsSummary}`);
  }
  return lines.join('\n');
}
