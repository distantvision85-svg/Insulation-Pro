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

export interface MultiLayerThermalInput extends ThermalInput {
  outerInsulationType: string;
  outerThickness: number;
}

export interface MultiLayerThermalResult {
  surfaceTempF: number;
  interfaceTempF: number;
  heatFluxBtuHrFt: number;
  outerMaxServiceTempF: number;
  interfaceTempOk: boolean;
  personnelProtectionOk: boolean;
}

export interface FreezeTimeInput extends ThermalInput {
  initialWaterTempF?: number; // Default: processTempF (clamped > 32°F)
  pipeWallIn?: number;        // Default: 0.25 in
}

export interface FreezeTimeResult {
  applicable: boolean;
  hoursTo32F: number;
  hoursToSolidFreeze: number;
  freezeRisk: 'none' | 'low' | 'moderate' | 'high';
}

export interface FlowingTempDropInput extends ThermalInput {
  flowRateGpm: number;
  pipeLengthFt: number;
  fluidCp?: number;      // BTU/(lb·°F), water = 1.0
  fluidDensityLbGal?: number; // Water = 8.34 lb/gal
}

export interface FlowingTempDropResult {
  tempDropF: number;
  outletTempF: number;
  totalHeatLossBtuHr: number;
}

export interface ThermalEconomicsInput extends ThermalInput {
  pipeLengthFt?: number;          // Default 100 ft
  operatingHoursPerYear?: number; // Default 8760
  fuelCostPerMMBtu?: number;      // Default $12
  boilerEfficiency?: number;      // Default 0.80
  installCostPerFt?: number;      // Default $35
}

export interface ThermalEconomicsResult {
  bareHeatFluxBtuHrFt: number;
  insulatedHeatFluxBtuHrFt: number;
  annualEnergySavedMMBtu: number;
  annualSavingsUsd: number;
  simplePaybackMonths: number;
  co2AvoidedTonsYr: number;
}

export interface SpecMatrixRow {
  nominal: string;
  pipeOD: number;
  thicknessByTemp: Record<number, { minThickness: number; exceedsMax: boolean }>;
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
  if (lower.includes('cellular') || lower.includes('foamglas') || lower.includes('foam glass')) {
    return 0.29 + 0.00042 * (t - 75);
  }
  if (lower.includes('elastomer') || lower.includes('armaflex') || lower.includes('rubber')) {
    return 0.25 + 0.00030 * (t - 75);
  }
  if (lower.includes('mineral') || lower.includes('rockwool') || lower.includes('rock wool')) {
    return 0.24 + 0.00044 * Math.max(0, t - 75);
  }
  if (lower.includes('aerogel')) {
    return 0.14 + 0.00022 * Math.max(0, t - 75);
  }
  // Default: Fiberglass (ASTM C547)
  return 0.23 + 0.00046 * Math.max(0, t - 75);
}

/**
 * Typical max service temperature (°F) for outer-layer interface verification.
 */
