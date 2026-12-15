/**
 * Vessel / Tank Head (ASME 2:1 Ellipsoidal, Hemispherical, Flat) Gore Layout
 * and Rectangular Duct / Boiler Breeching Take-Off & Pattern Engine.
 */

export type VesselMode = 'tank-head' | 'rect-duct';
export type HeadProfileType = '2to1-ellipsoidal' | 'hemispherical' | 'flat';

export interface GoreStation {
  station: number;
  arcFromBase: number;   // Distance along gore centerline from equator (in)
  halfWidth: number;     // Half-width of gore at this station (in)
  fullWidth: number;     // Full width of gore at this station (in)
  radiusAtStation: number; // Horizontal radius from tank axis (in)
  elevationZ: number;    // Height above tangent line (in)
}

export interface TankHeadSpec {
  bareDiameter: number;
  insulatedDiameter: number;
  insulationThickness: number;
  headProfile: HeadProfileType;
  headDepth: number;          // Insulated crown height above tangent line (in)
  shellLengthFt: number;
  numGores: number;
  lapAllowance: number;
  meridianLength: number;     // Full gore length from equator to crown (in)
  baseGoreWidth: number;      // Gore width at equator incl. lap (in)
  singleHeadAreaSqFt: number;
  shellAreaSqFt: number;
  totalVesselAreaSqFt: number; // Shell + 2 heads
  sheetsRequired: number;      // 3' × 8' (24 sq ft) or 4' × 8' (32 sq ft) sheets
  stations: GoreStation[];
}

export interface RectDuctSpec {
  width: number;
  height: number;
  lengthFt: number;
  insulationThickness: number;
  cornerAllowance: number;    // Pittsburgh / standing-seam allowance per corner (in)
  insulatedWidth: number;
  insulatedHeight: number;
  insulatedPerimeter: number;
  stretchoutWidth: number;    // Perimeter + 4 × cornerAllowance
  surfaceAreaSqFt: number;
  sheetsRequired: number;     // 4' × 8' (32 sq ft) flat sheets
  cornerAngleFt: number;      // 4 corners × lengthFt
}

/**
 * Computes exact meridian stations, gore widths, and surface area for an insulated tank head
 * (ASME 2:1 Ellipsoidal, Hemispherical, or Flat) plus cylindrical vessel shell.
 */
