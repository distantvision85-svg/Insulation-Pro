/**
 * Pocket Tradesman™ & RAFF Industrial Pipefitter / Insulator Offline Reference Tables (v3.31.0)
 * Digitized from ANSI B36.10 / API 5L, ASME B16.5 / B16.9 / B16.10, and Pocket Tradesman field charts.
 */

export interface PipeScheduleRow {
  nps: string;
  odIn: number;
  odMm: number;
  stdWallIn?: number;
  stdLbFt?: number;
  xsWallIn?: number;
  xsLbFt?: number;
  sch40WallIn?: number;
  sch80WallIn?: number;
  sch160WallIn?: number;
  xxsWallIn?: number;
}

export const ANSI_PIPE_SCHEDULES: PipeScheduleRow[] = [
  { nps: '1/8',   odIn: 0.405,  odMm: 10.3,   stdWallIn: 0.068, stdLbFt: 0.245, xsWallIn: 0.095, xsLbFt: 0.315, sch40WallIn: 0.068, sch80WallIn: 0.095 },
  { nps: '1/4',   odIn: 0.540,  odMm: 13.7,   stdWallIn: 0.088, stdLbFt: 0.424, xsWallIn: 0.119, xsLbFt: 0.535, sch40WallIn: 0.088, sch80WallIn: 0.119 },
  { nps: '3/8',   odIn: 0.675,  odMm: 17.1,   stdWallIn: 0.091, stdLbFt: 0.57,  xsWallIn: 0.126, xsLbFt: 0.74,  sch40WallIn: 0.091, sch80WallIn: 0.126 },
  { nps: '1/2',   odIn: 0.840,  odMm: 21.3,   stdWallIn: 0.109, stdLbFt: 0.85,  xsWallIn: 0.147, xsLbFt: 1.09,  sch40WallIn: 0.109, sch80WallIn: 0.147, sch160WallIn: 0.188, xxsWallIn: 0.294 },
  { nps: '3/4',   odIn: 1.050,  odMm: 26.7,   stdWallIn: 0.113, stdLbFt: 1.13,  xsWallIn: 0.154, xsLbFt: 1.47,  sch40WallIn: 0.113, sch80WallIn: 0.154, sch160WallIn: 0.219, xxsWallIn: 0.308 },
  { nps: '1',     odIn: 1.315,  odMm: 33.4,   stdWallIn: 0.133, stdLbFt: 1.68,  xsWallIn: 0.179, xsLbFt: 2.17,  sch40WallIn: 0.133, sch80WallIn: 0.179, sch160WallIn: 0.250, xxsWallIn: 0.358 },
  { nps: '1-1/4', odIn: 1.660,  odMm: 42.2,   stdWallIn: 0.140, stdLbFt: 2.27,  xsWallIn: 0.191, xsLbFt: 3.00,  sch40WallIn: 0.140, sch80WallIn: 0.191, sch160WallIn: 0.250, xxsWallIn: 0.382 },
  { nps: '1-1/2', odIn: 1.900,  odMm: 48.3,   stdWallIn: 0.145, stdLbFt: 2.72,  xsWallIn: 0.200, xsLbFt: 3.63,  sch40WallIn: 0.145, sch80WallIn: 0.200, sch160WallIn: 0.281, xxsWallIn: 0.400 },
  { nps: '2',     odIn: 2.375,  odMm: 60.3,   stdWallIn: 0.154, stdLbFt: 3.65,  xsWallIn: 0.218, xsLbFt: 5.02,  sch40WallIn: 0.154, sch80WallIn: 0.218, sch160WallIn: 0.344, xxsWallIn: 0.436 },
  { nps: '2-1/2', odIn: 2.875,  odMm: 73.0,   stdWallIn: 0.203, stdLbFt: 5.79,  xsWallIn: 0.276, xsLbFt: 7.66,  sch40WallIn: 0.203, sch80WallIn: 0.276, sch160WallIn: 0.375, xxsWallIn: 0.552 },
  { nps: '3',     odIn: 3.500,  odMm: 88.9,   stdWallIn: 0.216, stdLbFt: 7.58,  xsWallIn: 0.300, xsLbFt: 10.25, sch40WallIn: 0.216, sch80WallIn: 0.300, sch160WallIn: 0.438, xxsWallIn: 0.600 },
  { nps: '3-1/2', odIn: 4.000,  odMm: 101.6,  stdWallIn: 0.226, stdLbFt: 9.11,  xsWallIn: 0.318, xsLbFt: 12.50, sch40WallIn: 0.226, sch80WallIn: 0.318, xxsWallIn: 0.636 },
  { nps: '4',     odIn: 4.500,  odMm: 114.3,  stdWallIn: 0.237, stdLbFt: 10.79, xsWallIn: 0.337, xsLbFt: 14.98, sch40WallIn: 0.237, sch80WallIn: 0.337, sch160WallIn: 0.531, xxsWallIn: 0.674 },
  { nps: '5',     odIn: 5.563,  odMm: 141.3,  stdWallIn: 0.258, stdLbFt: 14.62, xsWallIn: 0.375, xsLbFt: 20.78, sch40WallIn: 0.258, sch80WallIn: 0.375, sch160WallIn: 0.625, xxsWallIn: 0.750 },
  { nps: '6',     odIn: 6.625,  odMm: 168.3,  stdWallIn: 0.280, stdLbFt: 18.97, xsWallIn: 0.432, xsLbFt: 28.57, sch40WallIn: 0.280, sch80WallIn: 0.432, sch160WallIn: 0.719, xxsWallIn: 0.864 },
  { nps: '8',     odIn: 8.625,  odMm: 219.1,  stdWallIn: 0.322, stdLbFt: 28.55, xsWallIn: 0.500, xsLbFt: 43.39, sch40WallIn: 0.322, sch80WallIn: 0.500, sch160WallIn: 0.906, xxsWallIn: 0.875 },
  { nps: '10',    odIn: 10.750, odMm: 273.0,  stdWallIn: 0.365, stdLbFt: 40.48, xsWallIn: 0.500, xsLbFt: 54.74, sch40WallIn: 0.365, sch80WallIn: 0.594, sch160WallIn: 1.125, xxsWallIn: 1.000 },
  { nps: '12',    odIn: 12.750, odMm: 323.8,  stdWallIn: 0.375, stdLbFt: 49.56, xsWallIn: 0.500, xsLbFt: 65.42, sch40WallIn: 0.406, sch80WallIn: 0.688, sch160WallIn: 1.312, xxsWallIn: 1.000 },
  { nps: '14',    odIn: 14.000, odMm: 355.6,  stdWallIn: 0.375, stdLbFt: 54.57, xsWallIn: 0.500, xsLbFt: 72.09, sch40WallIn: 0.438, sch80WallIn: 0.750, sch160WallIn: 1.406 },
  { nps: '16',    odIn: 16.000, odMm: 406.4,  stdWallIn: 0.375, stdLbFt: 62.58, xsWallIn: 0.500, xsLbFt: 82.77, sch40WallIn: 0.500, sch80WallIn: 0.844, sch160WallIn: 1.594 },
  { nps: '18',    odIn: 18.000, odMm: 457.2,  stdWallIn: 0.375, stdLbFt: 70.59, xsWallIn: 0.500, xsLbFt: 93.45, sch40WallIn: 0.562, sch80WallIn: 0.938, sch160WallIn: 1.781 },
  { nps: '20',    odIn: 20.000, odMm: 508.0,  stdWallIn: 0.375, stdLbFt: 78.60, xsWallIn: 0.500, xsLbFt: 104.13, sch40WallIn: 0.594, sch80WallIn: 1.031, sch160WallIn: 1.969 },
  { nps: '22',    odIn: 22.000, odMm: 558.8,  stdWallIn: 0.375, stdLbFt: 86.61, xsWallIn: 0.500, xsLbFt: 114.81, sch80WallIn: 1.125, sch160WallIn: 2.125 },
  { nps: '24',    odIn: 24.000, odMm: 609.6,  stdWallIn: 0.375, stdLbFt: 94.62, xsWallIn: 0.500, xsLbFt: 125.49, sch40WallIn: 0.688, sch80WallIn: 1.219, sch160WallIn: 2.344 },
  { nps: '26',    odIn: 26.000, odMm: 660.4,  stdWallIn: 0.375, stdLbFt: 102.63, xsWallIn: 0.500, xsLbFt: 136.17 },
  { nps: '28',    odIn: 28.000, odMm: 711.2,  stdWallIn: 0.375, stdLbFt: 110.64, xsWallIn: 0.500, xsLbFt: 146.85 },
  { nps: '30',    odIn: 30.000, odMm: 762.0,  stdWallIn: 0.375, stdLbFt: 118.65, xsWallIn: 0.500, xsLbFt: 157.53 },
  { nps: '32',    odIn: 32.000, odMm: 812.8,  stdWallIn: 0.375, stdLbFt: 126.66, xsWallIn: 0.500, xsLbFt: 168.21 },
  { nps: '34',    odIn: 34.000, odMm: 863.6,  stdWallIn: 0.375, stdLbFt: 134.67, xsWallIn: 0.500, xsLbFt: 178.89 },
  { nps: '36',    odIn: 36.000, odMm: 914.4,  stdWallIn: 0.375, stdLbFt: 142.68, xsWallIn: 0.500, xsLbFt: 189.57 },
  { nps: '38',    odIn: 38.000, odMm: 965.2,  stdWallIn: 0.375, stdLbFt: 150.69, xsWallIn: 0.500, xsLbFt: 200.25 },
  { nps: '40',    odIn: 40.000, odMm: 1016.0, stdWallIn: 0.375, stdLbFt: 158.70, xsWallIn: 0.500, xsLbFt: 210.93 },
  { nps: '42',    odIn: 42.000, odMm: 1066.8, stdWallIn: 0.375, stdLbFt: 166.71, xsWallIn: 0.500, xsLbFt: 221.61 },
  { nps: '48',    odIn: 48.000, odMm: 1219.2, stdWallIn: 0.375, stdLbFt: 190.74, xsWallIn: 0.500, xsLbFt: 253.65 },
  { nps: '54',    odIn: 54.000, odMm: 1371.6, stdWallIn: 0.375, stdLbFt: 214.77, xsWallIn: 0.500, xsLbFt: 285.69 },
  { nps: '60',    odIn: 60.000, odMm: 1524.0, stdWallIn: 0.375, stdLbFt: 238.80, xsWallIn: 0.500, xsLbFt: 317.73 },
];

