import { PIPE_SIZES } from '../constants';
import { getTakeOffSizing } from './fittingSizing';
import { resolveInsulationOuterOD } from './pipingCatalog';
import { formatInchesFraction, IN_TO_MM } from './units';

export interface Point2D {
  x: number;
  y: number;
}

export type JacketCladdingOption =
  | 'None'
  | 'Aluminum 0.016'
  | 'Aluminum 0.020'
  | 'Aluminum 0.024'
  | 'Stainless 0.016'
  | 'Stainless 0.020'
  | 'PVC 0.030';

export const JACKET_CLADDING_THICKNESS: Record<JacketCladdingOption, number> = {
  'None': 0,
  'Aluminum 0.016': 0.016,
  'Aluminum 0.020': 0.020,
  'Aluminum 0.024': 0.024,
  'Stainless 0.016': 0.016,
  'Stainless 0.020': 0.020,
  'PVC 0.030': 0.030,
};

export interface PipeRefResolution {
  nominal: string;
  material: 'IPS' | 'Copper';
  bareOD: number;
  insulationThickness: number;
  isRigid: boolean;
  jacketMaterial: JacketCladdingOption;
  claddingThickness: number;
  outerOD: number;
  outerODMm: number;
  isAstmStepped: boolean;
}

export interface CalibratedMeasurement {
  pixelDist: number;
  inches: number;
  mm: number;
  formatted16: string;
  dxInches: number;
  dyInches: number;
  angleDeg: number;
}

export interface PipeODMatch {
  nominal: string;
  bareOD: number;
  expectedOD: number;
  deltaIn: number;
  isAstmStepped: boolean;
  jacketSize: string;
  jacketStandard: string;
  stretchoutIn: number;
  stretchoutFormatted16: string;
}

/**
 * Resolves the exact reference outer diameter (in inches) for a known bare,
 * rigid (ASTM C585 stepped) or flexible insulated, and optionally jacketed pipe.
 */
export function resolveReferencePipeOD(
  nominal: string,
  insulationThickness = 0,
  material: 'IPS' | 'Copper' = 'IPS',
  isRigid = true,
  jacketMaterial: JacketCladdingOption = 'None'
): PipeRefResolution {
  const found =
    PIPE_SIZES.find((p) => p.nominal === nominal) ||
    PIPE_SIZES.find((p) => p.nominal === '4') ||
    PIPE_SIZES[0];
  const bareOD = material === 'Copper' && found.cts > 0 ? found.cts : found.ips;
  const insul = Math.max(0, Number.isFinite(insulationThickness) ? insulationThickness : 0);
  const claddingThickness = JACKET_CLADDING_THICKNESS[jacketMaterial] ?? 0;

  let insulatedOD = bareOD;
  let isAstmStepped = false;

  if (insul > 0) {
    if (isRigid) {
      const resolved = resolveInsulationOuterOD(found.nominal, bareOD, insul, 1, 'Fiberglass', true);
      insulatedOD = resolved.outerOD;
      isAstmStepped = resolved.isAstmStepped;
    } else {
      insulatedOD = bareOD + 2 * insul;
    }
  }

  const outerOD = insulatedOD + 2 * claddingThickness;

  return {
    nominal: found.nominal,
    material,
    bareOD,
    insulationThickness: insul,
    isRigid,
    jacketMaterial,
    claddingThickness,
    outerOD,
    outerODMm: outerOD * IN_TO_MM,
    isAstmStepped,
  };
}

/**
 * Computes inches-per-pixel from a known pipe outer diameter and its measured pixel span.
 */
export function computeScaleFromCaliper(knownODIn: number, p1: Point2D, p2: Point2D): {
  pixelSpan: number;
  inchesPerPx: number;
  mmPerPx: number;
} | null {
  const pixelSpan = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  if (!Number.isFinite(knownODIn) || knownODIn <= 0 || pixelSpan < 4) return null;
  const inchesPerPx = knownODIn / pixelSpan;
  return {
    pixelSpan,
    inchesPerPx,
    mmPerPx: inchesPerPx * IN_TO_MM,
  };
}

/**
 * Converts a 2-point pixel measurement on the calibrated plane to real-world inches/mm.
 */
export function measurePixelDistance(
  p1: Point2D,
  p2: Point2D,
  inchesPerPx: number
): CalibratedMeasurement | null {
  if (!Number.isFinite(inchesPerPx) || inchesPerPx <= 0) return null;
  const dxPx = p2.x - p1.x;
  const dyPx = p2.y - p1.y;
  const pixelDist = Math.hypot(dxPx, dyPx);
  const inches = pixelDist * inchesPerPx;
  const angleDeg = Math.atan2(-dyPx, dxPx) * (180 / Math.PI);
  return {
    pixelDist,
    inches,
    mm: inches * IN_TO_MM,
    formatted16: `${formatInchesFraction(inches, 16)}"`,
    dxInches: Math.abs(dxPx) * inchesPerPx,
    dyInches: Math.abs(dyPx) * inchesPerPx,
    angleDeg,
  };
}

/**
 * Finds the top 3 nearest standard pipe sizes matching a camera-measured outer diameter,
 * supporting bare or insulated/jacketed targets with Jacket Size # and stretchout cut length.
 */
