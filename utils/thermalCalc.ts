export interface ThermalInput {
  pipeOD: number;            // Bare pipe OD (in)
  thickness: number;         // Total insulation thickness (in)
  processTempF: number;      // Operating pipe temperature (°F)
  ambientTempF: number;      // Ambient air temperature (°F)
  relativeHumidity: number;  // Ambient RH % (0–100)
  windSpeedMph: number;      // Air velocity (mph), 0 = still indoor air
  insulationType: string;    // Fiberglass, Mineral Wool, Calcium Silicate, Cellular Glass, Elastomeric
  jacketEmittance?: number;  // 0.10 bright aluminum, 0.40 oxidized Al, 0.90 PVC/canvas
}

export interface ThermalResult {
  surfaceTempF: number;
  heatFluxBtuHrFt: number;   // Positive = heat loss (hot), negative = heat gain (cold)
  kValue: number;            // BTU·in / (hr·ft²·°F) at mean temperature
  meanTempF: number;
  dewPointF: number;
  isHotService: boolean;
  personnelProtectionOk: boolean; // <= 140°F for hot service
  condensationControlOk: boolean; // > dewPointF for cold service
  recommendedMinThickness: number;
  exceedsMaxSweep?: boolean;
}

/**
 * Published mean-temperature thermal conductivity k (BTU·in / hr·ft²·°F)
 * based on ASTM C547 (Fiberglass/Mineral Wool), C533 (Cal-Sil), C552 (Cellular Glass), C534 (Elastomeric).
 */
export function getMaterialKValue(insulationType: string, meanTempF: number): number {
  const t = Math.max(-100, Math.min(1000, meanTempF));
  const lower = insulationType.toLowerCase();

  if (lower.includes('calcium') || lower.includes('silicate')) {
    return 0.36 + 0.00048 * Math.max(0, t - 75);
  }
  if (lower.includes('cellular') || lower.includes('foamglas')) {
    return 0.29 + 0.00042 * (t - 75);
  }
  if (lower.includes('elastomer') || lower.includes('armaflex') || lower.includes('rubber')) {
    return 0.25 + 0.00030 * (t - 75);
  }
  if (lower.includes('mineral') || lower.includes('rockwool')) {
    return 0.24 + 0.00044 * Math.max(0, t - 75);
  }
  if (lower.includes('aerogel')) {
    return 0.14 + 0.00022 * Math.max(0, t - 75);
  }
  // Default: Fiberglass (ASTM C547)
  return 0.23 + 0.00046 * Math.max(0, t - 75);
}

/**
 * Magnus-Tetens dew point formula (°F)
 */
export function computeDewPointF(ambientTempF: number, relativeHumidity: number): number {
  const rh = Math.max(1, Math.min(100, relativeHumidity));
  const tc = (ambientTempF - 32) * (5 / 9);
  const a = 17.625;
  const b = 243.04;
  const gamma = Math.log(rh / 100) + (a * tc) / (b + tc);
  const dpC = (b * gamma) / (a - gamma);
  return dpC * (9 / 5) + 32;
}

function solveCylindricalSurface(input: ThermalInput): {
  surfaceTempF: number;
  heatFluxBtuHrFt: number;
  kValue: number;
  meanTempF: number;
} {
  const r1 = Math.max(0.25, input.pipeOD / 2);
  const thk = Math.max(0.25, input.thickness);
  const r2 = r1 + thk;
  const tPipe = input.processTempF;
  const tAmb = input.ambientTempF;
  const eps = input.jacketEmittance ?? 0.2;
  const windFps = Math.max(0, input.windSpeedMph) * 1.46667;
  const dOuterFt = (2 * r2) / 12;

  let tSurf = tAmb + (tPipe - tAmb) * 0.15;
  let kVal = getMaterialKValue(input.insulationType, (tPipe + tSurf) / 2);
  let qFlux = 0;

  for (let iter = 0; iter < 18; iter++) {
    const tMean = (tPipe + tSurf) / 2;
    kVal = getMaterialKValue(input.insulationType, tMean);

    // Insulation resistance referred to outer surface (hr·ft²·°F / BTU)
    const rIns = (r2 * Math.log(r2 / r1)) / Math.max(0.08, kVal);

    // Surface convection + radiation (ASTM C680 simplified)
    const dT = Math.max(0.5, Math.abs(tSurf - tAmb));
    const hConv = windFps > 0.5
      ? 0.68 * Math.pow(windFps, 0.6) / Math.pow(Math.max(0.1, dOuterFt), 0.4)
      : 0.296 * Math.pow(dT / Math.max(0.1, dOuterFt), 0.25);

    const tSurfR = tSurf + 459.67;
    const tAmbR = tAmb + 459.67;
    const hRad = 0.1713e-8 * eps * (tSurfR * tSurfR + tAmbR * tAmbR) * (tSurfR + tAmbR);
    const hTotal = Math.max(0.4, hConv + hRad);
    const rSurf = 1 / hTotal;

    const nextSurf = tAmb + ((tPipe - tAmb) * rSurf) / (rIns + rSurf);
    tSurf = tSurf * 0.4 + nextSurf * 0.6;

    // Linear heat flux per foot of pipe (BTU / hr·ft)
    const outerAreaPerFt = (Math.PI * 2 * r2) / 12;
    qFlux = ((tPipe - tAmb) / (rIns + rSurf)) * outerAreaPerFt;
  }

  return {
    surfaceTempF: tSurf,
    heatFluxBtuHrFt: qFlux,
    kValue: kVal,
    meanTempF: (tPipe + tSurf) / 2,
  };
}

export function calculateOfflineThermal(input: ThermalInput): ThermalResult {
  const solved = solveCylindricalSurface(input);
  const dewPointF = computeDewPointF(input.ambientTempF, input.relativeHumidity);
  const isHotService = input.processTempF >= input.ambientTempF;
  const personnelProtectionOk = !isHotService || solved.surfaceTempF <= 140;
  const condensationControlOk = isHotService || solved.surfaceTempF > dewPointF + 1.0;

  // Sweep 0.5" -> 6.0" in 0.5" increments to find minimum passing thickness
  let recommendedMinThickness = 6.0;
  let exceedsMaxSweep = true;
  for (let thk = 0.5; thk <= 6.0; thk += 0.5) {
    const test = solveCylindricalSurface({ ...input, thickness: thk });
    const passHot = !isHotService || test.surfaceTempF <= 140;
    const passCold = isHotService || test.surfaceTempF > dewPointF + 1.0;
    if (passHot && passCold) {
      recommendedMinThickness = thk;
      exceedsMaxSweep = false;
      break;
    }
  }

  return {
    ...solved,
    dewPointF,
    isHotService,
    personnelProtectionOk,
    condensationControlOk,
    recommendedMinThickness,
    exceedsMaxSweep,
  };
}