export interface WeldFittingTakeoffRow {
  nps: string;
  el90LrIn: number;
  el45LrIn: number;
  el90SrIn?: number;
  teeCenterIn: number;
  capLenIn: number;
  reducerHIn?: number;
}

// ASME B16.9 Seamless Welding Fittings Center-to-End Takeoff (inches; mm = in * 25.4)
export const WELD_FITTING_TAKEOFFS: WeldFittingTakeoffRow[] = [
  { nps: '1/2',   el90LrIn: 1.5,   el45LrIn: 0.625, teeCenterIn: 1.0,    capLenIn: 1.0 },
  { nps: '3/4',   el90LrIn: 1.125, el45LrIn: 0.438, teeCenterIn: 1.125,  capLenIn: 1.0,  reducerHIn: 1.5 },
  { nps: '1',     el90LrIn: 1.5,   el45LrIn: 0.875, el90SrIn: 1.0,  teeCenterIn: 1.5,   capLenIn: 1.5,  reducerHIn: 2.0 },
  { nps: '1-1/4', el90LrIn: 1.875, el45LrIn: 1.0,   el90SrIn: 1.25, teeCenterIn: 1.875, capLenIn: 1.5,  reducerHIn: 2.0 },
  { nps: '1-1/2', el90LrIn: 2.25,  el45LrIn: 1.125, el90SrIn: 1.5,  teeCenterIn: 2.25,  capLenIn: 1.5,  reducerHIn: 2.5 },
  { nps: '2',     el90LrIn: 3.0,   el45LrIn: 1.375, el90SrIn: 2.0,  teeCenterIn: 2.5,   capLenIn: 1.5,  reducerHIn: 3.0 },
  { nps: '2-1/2', el90LrIn: 3.75,  el45LrIn: 1.75,  el90SrIn: 2.5,  teeCenterIn: 3.0,   capLenIn: 1.5,  reducerHIn: 3.5 },
  { nps: '3',     el90LrIn: 4.5,   el45LrIn: 2.0,   el90SrIn: 3.0,  teeCenterIn: 3.375, capLenIn: 2.0,  reducerHIn: 3.5 },
  { nps: '4',     el90LrIn: 6.0,   el45LrIn: 2.5,   el90SrIn: 4.0,  teeCenterIn: 4.125, capLenIn: 2.5,  reducerHIn: 4.0 },
  { nps: '5',     el90LrIn: 7.5,   el45LrIn: 3.125, el90SrIn: 5.0,  teeCenterIn: 4.875, capLenIn: 3.0,  reducerHIn: 5.0 },
  { nps: '6',     el90LrIn: 9.0,   el45LrIn: 3.75,  el90SrIn: 6.0,  teeCenterIn: 5.625, capLenIn: 3.5,  reducerHIn: 5.5 },
  { nps: '8',     el90LrIn: 12.0,  el45LrIn: 5.0,   el90SrIn: 8.0,  teeCenterIn: 7.0,   capLenIn: 4.0,  reducerHIn: 6.0 },
  { nps: '10',    el90LrIn: 15.0,  el45LrIn: 6.25,  el90SrIn: 10.0, teeCenterIn: 8.5,   capLenIn: 5.0,  reducerHIn: 7.0 },
  { nps: '12',    el90LrIn: 18.0,  el45LrIn: 7.5,   el90SrIn: 12.0, teeCenterIn: 10.0,  capLenIn: 6.0,  reducerHIn: 8.0 },
  { nps: '14',    el90LrIn: 21.0,  el45LrIn: 8.75,  el90SrIn: 14.0, teeCenterIn: 11.0,  capLenIn: 6.5,  reducerHIn: 13.0 },
  { nps: '16',    el90LrIn: 24.0,  el45LrIn: 10.0,  el90SrIn: 16.0, teeCenterIn: 12.0,  capLenIn: 7.0,  reducerHIn: 14.0 },
  { nps: '18',    el90LrIn: 27.0,  el45LrIn: 11.25, el90SrIn: 18.0, teeCenterIn: 13.5,  capLenIn: 8.0,  reducerHIn: 15.0 },
  { nps: '20',    el90LrIn: 30.0,  el45LrIn: 12.5,  el90SrIn: 20.0, teeCenterIn: 15.0,  capLenIn: 9.0,  reducerHIn: 20.0 },
  { nps: '24',    el90LrIn: 36.0,  el45LrIn: 15.0,  el90SrIn: 24.0, teeCenterIn: 17.0,  capLenIn: 10.5, reducerHIn: 20.0 },
  { nps: '30',    el90LrIn: 45.0,  el45LrIn: 18.5,  el90SrIn: 30.0, teeCenterIn: 22.0,  capLenIn: 10.5, reducerHIn: 24.0 },
  { nps: '36',    el90LrIn: 54.0,  el45LrIn: 22.25, el90SrIn: 36.0, teeCenterIn: 26.5,  capLenIn: 10.5, reducerHIn: 24.0 },
  { nps: '42',    el90LrIn: 63.0,  el45LrIn: 26.0,  el90SrIn: 42.0, teeCenterIn: 30.0,  capLenIn: 12.0, reducerHIn: 24.0 },
];

