import { PIPE_SIZES } from '../constants';
import { resolveInsulationOuterOD } from './pipingCatalog';
import { formatInchesFraction, IN_TO_MM } from './units';

export interface Point2D {
  x: number;
  y: number;
}

export interface PipeRefResolution {
  nominal: string;
  material: 'IPS' | 'Copper';
  bareOD: number;
  insulationThickness: number;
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
}

/**
 * Resolves the exact ASME B36.10 / ASTM C585 reference outer diameter (in inches)
 * for a known bare or insulated pipe in the camera frame.
 */
export function resolveReferencePipeOD(
  nominal: string,
  insulationThickness = 0,
  material: 'IPS' | 'Copper' = 'IPS'
): PipeRefResolution {
  const found = PIPE_SIZES.find((p) => p.nominal === nominal) || PIPE_SIZES.find((p) => p.nominal === '4') || PIPE_SIZES[0];
  const bareOD = material === 'Copper' && found.cts > 0 ? found.cts : found.ips;
  const insul = Math.max(0, Number.isFinite(insulationThickness) ? insulationThickness : 0);

  if (insul <= 0) {
    return {
      nominal: found.nominal,
      material,
      bareOD,
      insulationThickness: 0,
      outerOD: bareOD,
      outerODMm: bareOD * IN_TO_MM,
      isAstmStepped: false,
    };
  }

  const resolved = resolveInsulationOuterOD(found.nominal, bareOD, insul, 1, 'Mineral Wool', true);
  return {
    nominal: found.nominal,
    material,
    bareOD,
    insulationThickness: insul,
    outerOD: resolved.outerOD,
    outerODMm: resolved.outerOD * IN_TO_MM,
    isAstmStepped: resolved.isAstmStepped,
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
 * Finds the top 3 nearest standard pipe sizes matching a camera-measured outer diameter.
 */
export function matchNearestPipeByOD(
  measuredODIn: number,
  insulationThickness = 0,
  material: 'IPS' | 'Copper' = 'IPS'
): PipeODMatch[] {
  if (!Number.isFinite(measuredODIn) || measuredODIn <= 0.25) return [];
  const insul = Math.max(0, Number.isFinite(insulationThickness) ? insulationThickness : 0);
  const matches: PipeODMatch[] = [];

  for (const size of PIPE_SIZES) {
    const bareOD = material === 'Copper' && size.cts > 0 ? size.cts : size.ips;
    if (!bareOD || bareOD <= 0) continue;
    const resolved = insul > 0
      ? resolveInsulationOuterOD(size.nominal, bareOD, insul, 1, 'Mineral Wool', true)
      : { outerOD: bareOD, isAstmStepped: false };
    matches.push({
      nominal: size.nominal,
      bareOD,
      expectedOD: resolved.outerOD,
      deltaIn: measuredODIn - resolved.outerOD,
      isAstmStepped: resolved.isAstmStepped,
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
  bareODIn: number
): { inches: number; formatted16: string; mm: number } | null {
  if (!Number.isFinite(measuredOuterODIn) || !Number.isFinite(bareODIn) || measuredOuterODIn <= bareODIn + 0.1) {
    return null;
  }
  const inches = (measuredOuterODIn - bareODIn) / 2;
  return {
    inches,
    formatted16: `${formatInchesFraction(inches, 16)}"`,
    mm: inches * IN_TO_MM,
  };
}