export function calculateTankHeadSpec(params: {
  bareDiameter: number;
  insulationThickness: number;
  headProfile?: HeadProfileType;
  shellLengthFt?: number;
  numGores?: number;
  lapAllowance?: number;
  stationCount?: number;
}): TankHeadSpec {
  const bareDiameter = Math.max(6, params.bareDiameter || 48);
  const insul = Math.max(0.5, params.insulationThickness || 2.0);
  const headProfile: HeadProfileType = params.headProfile || '2to1-ellipsoidal';
  const shellLengthFt = Math.max(0, params.shellLengthFt ?? 10);
  const numGores = Math.max(4, Math.min(36, Math.round(params.numGores || 12)));
  const lapAllowance = Math.max(0, params.lapAllowance ?? 1.5);
  const stationCount = Math.max(6, Math.min(24, params.stationCount || 8));

  const insulatedDiameter = bareDiameter + 2 * insul;
  const a = insulatedDiameter / 2; // Equatorial semi-axis (in)
  // ASME 2:1 ellipsoidal head has bare depth D/4; outer insulated crown adds insulation thickness
  const b =
    headProfile === 'hemispherical'
      ? a
      : headProfile === 'flat'
      ? 0
      : bareDiameter / 4 + insul;

  const stations: GoreStation[] = [];
  let meridianLength = 0;

  if (headProfile === 'flat') {
    meridianLength = a;
    for (let i = 0; i <= stationCount; i++) {
      const frac = i / stationCount;
      const r = a * (1 - frac);
      const fullWidth = (2 * Math.PI * r) / numGores + (i < stationCount ? lapAllowance : 0);
      stations.push({
        station: i,
        arcFromBase: frac * a,
        halfWidth: fullWidth / 2,
        fullWidth,
        radiusAtStation: r,
        elevationZ: 0,
      });
    }
  } else {
    // Numerical integration along parametric ellipse r(t) = a*cos(t), z(t) = b*sin(t), t in [0, pi/2]
    const subSteps = 200;
    const cumArc: number[] = [0];
    for (let k = 1; k <= subSteps; k++) {
      const t0 = ((k - 1) / subSteps) * (Math.PI / 2);
      const t1 = (k / subSteps) * (Math.PI / 2);
      const dr = a * (Math.cos(t1) - Math.cos(t0));
      const dz = b * (Math.sin(t1) - Math.sin(t0));
      cumArc.push(cumArc[k - 1] + Math.hypot(dr, dz));
    }
    meridianLength = cumArc[subSteps];

    for (let i = 0; i <= stationCount; i++) {
      const targetArc = (i / stationCount) * meridianLength;
      // Find corresponding parametric angle t
      let idx = 0;
      while (idx < subSteps && cumArc[idx] < targetArc) idx++;
      const t = (idx / subSteps) * (Math.PI / 2);
      const r = Math.max(0, a * Math.cos(t));
      const z = b * Math.sin(t);
      const netWidth = (2 * Math.PI * r) / numGores;
      const fullWidth = i < stationCount ? netWidth + lapAllowance : 0;
      stations.push({
        station: i,
        arcFromBase: targetArc,
        halfWidth: fullWidth / 2,
        fullWidth,
        radiusAtStation: r,
        elevationZ: z,
      });
    }
  }

  // Exact surface area of one insulated head (oblate spheroid upper half)
  let singleHeadAreaSqIn = 0;
  if (headProfile === 'flat') {
    singleHeadAreaSqIn = Math.PI * a * a;
  } else if (headProfile === 'hemispherical' || Math.abs(a - b) < 1e-4) {
    singleHeadAreaSqIn = 2 * Math.PI * a * a;
  } else {
    // Oblate spheroid half-surface area: pi*a^2 + (pi*b^2 / (2*e)) * ln((1+e)/(1-e))
    const e = Math.sqrt(Math.max(1e-8, 1 - (b * b) / (a * a)));
    singleHeadAreaSqIn = Math.PI * a * a + ((Math.PI * b * b) / (2 * e)) * Math.log((1 + e) / (1 - e));
  }

  const singleHeadAreaSqFt = singleHeadAreaSqIn / 144;
  const shellAreaSqFt = (Math.PI * insulatedDiameter * (shellLengthFt * 12)) / 144;
  const totalVesselAreaSqFt = shellAreaSqFt + 2 * singleHeadAreaSqFt;
  // Standard 4'x8' (32 sq ft) cladding sheets with ~12% gore cutting waste
  const sheetsRequired = Math.ceil((totalVesselAreaSqFt * 1.12) / 32);

  return {
    bareDiameter,
    insulatedDiameter,
    insulationThickness: insul,
    headProfile,
    headDepth: b,
    shellLengthFt,
    numGores,
    lapAllowance,
    meridianLength,
    baseGoreWidth: stations[0]?.fullWidth || 0,
    singleHeadAreaSqFt,
    shellAreaSqFt,
    totalVesselAreaSqFt,
    sheetsRequired,
    stations,
  };
}

/**
 * Computes insulated rectangular ductwork / boiler breeching sheet-metal take-off
 * with Pittsburgh-lock / standing-seam corner allowances.
 */
export function calculateRectDuctSpec(params: {
  width: number;
  height: number;
  lengthFt: number;
  insulationThickness: number;
  cornerAllowance?: number;
}): RectDuctSpec {
  const width = Math.max(4, params.width || 24);
  const height = Math.max(4, params.height || 18);
  const lengthFt = Math.max(1, params.lengthFt || 10);
  const insul = Math.max(0.5, params.insulationThickness || 2.0);
  const cornerAllowance = Math.max(0, params.cornerAllowance ?? 1.0);

  const insulatedWidth = width + 2 * insul;
  const insulatedHeight = height + 2 * insul;
  const insulatedPerimeter = 2 * (insulatedWidth + insulatedHeight);
  const stretchoutWidth = insulatedPerimeter + 4 * cornerAllowance;
  const surfaceAreaSqFt = (stretchoutWidth * (lengthFt * 12)) / 144;
  const sheetsRequired = Math.ceil((surfaceAreaSqFt * 1.08) / 32);
  const cornerAngleFt = 4 * lengthFt;

  return {
    width,
    height,
    lengthFt,
    insulationThickness: insul,
    cornerAllowance,
    insulatedWidth,
    insulatedHeight,
    insulatedPerimeter,
    stretchoutWidth,
    surfaceAreaSqFt,
    sheetsRequired,
    cornerAngleFt,
  };
}