export interface IsoAbbreviation {
  code: string;
  meaning: string;
  group: 'End / Fitting' | 'Elevation / Ref' | 'Instrumentation / Valve';
}

export const ISO_PID_ABBREVIATIONS: IsoAbbreviation[] = [
  { code: 'BE',   meaning: 'Beveled End', group: 'End / Fitting' },
  { code: 'PE',   meaning: 'Plain End', group: 'End / Fitting' },
  { code: 'BW',   meaning: 'Butt Weld', group: 'End / Fitting' },
  { code: 'SW',   meaning: 'Socket Weld', group: 'End / Fitting' },
  { code: 'TE',   meaning: 'Threaded End', group: 'End / Fitting' },
  { code: 'SO',   meaning: 'Slip-On Flange', group: 'End / Fitting' },
  { code: 'RTJ',  meaning: 'Ring Type Joint (High-Pressure Flange)', group: 'End / Fitting' },
  { code: 'SCH',  meaning: 'Pipe Wall Schedule', group: 'End / Fitting' },
  { code: 'XH',   meaning: 'Extra Heavy (XS)', group: 'End / Fitting' },
  { code: 'XXH',  meaning: 'Double Extra Heavy (XXS)', group: 'End / Fitting' },
  { code: 'CONC', meaning: 'Concentric Reducer', group: 'End / Fitting' },
  { code: 'ECC',  meaning: 'Eccentric Reducer', group: 'End / Fitting' },
  { code: 'FOB',  meaning: 'Flat on Bottom (Eccentric Reducer)', group: 'Elevation / Ref' },
  { code: 'FOT',  meaning: 'Flat on Top (Eccentric Reducer)', group: 'Elevation / Ref' },
  { code: 'ELEV', meaning: 'Elevation', group: 'Elevation / Ref' },
  { code: 'BOP',  meaning: 'Bottom of Pipe', group: 'Elevation / Ref' },
  { code: 'TOC',  meaning: 'Top of Concrete', group: 'Elevation / Ref' },
  { code: 'TOS',  meaning: 'Top of Steel', group: 'Elevation / Ref' },
  { code: 'SC',   meaning: 'Sample Connection', group: 'Instrumentation / Valve' },
  { code: 'NC',   meaning: 'Normally Closed', group: 'Instrumentation / Valve' },
  { code: 'NO',   meaning: 'Normally Open', group: 'Instrumentation / Valve' },
  { code: 'LC',   meaning: 'Level Controller', group: 'Instrumentation / Valve' },
  { code: 'LA',   meaning: 'Level Alarm', group: 'Instrumentation / Valve' },
  { code: 'LI',   meaning: 'Level Indicator', group: 'Instrumentation / Valve' },
  { code: 'PI',   meaning: 'Pressure Indicator', group: 'Instrumentation / Valve' },
  { code: 'TI',   meaning: 'Temperature Indicator', group: 'Instrumentation / Valve' },
  { code: 'TW',   meaning: 'Thermowell (Temperature Well)', group: 'Instrumentation / Valve' },
  { code: 'WOG',  meaning: 'Water, Oil, or Gas (Ambient Valve Rating)', group: 'Instrumentation / Valve' },
];