export function getMaterialMaxServiceTempF(insulationType: string): number {
  const lower = insulationType.toLowerCase();
  if (lower.includes('elastomer') || lower.includes('armaflex') || lower.includes('rubber')) return 220;
  if (lower.includes('cellular') || lower.includes('foamglas') || lower.includes('foam glass')) return 900;
  if (lower.includes('fiberglass')) return 850;
  if (lower.includes('mineral') || lower.includes('rockwool') || lower.includes('rock wool')) return 1200;
  if (lower.includes('calcium') || lower.includes('silicate')) return 1200;
  if (lower.includes('aerogel')) return 1200;
  return 850;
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

function computeSurfaceHTotal(tSurf: number, tAmb: number, dOuterFt: number, windFps: number, eps: number): number {
  const dT = Math.max(0.5, Math.abs(tSurf - tAmb));
  const hConv = windFps > 0.5
    ? 0.68 * Math.pow(windFps, 0.6) / Math.pow(Math.max(0.1, dOuterFt), 0.4)
    : 0.296 * Math.pow(dT / Math.max(0.1, dOuterFt), 0.25);

  const tSurfR = tSurf + 459.67;
  const tAmbR = tAmb + 459.67;
  const hRad = 0.1713e-8 * eps * (tSurfR * tSurfR + tAmbR * tAmbR) * (tSurfR + tAmbR);
  return Math.max(0.4, hConv + hRad);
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
    const hTotal = computeSurfaceHTotal(tSurf, tAmb, dOuterFt, windFps, eps);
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

/**
 * Dual-layer radial resistance solver computing interface temperature between inner & outer layers.
 */
export function calculateMultiLayerThermal(input: MultiLayerThermalInput): MultiLayerThermalResult {
  const r1 = Math.max(0.25, input.pipeOD / 2);
  const r2 = r1 + Math.max(0.25, input.thickness);
  const r3 = r2 + Math.max(0.25, input.outerThickness);
  const tPipe = input.processTempF;
  const tAmb = input.ambientTempF;
  const eps = input.jacketEmittance ?? 0.2;
  const windFps = Math.max(0, input.windSpeedMph) * 1.46667;
  const dOuterFt = (2 * r3) / 12;

  let tSurf = tAmb + (tPipe - tAmb) * 0.12;
  let tInt = tAmb + (tPipe - tAmb) * 0.55;
  let qFlux = 0;

  for (let iter = 0; iter < 20; iter++) {
    const k1 = getMaterialKValue(input.insulationType, (tPipe + tInt) / 2);
    const k2 = getMaterialKValue(input.outerInsulationType, (tInt + tSurf) / 2);
    const rIns1 = (r3 * Math.log(r2 / r1)) / Math.max(0.08, k1);
    const rIns2 = (r3 * Math.log(r3 / r2)) / Math.max(0.08, k2);
    const hTotal = computeSurfaceHTotal(tSurf, tAmb, dOuterFt, windFps, eps);
    const rSurf = 1 / hTotal;
    const rTotal = rIns1 + rIns2 + rSurf;

    const nextSurf = tAmb + ((tPipe - tAmb) * rSurf) / rTotal;
    const nextInt = tPipe - ((tPipe - tAmb) * rIns1) / rTotal;
    tSurf = tSurf * 0.4 + nextSurf * 0.6;
    tInt = tInt * 0.4 + nextInt * 0.6;

    const outerAreaPerFt = (Math.PI * 2 * r3) / 12;
    qFlux = ((tPipe - tAmb) / rTotal) * outerAreaPerFt;
  }

  const outerMaxServiceTempF = getMaterialMaxServiceTempF(input.outerInsulationType);
  return {
    surfaceTempF: tSurf,
    interfaceTempF: tInt,
    heatFluxBtuHrFt: qFlux,
    outerMaxServiceTempF,
    interfaceTempOk: tInt <= outerMaxServiceTempF,
    personnelProtectionOk: tPipe < tAmb || tSurf <= 140,
  };
}

/**
 * Time-to-freeze estimator for stationary water in an insulated pipe when ambient < 32°F.
 */
export function calculateFreezeTimeHours(input: FreezeTimeInput): FreezeTimeResult {
  const tInit = input.initialWaterTempF ?? input.processTempF;
  if (input.ambientTempF >= 32 || tInit <= 32) {
    return { applicable: false, hoursTo32F: 0, hoursToSolidFreeze: 0, freezeRisk: 'none' };
  }
  const wall = input.pipeWallIn ?? 0.25;
  const idIn = Math.max(0.4, input.pipeOD - 2 * wall);
  // Water volume per linear ft (ft³/ft) * 62.4 lb/ft³
  const areaFt2 = Math.PI * Math.pow(idIn / 24, 2);
  const waterMassLbFt = areaFt2 * 62.4;

  // Evaluate radial heat loss at midpoint between tInit and 32°F, and at 32°F for latent freezing
  const midTemp = (tInit + 32) / 2;
  const qSensible = Math.max(0.5, Math.abs(solveCylindricalSurface({ ...input, processTempF: midTemp }).heatFluxBtuHrFt));
  const qLatent = Math.max(0.5, Math.abs(solveCylindricalSurface({ ...input, processTempF: 32 }).heatFluxBtuHrFt));

  // Sensible cooling to 32°F (cp = 1.0 BTU/lb·°F) + Latent heat of fusion (144 BTU/lb, 50% ice plug threshold)
  const hoursTo32F = (waterMassLbFt * 1.0 * (tInit - 32)) / qSensible;
  const hoursLatent = (waterMassLbFt * 144 * 0.5) / qLatent;
  const hoursToSolidFreeze = hoursTo32F + hoursLatent;

  const freezeRisk: FreezeTimeResult['freezeRisk'] =
    hoursTo32F < 4 ? 'high' : hoursTo32F < 12 ? 'moderate' : 'low';

  return { applicable: true, hoursTo32F, hoursToSolidFreeze, freezeRisk };
}

/**
 * Flowing liquid temperature drop along a pipe run.
 */
export function calculateFlowingTempDrop(input: FlowingTempDropInput): FlowingTempDropResult {
  const solved = solveCylindricalSurface(input);
  const lengthFt = Math.max(0, input.pipeLengthFt);
  const gpm = Math.max(0.1, input.flowRateGpm);
  const cp = input.fluidCp ?? 1.0;
  const density = input.fluidDensityLbGal ?? 8.34;
  const massFlowLbHr = gpm * 60 * density;
  const totalHeatLossBtuHr = solved.heatFluxBtuHrFt * lengthFt;
  const tempDropF = totalHeatLossBtuHr / Math.max(1, massFlowLbHr * cp);
  return {
    tempDropF,
    outletTempF: input.processTempF - tempDropF,
    totalHeatLossBtuHr,
  };
}

/**
 * Annual energy savings, simple payback (months), and avoided CO2 (short tons/yr) vs bare pipe.
 */
export function calculateThermalEconomics(input: ThermalEconomicsInput): ThermalEconomicsResult {
  const lengthFt = Math.max(1, input.pipeLengthFt ?? 100);
  const hoursYr = Math.max(1, input.operatingHoursPerYear ?? 8760);
  const fuelCost = Math.max(0.5, input.fuelCostPerMMBtu ?? 12);
  const eff = Math.max(0.3, Math.min(1.0, input.boilerEfficiency ?? 0.8));
  const installCostPerFt = Math.max(1, input.installCostPerFt ?? 35);

  const insulated = solveCylindricalSurface(input);
  const dBareFt = Math.max(0.05, input.pipeOD / 12);
  const windFps = Math.max(0, input.windSpeedMph) * 1.46667;
  // Bare oxidized steel pipe emittance ~0.80
  const hBare = computeSurfaceHTotal(input.processTempF, input.ambientTempF, dBareFt, windFps, 0.8);
  const bareAreaPerFt = Math.PI * dBareFt;
  const bareHeatFluxBtuHrFt = Math.abs(input.processTempF - input.ambientTempF) * hBare * bareAreaPerFt;
  const insulatedHeatFluxBtuHrFt = Math.abs(insulated.heatFluxBtuHrFt);

  const savedBtuHrFt = Math.max(0, bareHeatFluxBtuHrFt - insulatedHeatFluxBtuHrFt);
  const annualEnergySavedMMBtu = (savedBtuHrFt * lengthFt * hoursYr) / 1e6 / eff;
  const annualSavingsUsd = annualEnergySavedMMBtu * fuelCost;
  const totalInstallCost = installCostPerFt * lengthFt;
  const simplePaybackMonths = annualSavingsUsd > 0 ? (totalInstallCost / annualSavingsUsd) * 12 : 999;
  // EPA natural gas emission factor: ~117 lb CO2 / MMBtu -> short tons
  const co2AvoidedTonsYr = (annualEnergySavedMMBtu * 117) / 2000;

  return {
    bareHeatFluxBtuHrFt,
    insulatedHeatFluxBtuHrFt,
    annualEnergySavedMMBtu,
    annualSavingsUsd,
    simplePaybackMonths,
    co2AvoidedTonsYr,
  };
}

/**
 * Generates a 1-click ASTM C680 minimum-thickness specification matrix across pipe sizes x temps.
 */
export function generateSpecMatrix(
  baseInput: Omit<ThermalInput, 'pipeOD' | 'processTempF' | 'thickness'>,
  pipes: { nominal: string; pipeOD: number }[],
  tempsF: number[]
): SpecMatrixRow[] {
  return pipes.map((p) => {
    const thicknessByTemp: Record<number, { minThickness: number; exceedsMax: boolean }> = {};
    for (const tempF of tempsF) {
      const res = calculateOfflineThermal({
        ...baseInput,
        pipeOD: p.pipeOD,
        processTempF: tempF,
        thickness: 1.5,
      });
      thicknessByTemp[tempF] = {
        minThickness: res.recommendedMinThickness,
        exceedsMax: Boolean(res.exceedsMaxSweep),
      };
    }
    return { nominal: p.nominal, pipeOD: p.pipeOD, thicknessByTemp };
  });
}