export function matchNearestPipeByOD(
  measuredODIn: number,
  insulationThickness = 0,
  material: 'IPS' | 'Copper' = 'IPS',
  isRigid = true,
  jacketMaterial: JacketCladdingOption = 'None',
  lapIn = 2.0
): PipeODMatch[] {
  if (!Number.isFinite(measuredODIn) || measuredODIn <= 0.25) return [];
  const insul = Math.max(0, Number.isFinite(insulationThickness) ? insulationThickness : 0);
  const claddingThk = JACKET_CLADDING_THICKNESS[jacketMaterial] ?? 0;
  const sizingJacket = jacketMaterial === 'None' ? 'Aluminum 0.016' : jacketMaterial;
  const matches: PipeODMatch[] = [];

  for (const size of PIPE_SIZES) {
    const bareOD = material === 'Copper' && size.cts > 0 ? size.cts : size.ips;
    if (!bareOD || bareOD <= 0) continue;

    let insulatedOD = bareOD;
    let isAstmStepped = false;
    if (insul > 0) {
      if (isRigid) {
        const resolved = resolveInsulationOuterOD(size.nominal, bareOD, insul, 1, 'Fiberglass', true);
        insulatedOD = resolved.outerOD;
        isAstmStepped = resolved.isAstmStepped;
      } else {
        insulatedOD = bareOD + 2 * insul;
      }
    }

    const expectedOD = insulatedOD + 2 * claddingThk;
    const sizing = getTakeOffSizing(size.nominal, Math.max(0.5, insul), 1, sizingJacket);
    const stretchoutIn = Math.PI * expectedOD + Math.max(0, lapIn);

    matches.push({
      nominal: size.nominal,
      bareOD,
      expectedOD,
      deltaIn: measuredODIn - expectedOD,
      isAstmStepped,
      jacketSize: insul > 0 ? sizing.jacketSize : `${size.nominal}" Bare`,
      jacketStandard: insul > 0 ? sizing.jacketStandard : material,
      stretchoutIn,
      stretchoutFormatted16: `${formatInchesFraction(stretchoutIn, 16)}"`,
    });
  }

  return matches
    .sort((a, b) => Math.abs(a.deltaIn) - Math.abs(b.deltaIn))
    .slice(0, 3);
}

/**
 * Computes implied radial insulation thickness given a measured insulated OD and known bare pipe OD.
 */
export function computeImpliedInsulationThickness(
  measuredOuterODIn: number,
  bareODIn: number,
  jacketMaterial: JacketCladdingOption = 'None'
): { inches: number; formatted16: string; mm: number } | null {
  const claddingThk = JACKET_CLADDING_THICKNESS[jacketMaterial] ?? 0;
  const netOuterOD = measuredOuterODIn - 2 * claddingThk;
  if (!Number.isFinite(netOuterOD) || !Number.isFinite(bareODIn) || netOuterOD <= bareODIn + 0.1) {
    return null;
  }
  const inches = (netOuterOD - bareODIn) / 2;
  return {
    inches,
    formatted16: `${formatInchesFraction(inches, 16)}"`,
    mm: inches * IN_TO_MM,
  };
}

/**
 * Scans luminance contrast along a unit direction vector around `pt` within ±searchRadiusPx
 * and snaps `pt` to the strongest pipe-edge gradient peak (100% offline).
 */
export function snapPointToStrongestEdge(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  pt: Point2D,
  axisDir: Point2D,
  searchRadiusPx = 18
): { point: Point2D; strength: number } {
  const dirLen = Math.hypot(axisDir.x, axisDir.y);
  if (dirLen < 1e-6 || width < 4 || height < 4) return { point: pt, strength: 0 };
  const ux = axisDir.x / dirLen;
  const uy = axisDir.y / dirLen;
  // Normal direction to average 5 pixels parallel to the pipe edge (reduces noise)
  const nx = -uy;
  const ny = ux;

  const sampleLum = (x: number, y: number): number => {
    const ix = Math.max(0, Math.min(width - 1, Math.round(x)));
    const iy = Math.max(0, Math.min(height - 1, Math.round(y)));
    const idx = (iy * width + ix) * 4;
    return 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
  };

  const avgLumAtOffset = (t: number): number => {
    let sum = 0;
    for (let k = -2; k <= 2; k++) {
      sum += sampleLum(pt.x + ux * t + nx * k, pt.y + uy * t + ny * k);
    }
    return sum / 5;
  };

  let bestT = 0;
  let bestGrad = 0;

  for (let t = -searchRadiusPx; t <= searchRadiusPx; t++) {
    const grad = Math.abs(avgLumAtOffset(t + 1) - avgLumAtOffset(t - 1));
    if (grad > bestGrad) {
      bestGrad = grad;
      bestT = t;
    }
  }

  // Only snap if a meaningful contrast edge exists
  if (bestGrad < 8) return { point: pt, strength: bestGrad };

  return {
    point: {
      x: Math.max(4, Math.min(width - 4, pt.x + ux * bestT)),
      y: Math.max(4, Math.min(height - 4, pt.y + uy * bestT)),
    },
    strength: bestGrad,
  };
}