export const METALLURGY_SERVICE_GUIDE = [
  {
    service: 'Regular Service (Sweet)',
    flanges: 'ASTM A105',
    fittings: 'ASTM A234 WPB',
    studs: 'ASTM A193 B7',
    insulationNote: 'Standard carbon-steel hot/ambient lines (-20°F to 800°F). Check CUI coating under 350°F.',
  },
  {
    service: 'Low Temp / Sour Service',
    flanges: 'ASTM A350 LF2',
    fittings: 'ASTM A420 WPL6',
    studs: 'ASTM A320 L7',
    insulationNote: 'Sub-zero / cold process down to -50°F. Requires continuous vapor barrier & zero screw punctures.',
  },
] as const;

export const HYDROSTATIC_TEST_RATINGS = [
  { pressureClass: '150#',  maxPsi: 450,  maxKpa: 3103 },
  { pressureClass: '300#',  maxPsi: 1125, maxKpa: 7757 },
  { pressureClass: '400#',  maxPsi: 1500, maxKpa: 10342 },
  { pressureClass: '600#',  maxPsi: 2225, maxKpa: 15341 },
  { pressureClass: '900#',  maxPsi: 3350, maxKpa: 23098 },
  { pressureClass: '1500#', maxPsi: 5575, maxKpa: 38440 },
  { pressureClass: '2500#', maxPsi: 9275, maxKpa: 63951 },
] as const;

export function calcOffset45Travel(setInches: number): number {
  return setInches * 1.41421356;
}

export function calcOffset45Set(travelInches: number): number {
  return travelInches / 1.41421356;
}

export function inchesToDecimalFeet(inches: number): number {
  return inches / 12;
}
