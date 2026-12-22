import { PIPE_SIZES } from '../constants';

export type PressureClass = 150 | 300 | 600 | 900 | 1500;

export function normalizePressureClass(raw: unknown): PressureClass {
  const n = Number(raw);
  if (n === 300 || n === 600 || n === 900 || n === 1500) return n;
  return 150;
}
export type CatalogComponentType =
  | 'gate'
  | 'globe'
  | 'ball'
  | 'check'
  | 'butterfly'
  | 'flange-pair'
  | 'grooved-coupling'
  | 'y-strainer'
  | 'basket-strainer'
  | 'steam-trap'
  | 'expansion-joint'
  | 'control-valve';

export interface FlangeSpec {
  od: number;         // Flange outside diameter (in)
  thickness: number;  // Flange thickness incl. RF (in)
  boltCircle: number; // Bolt circle diameter (in)
  boltCount: number;
  boltDia: number;
  studLen: number;    // Standard RF stud bolt length (in)
  wrenchSize?: string; // Heavy hex nut wrench size (in)
  rtjStudLen?: number; // Ring Type Joint stud bolt length (in)
  rtjRing?: string;    // ASME B16.20 RTJ Ring Number (e.g. R45)
}

export interface ValveFaceToFace {
  gate?: number;
  globe?: number;
  ball?: number;
  check?: number;
  butterfly?: number;
}

export interface GroovedSpec {
  od: number;     // Outer housing diameter across bolts (in)
  width: number;  // Axial housing width (in)
}

export interface DataPlateRecord {
  tag?: string;
  manufacturer?: string;
  model?: string;
  nominal: string;
  pressureClass: PressureClass;
  componentType: CatalogComponentType;
  bodyMaterial?: string;
  ratingText?: string;
  confidence?: 'high' | 'medium' | 'low';
  rawText?: string;
}

export interface ValveBoxDimensions {
  nominal: string;
  pipeOD: number;
  pressureClass: PressureClass;
  componentType: CatalogComponentType;
  componentLabel: string;
  standardRef: string;
  flangeOD: number;
  faceToFace: number;
  boltPullClearance: number;
  insulationThickness: number;
  boxOD: number;              // Finished insulated box OD
  boxLength: number;          // Axial box length incl. bolt-pull clearance
  wrapperStretchout: number;  // Flat sheet circumference + lap
  pipeJacketOD: number;       // Cutout diameter on 2-PC split end discs
  endDiscCutOD: number;       // Outer cut diameter for 2-PC split end discs (with flange)
  blanketAreaSqFt: number;    // Body wrapper + end discs surface area (sq ft)
  hasBonnet: boolean;         // True for valves, false for flange-pair & grooved-coupling
  bonnetHeight: number;       // Centerline to top of bonnet/packing gland (in)
  bonnetDiameter: number;     // Insulated bonnet hood OD (in)
  stemCutoutDiameter: number; // Packing gland / yoke stem cutout Ø (in)
  bonnetAreaSqFt: number;     // Bonnet hood + top collar area (sq ft)
  totalBlanketAreaSqFt: number; // Body + bonnet total removable blanket area (sq ft)
  dRingStraps: number;        // Recommended D-ring / lace-hook strap count
  bonnetNote: string;         // API 600/623/608 or manufacturer profile note
  sideLegLength: number;      // Y-strainer blowdown leg / basket drop length (in)
  sideLegOD: number;          // Insulated drop-leg OD (in)
}

export interface BonnetProfile {
  hasBonnet: boolean;
  bonnetHeight: number;
  bonnetNeckOD: number;
  stemCutoutDiameter: number;
  note: string;
}

export interface BodyMaterialRating {
  code: string;
  gradeLabel: string;
  maxTempF: number;
  minTempF: number;
  suggestedServiceTempF: number;
  recommendedInsulation: string;
  highTempFlag: boolean;
  coldServiceFlag: boolean;
  serviceNote: string;
}

export const COMPONENT_LABELS: Record<CatalogComponentType, string> = {
  'gate': 'Gate Valve (Flanged)',
  'globe': 'Globe Valve (Flanged)',
  'ball': 'Ball Valve (Flanged)',
  'check': 'Swing Check Valve',
  'butterfly': 'Butterfly Valve (Wafer/Lug)',
  'flange-pair': 'ASME Flange Pair',
  'grooved-coupling': 'Grooved Coupling (Victaulic)',
  'y-strainer': 'Y-Strainer (Flanged)',
  'basket-strainer': 'Basket Strainer (Simplex)',
  'steam-trap': 'Steam Trap (Flanged)',
  'expansion-joint': 'Expansion Joint (Bellows)',
  'control-valve': 'Control Valve (ISA-75 / Fisher)',
};

// ASME B16.5 Raised-Face Flange Dimensions (inches)
export const ASME_B16_5_FLANGES: Record<PressureClass, Record<string, FlangeSpec>> = {
  150: {
    '1/2':   { od: 3.50,  thickness: 0.44, boltCircle: 2.38,  boltCount: 4,  boltDia: 0.500, studLen: 2.25 },
    '3/4':   { od: 3.88,  thickness: 0.50, boltCircle: 2.75,  boltCount: 4,  boltDia: 0.500, studLen: 2.50 },
    '1':     { od: 4.25,  thickness: 0.56, boltCircle: 3.12,  boltCount: 4,  boltDia: 0.500, studLen: 2.50 },
    '1-1/4': { od: 4.62,  thickness: 0.62, boltCircle: 3.50,  boltCount: 4,  boltDia: 0.500, studLen: 2.75 },
    '1-1/2': { od: 5.00,  thickness: 0.69, boltCircle: 3.88,  boltCount: 4,  boltDia: 0.500, studLen: 2.75 },
    '2':     { od: 6.00,  thickness: 0.75, boltCircle: 4.75,  boltCount: 4,  boltDia: 0.625, studLen: 3.25 },
    '2-1/2': { od: 7.00,  thickness: 0.88, boltCircle: 5.50,  boltCount: 4,  boltDia: 0.625, studLen: 3.50 },
    '3':     { od: 7.50,  thickness: 0.94, boltCircle: 6.00,  boltCount: 4,  boltDia: 0.625, studLen: 3.50 },
    '3-1/2': { od: 8.50,  thickness: 0.94, boltCircle: 7.00,  boltCount: 8,  boltDia: 0.625, studLen: 3.50 },
    '4':     { od: 9.00,  thickness: 0.94, boltCircle: 7.50,  boltCount: 8,  boltDia: 0.625, studLen: 3.50 },
    '5':     { od: 10.00, thickness: 0.94, boltCircle: 8.50,  boltCount: 8,  boltDia: 0.750, studLen: 3.75 },
    '6':     { od: 11.00, thickness: 1.00, boltCircle: 9.50,  boltCount: 8,  boltDia: 0.750, studLen: 4.00 },
    '8':     { od: 13.50, thickness: 1.12, boltCircle: 11.75, boltCount: 8,  boltDia: 0.750, studLen: 4.25 },
    '10':    { od: 16.00, thickness: 1.19, boltCircle: 14.25, boltCount: 12, boltDia: 0.875, studLen: 4.50 },
    '12':    { od: 19.00, thickness: 1.25, boltCircle: 17.00, boltCount: 12, boltDia: 0.875, studLen: 4.75 },
    '14':    { od: 21.00, thickness: 1.38, boltCircle: 18.75, boltCount: 12, boltDia: 1.000, studLen: 5.25 },
    '16':    { od: 23.50, thickness: 1.44, boltCircle: 21.25, boltCount: 16, boltDia: 1.000, studLen: 5.25 },
    '18':    { od: 25.00, thickness: 1.56, boltCircle: 22.75, boltCount: 16, boltDia: 1.125, studLen: 5.75 },
    '20':    { od: 27.50, thickness: 1.69, boltCircle: 25.00, boltCount: 20, boltDia: 1.125, studLen: 6.25 },
    '24':    { od: 32.00, thickness: 1.88, boltCircle: 29.50, boltCount: 20, boltDia: 1.250, studLen: 6.75 },
  },
  300: {
    '1/2':   { od: 3.75,  thickness: 0.56, boltCircle: 2.62,  boltCount: 4,  boltDia: 0.500, studLen: 2.50 },
    '3/4':   { od: 4.62,  thickness: 0.62, boltCircle: 3.25,  boltCount: 4,  boltDia: 0.625, studLen: 3.00 },
    '1':     { od: 4.88,  thickness: 0.69, boltCircle: 3.50,  boltCount: 4,  boltDia: 0.625, studLen: 3.00 },
    '1-1/4': { od: 5.25,  thickness: 0.75, boltCircle: 3.88,  boltCount: 4,  boltDia: 0.625, studLen: 3.25 },
    '1-1/2': { od: 6.12,  thickness: 0.81, boltCircle: 4.50,  boltCount: 4,  boltDia: 0.750, studLen: 3.50 },
    '2':     { od: 6.50,  thickness: 0.88, boltCircle: 5.00,  boltCount: 8,  boltDia: 0.625, studLen: 3.50 },
    '2-1/2': { od: 7.50,  thickness: 1.00, boltCircle: 5.88,  boltCount: 8,  boltDia: 0.750, studLen: 4.00 },
    '3':     { od: 8.25,  thickness: 1.12, boltCircle: 6.62,  boltCount: 8,  boltDia: 0.750, studLen: 4.25 },
    '3-1/2': { od: 9.00,  thickness: 1.19, boltCircle: 7.25,  boltCount: 8,  boltDia: 0.750, studLen: 4.25 },
    '4':     { od: 10.00, thickness: 1.25, boltCircle: 7.88,  boltCount: 8,  boltDia: 0.750, studLen: 4.50 },
    '5':     { od: 11.00, thickness: 1.38, boltCircle: 9.25,  boltCount: 8,  boltDia: 0.750, studLen: 4.75 },
    '6':     { od: 12.50, thickness: 1.44, boltCircle: 10.62, boltCount: 12, boltDia: 0.750, studLen: 4.75 },
    '8':     { od: 15.00, thickness: 1.62, boltCircle: 13.00, boltCount: 12, boltDia: 0.875, studLen: 5.50 },
    '10':    { od: 17.50, thickness: 1.88, boltCircle: 15.25, boltCount: 16, boltDia: 1.000, studLen: 6.25 },
    '12':    { od: 20.50, thickness: 2.00, boltCircle: 17.75, boltCount: 16, boltDia: 1.125, studLen: 6.75 },
    '14':    { od: 23.00, thickness: 2.12, boltCircle: 20.25, boltCount: 20, boltDia: 1.125, studLen: 7.00 },
    '16':    { od: 25.50, thickness: 2.25, boltCircle: 22.50, boltCount: 20, boltDia: 1.250, studLen: 7.50 },
    '18':    { od: 28.00, thickness: 2.38, boltCircle: 24.75, boltCount: 24, boltDia: 1.250, studLen: 7.75 },
    '20':    { od: 30.50, thickness: 2.50, boltCircle: 27.00, boltCount: 24, boltDia: 1.250, studLen: 8.00 },
    '24':    { od: 36.00, thickness: 2.75, boltCircle: 32.00, boltCount: 24, boltDia: 1.500, studLen: 9.00 },
  },
  600: {
    '1/2':   { od: 3.75,  thickness: 0.56, boltCircle: 2.62,  boltCount: 4,  boltDia: 0.500, studLen: 3.00 },
    '3/4':   { od: 4.62,  thickness: 0.62, boltCircle: 3.25,  boltCount: 4,  boltDia: 0.625, studLen: 3.50 },
    '1':     { od: 4.88,  thickness: 0.69, boltCircle: 3.50,  boltCount: 4,  boltDia: 0.625, studLen: 3.50 },
    '1-1/4': { od: 5.25,  thickness: 0.81, boltCircle: 3.88,  boltCount: 4,  boltDia: 0.625, studLen: 3.75 },
    '1-1/2': { od: 6.12,  thickness: 0.88, boltCircle: 4.50,  boltCount: 4,  boltDia: 0.750, studLen: 4.25 },
    '2':     { od: 6.50,  thickness: 1.00, boltCircle: 5.00,  boltCount: 8,  boltDia: 0.625, studLen: 4.25 },
    '2-1/2': { od: 7.50,  thickness: 1.12, boltCircle: 5.88,  boltCount: 8,  boltDia: 0.750, studLen: 4.75 },
    '3':     { od: 8.25,  thickness: 1.25, boltCircle: 6.62,  boltCount: 8,  boltDia: 0.750, studLen: 5.00 },
    '3-1/2': { od: 9.00,  thickness: 1.38, boltCircle: 7.25,  boltCount: 8,  boltDia: 0.875, studLen: 5.50 },
    '4':     { od: 10.75, thickness: 1.50, boltCircle: 8.50,  boltCount: 8,  boltDia: 0.875, studLen: 5.75 },
    '5':     { od: 13.00, thickness: 1.75, boltCircle: 10.50, boltCount: 8,  boltDia: 1.000, studLen: 6.50 },
    '6':     { od: 14.00, thickness: 1.88, boltCircle: 11.50, boltCount: 12, boltDia: 1.000, studLen: 6.75 },
    '8':     { od: 16.50, thickness: 2.19, boltCircle: 13.75, boltCount: 12, boltDia: 1.125, studLen: 7.50 },
    '10':    { od: 20.00, thickness: 2.50, boltCircle: 17.00, boltCount: 16, boltDia: 1.250, studLen: 8.50 },
    '12':    { od: 22.00, thickness: 2.62, boltCircle: 19.25, boltCount: 20, boltDia: 1.250, studLen: 8.75 },
    '14':    { od: 23.75, thickness: 2.75, boltCircle: 20.75, boltCount: 20, boltDia: 1.375, studLen: 9.25 },
    '16':    { od: 27.00, thickness: 3.00, boltCircle: 23.75, boltCount: 20, boltDia: 1.500, studLen: 10.00 },
    '18':    { od: 29.25, thickness: 3.25, boltCircle: 25.75, boltCount: 20, boltDia: 1.625, studLen: 10.75 },
    '20':    { od: 32.00, thickness: 3.50, boltCircle: 28.50, boltCount: 24, boltDia: 1.625, studLen: 11.25 },
    '24':    { od: 37.00, thickness: 4.00, boltCircle: 33.00, boltCount: 24, boltDia: 1.875, studLen: 13.00, wrenchSize: '2-15/16', rtjStudLen: 13.50, rtjRing: 'R77' },
  },
  900: {
    '1/2':   { od: 4.75,  thickness: 0.88, boltCircle: 3.25,  boltCount: 4,  boltDia: 0.750, studLen: 4.00,  wrenchSize: '1-1/4',   rtjStudLen: 4.25,  rtjRing: 'R12' },
    '3/4':   { od: 5.12,  thickness: 1.00, boltCircle: 3.50,  boltCount: 4,  boltDia: 0.750, studLen: 4.25,  wrenchSize: '1-1/4',   rtjStudLen: 4.50,  rtjRing: 'R14' },
    '1':     { od: 5.88,  thickness: 1.12, boltCircle: 4.00,  boltCount: 4,  boltDia: 0.875, studLen: 4.75,  wrenchSize: '1-7/16',  rtjStudLen: 5.00,  rtjRing: 'R16' },
    '1-1/2': { od: 7.00,  thickness: 1.25, boltCircle: 4.88,  boltCount: 4,  boltDia: 1.000, studLen: 5.25,  wrenchSize: '1-5/8',   rtjStudLen: 5.50,  rtjRing: 'R20' },
    '2':     { od: 8.50,  thickness: 1.50, boltCircle: 6.50,  boltCount: 8,  boltDia: 0.875, studLen: 5.50,  wrenchSize: '1-7/16',  rtjStudLen: 5.75,  rtjRing: 'R24' },
    '3':     { od: 9.50,  thickness: 1.50, boltCircle: 7.50,  boltCount: 8,  boltDia: 0.875, studLen: 5.50,  wrenchSize: '1-7/16',  rtjStudLen: 5.75,  rtjRing: 'R31' },
    '4':     { od: 11.50, thickness: 1.75, boltCircle: 9.25,  boltCount: 8,  boltDia: 1.125, studLen: 6.50,  wrenchSize: '1-13/16', rtjStudLen: 6.75,  rtjRing: 'R37' },
    '6':     { od: 15.00, thickness: 2.19, boltCircle: 12.50, boltCount: 12, boltDia: 1.125, studLen: 7.50,  wrenchSize: '1-13/16', rtjStudLen: 7.75,  rtjRing: 'R45' },
    '8':     { od: 18.50, thickness: 2.50, boltCircle: 15.50, boltCount: 12, boltDia: 1.375, studLen: 8.50,  wrenchSize: '2-3/16',  rtjStudLen: 8.75,  rtjRing: 'R49' },
    '10':    { od: 21.50, thickness: 2.75, boltCircle: 18.50, boltCount: 16, boltDia: 1.375, studLen: 9.00,  wrenchSize: '2-3/16',  rtjStudLen: 9.25,  rtjRing: 'R53' },
    '12':    { od: 24.00, thickness: 3.12, boltCircle: 21.00, boltCount: 20, boltDia: 1.375, studLen: 9.75,  wrenchSize: '2-3/16',  rtjStudLen: 10.00, rtjRing: 'R57' },
    '14':    { od: 25.25, thickness: 3.38, boltCircle: 22.00, boltCount: 20, boltDia: 1.500, studLen: 10.50, wrenchSize: '2-3/8',   rtjStudLen: 11.00, rtjRing: 'R62' },
    '16':    { od: 27.75, thickness: 3.50, boltCircle: 24.25, boltCount: 20, boltDia: 1.625, studLen: 11.00, wrenchSize: '2-9/16',  rtjStudLen: 11.50, rtjRing: 'R66' },
    '18':    { od: 31.00, thickness: 4.00, boltCircle: 27.00, boltCount: 20, boltDia: 1.875, studLen: 12.75, wrenchSize: '2-15/16', rtjStudLen: 13.25, rtjRing: 'R70' },
    '20':    { od: 33.75, thickness: 4.25, boltCircle: 29.50, boltCount: 20, boltDia: 2.000, studLen: 13.50, wrenchSize: '3-1/8',   rtjStudLen: 14.25, rtjRing: 'R74' },
    '24':    { od: 41.00, thickness: 5.50, boltCircle: 35.50, boltCount: 20, boltDia: 2.500, studLen: 17.00, wrenchSize: '3-7/8',   rtjStudLen: 18.00, rtjRing: 'R78' },
  },
  1500: {
    '1/2':   { od: 4.75,  thickness: 0.88, boltCircle: 3.25,  boltCount: 4,  boltDia: 0.750, studLen: 4.00,  wrenchSize: '1-1/4',   rtjStudLen: 4.25,  rtjRing: 'R12' },
    '3/4':   { od: 5.12,  thickness: 1.00, boltCircle: 3.50,  boltCount: 4,  boltDia: 0.750, studLen: 4.25,  wrenchSize: '1-1/4',   rtjStudLen: 4.50,  rtjRing: 'R14' },
    '1':     { od: 5.88,  thickness: 1.12, boltCircle: 4.00,  boltCount: 4,  boltDia: 0.875, studLen: 4.75,  wrenchSize: '1-7/16',  rtjStudLen: 5.00,  rtjRing: 'R16' },
    '1-1/2': { od: 7.00,  thickness: 1.25, boltCircle: 4.88,  boltCount: 4,  boltDia: 1.000, studLen: 5.25,  wrenchSize: '1-5/8',   rtjStudLen: 5.50,  rtjRing: 'R20' },
    '2':     { od: 8.50,  thickness: 1.50, boltCircle: 6.50,  boltCount: 8,  boltDia: 0.875, studLen: 5.50,  wrenchSize: '1-7/16',  rtjStudLen: 5.75,  rtjRing: 'R24' },
    '3':     { od: 10.50, thickness: 1.88, boltCircle: 8.00,  boltCount: 8,  boltDia: 1.125, studLen: 6.75,  wrenchSize: '1-13/16', rtjStudLen: 7.00,  rtjRing: 'R35' },
    '4':     { od: 12.25, thickness: 2.12, boltCircle: 9.50,  boltCount: 8,  boltDia: 1.250, studLen: 7.50,  wrenchSize: '2',       rtjStudLen: 7.75,  rtjRing: 'R39' },
    '6':     { od: 15.50, thickness: 3.25, boltCircle: 12.50, boltCount: 12, boltDia: 1.375, studLen: 10.00, wrenchSize: '2-3/16',  rtjStudLen: 10.25, rtjRing: 'R46' },
    '8':     { od: 19.00, thickness: 3.62, boltCircle: 15.50, boltCount: 12, boltDia: 1.625, studLen: 11.25, wrenchSize: '2-9/16',  rtjStudLen: 11.75, rtjRing: 'R50' },
    '10':    { od: 23.00, thickness: 4.25, boltCircle: 19.00, boltCount: 12, boltDia: 1.875, studLen: 13.25, wrenchSize: '2-15/16', rtjStudLen: 13.50, rtjRing: 'R54' },
    '12':    { od: 26.50, thickness: 4.88, boltCircle: 22.50, boltCount: 16, boltDia: 2.000, studLen: 14.75, wrenchSize: '3-1/8',   rtjStudLen: 15.25, rtjRing: 'R58' },
    '14':    { od: 29.50, thickness: 5.25, boltCircle: 25.00, boltCount: 16, boltDia: 2.250, studLen: 16.00, wrenchSize: '3-1/2',   rtjStudLen: 16.75, rtjRing: 'R63' },
    '16':    { od: 32.50, thickness: 5.75, boltCircle: 27.75, boltCount: 16, boltDia: 2.500, studLen: 17.50, wrenchSize: '3-7/8',   rtjStudLen: 18.50, rtjRing: 'R67' },
    '18':    { od: 36.00, thickness: 6.38, boltCircle: 30.50, boltCount: 16, boltDia: 2.750, studLen: 19.25, wrenchSize: '4-1/4',   rtjStudLen: 20.25, rtjRing: 'R71' },
    '20':    { od: 38.75, thickness: 7.00, boltCircle: 32.75, boltCount: 16, boltDia: 3.000, studLen: 21.00, wrenchSize: '4-5/8',   rtjStudLen: 22.25, rtjRing: 'R75' },
    '24':    { od: 46.00, thickness: 8.00, boltCircle: 39.00, boltCount: 16, boltDia: 3.500, studLen: 24.00, wrenchSize: '5-3/8',   rtjStudLen: 25.50, rtjRing: 'R79' },
  },
};

// ASME B16.10 Raised-Face Flanged Valve Face-to-Face Dimensions (inches)
export const ASME_B16_10_VALVES: Record<PressureClass, Record<string, ValveFaceToFace>> = {
  150: {
    '1/2':   { gate: 4.25,  globe: 4.25,  ball: 4.25,  check: 4.25,  butterfly: 1.31 },
    '3/4':   { gate: 4.62,  globe: 4.62,  ball: 4.62,  check: 4.62,  butterfly: 1.31 },
    '1':     { gate: 5.00,  globe: 5.00,  ball: 5.00,  check: 5.00,  butterfly: 1.31 },
    '1-1/4': { gate: 5.50,  globe: 5.50,  ball: 5.50,  check: 5.50,  butterfly: 1.31 },
    '1-1/2': { gate: 6.50,  globe: 6.50,  ball: 6.50,  check: 6.50,  butterfly: 1.31 },
    '2':     { gate: 7.00,  globe: 8.00,  ball: 7.00,  check: 8.00,  butterfly: 1.69 },
    '2-1/2': { gate: 7.50,  globe: 8.50,  ball: 7.50,  check: 8.50,  butterfly: 1.81 },
    '3':     { gate: 8.00,  globe: 9.50,  ball: 8.00,  check: 9.50,  butterfly: 1.81 },
    '4':     { gate: 9.00,  globe: 11.50, ball: 9.00,  check: 11.50, butterfly: 2.06 },
    '5':     { gate: 10.00, globe: 14.00, ball: 10.00, check: 13.00, butterfly: 2.19 },
    '6':     { gate: 10.50, globe: 16.00, ball: 15.50, check: 14.00, butterfly: 2.19 },
    '8':     { gate: 11.50, globe: 19.50, ball: 18.00, check: 19.50, butterfly: 2.38 },
    '10':    { gate: 13.00, globe: 24.50, ball: 21.00, check: 24.50, butterfly: 2.69 },
    '12':    { gate: 14.00, globe: 27.50, ball: 24.00, check: 27.50, butterfly: 3.06 },
    '14':    { gate: 15.00, globe: 31.00, ball: 27.00, check: 31.00, butterfly: 3.06 },
    '16':    { gate: 16.00, globe: 36.00, ball: 30.00, check: 34.00, butterfly: 3.38 },
    '18':    { gate: 17.00, globe: 38.50, ball: 34.00, check: 38.50, butterfly: 4.12 },
    '20':    { gate: 18.00, globe: 38.50, ball: 36.00, check: 38.50, butterfly: 5.00 },
    '24':    { gate: 20.00, globe: 51.00, ball: 42.00, check: 51.00, butterfly: 6.06 },
  },
  300: {
    '1/2':   { gate: 5.50,  globe: 6.00,  ball: 5.50,  check: 6.00,  butterfly: 1.69 },
    '3/4':   { gate: 6.00,  globe: 7.00,  ball: 6.00,  check: 7.00,  butterfly: 1.69 },
    '1':     { gate: 6.50,  globe: 8.00,  ball: 6.50,  check: 8.00,  butterfly: 1.69 },
    '1-1/4': { gate: 7.00,  globe: 8.50,  ball: 7.00,  check: 8.50,  butterfly: 1.69 },
    '1-1/2': { gate: 7.50,  globe: 9.00,  ball: 7.50,  check: 9.00,  butterfly: 1.69 },
    '2':     { gate: 8.50,  globe: 10.50, ball: 8.50,  check: 10.50, butterfly: 1.69 },
    '2-1/2': { gate: 9.50,  globe: 11.50, ball: 9.50,  check: 11.50, butterfly: 1.81 },
    '3':     { gate: 11.12, globe: 12.50, ball: 11.12, check: 12.50, butterfly: 1.88 },
    '4':     { gate: 12.00, globe: 14.00, ball: 12.00, check: 14.00, butterfly: 2.12 },
    '5':     { gate: 15.00, globe: 15.75, ball: 15.00, check: 15.75, butterfly: 2.25 },
    '6':     { gate: 15.88, globe: 17.50, ball: 15.88, check: 17.50, butterfly: 2.31 },
    '8':     { gate: 16.50, globe: 22.00, ball: 19.75, check: 21.00, butterfly: 2.88 },
    '10':    { gate: 18.00, globe: 24.50, ball: 22.38, check: 24.50, butterfly: 3.25 },
    '12':    { gate: 19.75, globe: 28.00, ball: 25.50, check: 28.00, butterfly: 3.62 },
    '14':    { gate: 30.00, globe: 33.00, ball: 30.00, check: 33.00, butterfly: 4.62 },
    '16':    { gate: 33.00, globe: 34.00, ball: 33.00, check: 34.00, butterfly: 5.25 },
    '18':    { gate: 36.00, globe: 38.50, ball: 36.00, check: 38.50, butterfly: 5.88 },
    '20':    { gate: 39.00, globe: 40.00, ball: 39.00, check: 40.00, butterfly: 6.25 },
    '24':    { gate: 45.00, globe: 53.00, ball: 45.00, check: 53.00, butterfly: 7.12 },
  },
  600: {
    '1/2':   { gate: 6.50,  globe: 6.50,  ball: 6.50,  check: 6.50,  butterfly: 2.12 },
    '3/4':   { gate: 7.50,  globe: 7.50,  ball: 7.50,  check: 7.50,  butterfly: 2.12 },
    '1':     { gate: 8.50,  globe: 8.50,  ball: 8.50,  check: 8.50,  butterfly: 2.12 },
    '1-1/4': { gate: 9.00,  globe: 9.00,  ball: 9.00,  check: 9.00,  butterfly: 2.12 },
    '1-1/2': { gate: 9.50,  globe: 9.50,  ball: 9.50,  check: 9.50,  butterfly: 2.12 },
    '2':     { gate: 11.50, globe: 11.50, ball: 11.50, check: 11.50, butterfly: 2.12 },
    '2-1/2': { gate: 13.00, globe: 13.00, ball: 13.00, check: 13.00, butterfly: 2.12 },
    '3':     { gate: 14.00, globe: 14.00, ball: 14.00, check: 14.00, butterfly: 2.12 },
    '4':     { gate: 17.00, globe: 17.00, ball: 17.00, check: 17.00, butterfly: 2.50 },
    '5':     { gate: 20.00, globe: 20.00, ball: 20.00, check: 20.00, butterfly: 2.75 },
    '6':     { gate: 22.00, globe: 22.00, ball: 22.00, check: 22.00, butterfly: 3.06 },
    '8':     { gate: 26.00, globe: 26.00, ball: 26.00, check: 26.00, butterfly: 4.00 },
    '10':    { gate: 31.00, globe: 31.00, ball: 31.00, check: 31.00, butterfly: 4.62 },
    '12':    { gate: 33.00, globe: 33.00, ball: 33.00, check: 33.00, butterfly: 5.50 },
    '14':    { gate: 35.00, globe: 35.00, ball: 35.00, check: 35.00, butterfly: 6.12 },
    '16':    { gate: 39.00, globe: 39.00, ball: 39.00, check: 39.00, butterfly: 7.00 },
    '18':    { gate: 43.00, globe: 43.00, ball: 43.00, check: 43.00, butterfly: 7.88 },
    '20':    { gate: 47.00, globe: 47.00, ball: 47.00, check: 47.00, butterfly: 8.50 },
    '24':    { gate: 55.00, globe: 55.00, ball: 55.00, check: 55.00, butterfly: 9.12 },
  },
  900: {
    '1/2':   { gate: 8.50,  globe: 8.50,  ball: 8.50,  check: 8.50 },
    '3/4':   { gate: 9.00,  globe: 9.00,  ball: 9.00,  check: 9.00 },
    '1':     { gate: 10.00, globe: 10.00, ball: 10.00, check: 10.00 },
    '1-1/2': { gate: 12.00, globe: 12.00, ball: 12.00, check: 12.00 },
    '2':     { gate: 14.50, globe: 14.50, ball: 14.50, check: 14.50 },
    '3':     { gate: 15.00, globe: 15.00, ball: 15.00, check: 15.00 },
    '4':     { gate: 18.00, globe: 18.00, ball: 18.00, check: 18.00 },
    '6':     { gate: 24.00, globe: 24.00, ball: 24.00, check: 24.00 },
    '8':     { gate: 29.00, globe: 29.00, ball: 29.00, check: 29.00 },
    '10':    { gate: 33.00, globe: 33.00, ball: 33.00, check: 33.00 },
    '12':    { gate: 38.00, globe: 38.00, ball: 38.00, check: 38.00 },
    '14':    { gate: 40.50, globe: 40.50, ball: 40.50, check: 40.50 },
    '16':    { gate: 44.50, globe: 44.50, ball: 44.50, check: 44.50 },
    '18':    { gate: 48.00, globe: 48.00, ball: 48.00, check: 48.00 },
    '20':    { gate: 52.00, globe: 52.00, ball: 52.00, check: 52.00 },
    '24':    { gate: 61.00, globe: 61.00, ball: 61.00, check: 61.00 },
  },
  1500: {
    '1/2':   { gate: 8.50,  globe: 8.50,  ball: 8.50,  check: 8.50 },
    '3/4':   { gate: 9.00,  globe: 9.00,  ball: 9.00,  check: 9.00 },
    '1':     { gate: 10.00, globe: 10.00, ball: 10.00, check: 10.00 },
    '1-1/2': { gate: 12.00, globe: 12.00, ball: 12.00, check: 12.00 },
    '2':     { gate: 14.50, globe: 14.50, ball: 14.50, check: 14.50 },
    '3':     { gate: 18.50, globe: 18.50, ball: 18.50, check: 18.50 },
    '4':     { gate: 21.50, globe: 21.50, ball: 21.50, check: 21.50 },
    '6':     { gate: 27.75, globe: 27.75, ball: 27.75, check: 27.75 },
    '8':     { gate: 32.75, globe: 32.75, ball: 32.75, check: 32.75 },
    '10':    { gate: 39.00, globe: 39.00, ball: 39.00, check: 39.00 },
    '12':    { gate: 44.50, globe: 44.50, ball: 44.50, check: 44.50 },
    '14':    { gate: 49.50, globe: 49.50, ball: 49.50, check: 49.50 },
    '16':    { gate: 54.50, globe: 54.50, ball: 54.50, check: 54.50 },
    '18':    { gate: 60.50, globe: 60.50, ball: 60.50, check: 60.50 },
    '20':    { gate: 65.50, globe: 65.50, ball: 65.50, check: 65.50 },
    '24':    { gate: 76.50, globe: 76.50, ball: 76.50, check: 76.50 },
  },
};

// Victaulic Style 07 / 77 / 107 Grooved Coupling Typical Envelope (inches)
export const VICTAULIC_COUPLINGS: Record<string, GroovedSpec> = {
  '1':     { od: 2.63, width: 1.88 },
  '1-1/4': { od: 3.00, width: 1.88 },
  '1-1/2': { od: 3.25, width: 1.88 },
  '2':     { od: 3.75, width: 1.88 },
  '2-1/2': { od: 4.38, width: 1.88 },
  '3':     { od: 5.00, width: 1.88 },
  '4':     { od: 6.25, width: 2.06 },
  '5':     { od: 7.63, width: 2.06 },
  '6':     { od: 8.63, width: 2.06 },
  '8':     { od: 10.88, width: 2.44 },
  '10':    { od: 13.13, width: 2.56 },
  '12':    { od: 15.25, width: 2.56 },
};

// ASTM C585 Table 3 Actual Stepped Outer Diameters for Rigid Pipe Insulation (in)
// Columns: 1.0", 1.5", 2.0", 2.5", 3.0", 3.5", 4.0"
const ASTM_C585_STEPPED_OD: Record<string, Record<number, number>> = {
  '1/2':   { 1: 2.88, 1.5: 4.00, 2: 5.00, 2.5: 6.62, 3: 7.62, 3.5: 8.62, 4: 9.62 },
  '3/4':   { 1: 2.88, 1.5: 4.00, 2: 5.00, 2.5: 6.62, 3: 7.62, 3.5: 8.62, 4: 9.62 },
  '1':     { 1: 3.50, 1.5: 4.50, 2: 5.56, 2.5: 6.62, 3: 7.62, 3.5: 8.62, 4: 9.62 },
  '1-1/4': { 1: 3.50, 1.5: 5.00, 2: 5.56, 2.5: 6.62, 3: 7.62, 3.5: 8.62, 4: 9.62 },
  '1-1/2': { 1: 4.00, 1.5: 5.00, 2: 6.62, 2.5: 7.62, 3: 8.62, 3.5: 9.62, 4: 10.75 },
  '2':     { 1: 4.50, 1.5: 5.56, 2: 6.62, 2.5: 7.62, 3: 8.62, 3.5: 9.62, 4: 10.75 },
  '2-1/2': { 1: 5.00, 1.5: 6.62, 2: 7.62, 2.5: 8.62, 3: 9.62, 3.5: 10.75, 4: 11.75 },
  '3':     { 1: 5.56, 1.5: 6.62, 2: 7.62, 2.5: 8.62, 3: 9.62, 3.5: 10.75, 4: 11.75 },
  '3-1/2': { 1: 6.62, 1.5: 7.62, 2: 8.62, 2.5: 9.62, 3: 10.75, 3.5: 11.75, 4: 12.75 },
  '4':     { 1: 6.62, 1.5: 7.62, 2: 8.62, 2.5: 9.62, 3: 10.75, 3.5: 11.75, 4: 12.75 },
  '5':     { 1: 7.62, 1.5: 8.62, 2: 9.62, 2.5: 10.75, 3: 11.75, 3.5: 12.75, 4: 14.00 },
  '6':     { 1: 8.62, 1.5: 9.62, 2: 10.75, 2.5: 11.75, 3: 12.75, 3.5: 14.00, 4: 15.00 },
  '8':     { 1: 10.75, 1.5: 11.75, 2: 12.75, 2.5: 14.00, 3: 15.00, 3.5: 16.00, 4: 17.00 },
  '10':    { 1: 12.75, 1.5: 14.00, 2: 15.00, 2.5: 16.00, 3: 17.00, 3.5: 18.00, 4: 19.00 },
  '12':    { 1: 15.00, 1.5: 16.00, 2: 17.00, 2.5: 18.00, 3: 19.00, 3.5: 20.00, 4: 21.00 },
  '14':    { 1: 16.00, 1.5: 17.00, 2: 18.00, 2.5: 19.00, 3: 20.00, 3.5: 21.00, 4: 22.00 },
  '16':    { 1: 18.00, 1.5: 19.00, 2: 20.00, 2.5: 21.00, 3: 22.00, 3.5: 23.00, 4: 24.00 },
  '18':    { 1: 20.00, 1.5: 21.00, 2: 22.00, 2.5: 23.00, 3: 24.00, 3.5: 25.00, 4: 26.00 },
  '20':    { 1: 22.00, 1.5: 23.00, 2: 24.00, 2.5: 25.00, 3: 26.00, 3.5: 27.00, 4: 28.00 },
  '24':    { 1: 26.00, 1.5: 27.00, 2: 28.00, 2.5: 29.00, 3: 30.00, 3.5: 31.00, 4: 32.00 },
};

export function isRigidInsulation(insulationType: string): boolean {
  return /calcium|silicate|cellular|glass|foamglas|perlite|polyiso/i.test(insulationType);
}

/**
 * Computes true outer jacket OD using ASTM C585 Table 3 stepped/nested ODs for rigid
 * insulation, or nominal pipeOD + 2 * thickness * layers for flexible fibrous insulation.
 */
export function resolveInsulationOuterOD(
  nominal: string,
  pipeOD: number,
  thickness: number,
  layerCount: number,
  insulationType: string,
  useAstmStepped = true
): { outerOD: number; isAstmStepped: boolean; note: string } {
  const nominalOD = pipeOD + thickness * 2 * layerCount;
  if (!useAstmStepped || !isRigidInsulation(insulationType)) {
    return { outerOD: nominalOD, isAstmStepped: false, note: 'Nominal Pipe OD + 2×Thk' };
  }

  const totalThk = thickness * layerCount;
  const row = ASTM_C585_STEPPED_OD[nominal];
  if (row && row[totalThk]) {
    return {
      outerOD: row[totalThk],
      isAstmStepped: true,
      note: `ASTM C585 Stepped OD (${totalThk}" rigid)`,
    };
  }

  // Fallback for double-layer or non-table thickness: step up to next 0.5" nesting diameter
  if (row && row[thickness] && layerCount === 2) {
    const innerOD = row[thickness];
    return {
      outerOD: innerOD + thickness * 2,
      isAstmStepped: true,
      note: `ASTM C585 Nested 2L (Inner ${innerOD.toFixed(2)}")`,
    };
  }

  return { outerOD: nominalOD, isAstmStepped: false, note: 'Nominal Pipe OD + 2×Thk' };
}

// MICA / NIA Equivalent Linear Feet of Pipe per Fitting
export const FITTING_EQUIV_FT: Record<string, number> = {
  '90lr': 2.0,
  '90sr': 1.5,
  '45elbow': 1.5,
  'tee': 2.5,
  'valve': 5.0,
  'flange': 2.5,
  'bevel': 0.5,
  'endcap': 0.5,
  'endcap2pc': 0.75,
};

export interface HardwareTally {
  bandCount: number;
  bandLinearFt: number;
  wingSeals: number;
  screwsCount: number;
  bandSpacingIn: number;
}

export function computeHardwareTally(
  effectivePipeFt: number,
  jacketOD: number,
  sheetsCount: number,
  bandSpacingIn = 12
): HardwareTally {
  const bandsOnPipe = effectivePipeFt > 0 ? Math.ceil((effectivePipeFt * 12) / bandSpacingIn) + 1 : 0;
  // Each band = circumference + 3" tension/seal tail
  const bandLenIn = Math.PI * jacketOD + 3;
  const bandLinearFt = (bandsOnPipe * bandLenIn) / 12;
  // MICA standard: ~6 screws per 3-ft sheet longitudinal lap (every 6")
  const screwsCount = Math.round(sheetsCount * 6);
  return {
    bandCount: bandsOnPipe,
    bandLinearFt,
    wingSeals: bandsOnPipe,
    screwsCount,
    bandSpacingIn,
  };
}


const MANUFACTURER_BONNET_MULTIPLIER: Record<string, { factor: number; label: string }> = {
  velan: { factor: 1.04, label: 'Velan API 600/623 Cast Steel' },
  crane: { factor: 1.00, label: 'Crane API 600/623 Standard' },
  kitz: { factor: 0.97, label: 'KITZ API 600 Compact' },
  powell: { factor: 1.02, label: 'Powell API 600 Bolted Bonnet' },
  vogt: { factor: 0.96, label: 'Vogt API 602/600 Forged/Cast' },
  cameron: { factor: 1.00, label: 'Cameron API 608 / 6D' },
  jamesbury: { factor: 0.95, label: 'Jamesbury Ball / Butterfly' },
  nibco: { factor: 0.94, label: 'NIBCO Commercial / Industrial' },
  fisher: { factor: 1.15, label: 'Fisher ISA-75.08 Control Valve' },
  masoneilan: { factor: 1.14, label: 'Masoneilan Control Valve Yoke' },
  spirax: { factor: 0.98, label: 'Spirax Sarco Steam Trap / Strainer' },
  armstrong: { factor: 0.98, label: 'Armstrong Inverted Bucket Trap' },
  mueller: { factor: 1.02, label: 'Mueller Steam Specialty Strainer' },
  keckley: { factor: 1.00, label: 'Keckley Flanged Y/Basket Strainer' },
  yarway: { factor: 1.00, label: 'Yarway Steam Specialty' },
};

export function getValveBonnetProfile(
  nominal: string,
  pressureClass: PressureClass,
  componentType: CatalogComponentType,
  manufacturer?: string
): BonnetProfile {
  if (componentType === 'flange-pair' || componentType === 'grooved-coupling' || componentType === 'expansion-joint' || componentType === 'y-strainer') {
    return {
      hasBonnet: false,
      bonnetHeight: 0,
      bonnetNeckOD: 0,
      stemCutoutDiameter: 0,
      note: 'No bonnet/stem cutout required',
    };
  }

  const pipeEntry = PIPE_SIZES.find(s => s.nominal === nominal) || PIPE_SIZES.find(s => s.nominal === '6')!;
  const pipeOD = pipeEntry.ips || 6.625;
  const flange = ASME_B16_5_FLANGES[pressureClass]?.[nominal] || ASME_B16_5_FLANGES[150]['6'];
  const classFactor = pressureClass === 600 ? 1.18 : pressureClass === 300 ? 1.08 : 1.0;

  let mfgFactor = 1.0;
  let mfgNote = 'API 600 / 623 / 608 Baseline';
  if (manufacturer) {
    const lower = manufacturer.toLowerCase();
    for (const key of Object.keys(MANUFACTURER_BONNET_MULTIPLIER)) {
      if (lower.includes(key)) {
        mfgFactor = MANUFACTURER_BONNET_MULTIPLIER[key].factor;
        mfgNote = MANUFACTURER_BONNET_MULTIPLIER[key].label;
        break;
      }
    }
  }

  let baseHeight = 0;
  let neckRatio = 0.52;
  let stemRatio = 0.24;

  switch (componentType) {
    case 'gate':
      baseHeight = flange.od * 0.62 + pipeOD * 0.55 + 2.5;
      neckRatio = 0.56;
      stemRatio = 0.28;
      break;
    case 'globe':
      baseHeight = flange.od * 0.68 + pipeOD * 0.50 + 2.8;
      neckRatio = 0.58;
      stemRatio = 0.28;
      break;
    case 'ball':
      baseHeight = flange.od * 0.52 + 1.8;
      neckRatio = 0.42;
      stemRatio = 0.22;
      break;
    case 'check':
      baseHeight = flange.od * 0.54 + 1.5;
      neckRatio = 0.60;
      stemRatio = 0;
      break;
    case 'butterfly':
      baseHeight = flange.od * 0.56 + 2.0;
      neckRatio = 0.36;
      stemRatio = 0.20;
      break;
    case 'control-valve':
      baseHeight = flange.od * 0.78 + pipeOD * 0.55 + 3.5;
      neckRatio = 0.62;
      stemRatio = 0.34;
      break;
    case 'basket-strainer':
      baseHeight = flange.od * 0.65 + 2.5;
      neckRatio = 0.78;
      stemRatio = 0;
      break;
    case 'steam-trap':
      baseHeight = flange.od * 0.52 + 1.5;
      neckRatio = 0.65;
      stemRatio = 0;
      break;
  }

  const bonnetHeight = Math.round(baseHeight * classFactor * mfgFactor * 4) / 4;
  const bonnetNeckOD = Math.round(Math.max(2.5, Math.min(flange.od * 0.72, pipeOD * neckRatio + 1.5)) * 4) / 4;
  const stemCutoutDiameter =
    stemRatio > 0 ? Math.round(Math.max(1.5, Math.min(bonnetNeckOD * 0.7, pipeOD * stemRatio + 1.0)) * 4) / 4 : 0;

  return {
    hasBonnet: true,
    bonnetHeight,
    bonnetNeckOD,
    stemCutoutDiameter,
    note: mfgNote,
  };
}

export function resolveBodyMaterialRating(
  bodyMaterial: string | undefined,
  pressureClass: PressureClass = 150
): BodyMaterialRating {
  const raw = (bodyMaterial || '').trim().toUpperCase();

  if (/(WC6|WC9|F11|F22|C5|C12|F5|CR-MO|ALLOY)/.test(raw)) {
    const isWC9 = /WC9|F22/.test(raw);
    const code = raw || (isWC9 ? 'WC9' : 'WC6');
    return {
      code,
      gradeLabel: isWC9 ? 'ASTM A217 WC9 / F22 (2¼Cr-1Mo)' : 'ASTM A217 WC6 / F11 (1¼Cr-½Mo)',
      maxTempF: 1000,
      minTempF: -20,
      suggestedServiceTempF: pressureClass === 600 ? 850 : pressureClass === 300 ? 750 : 650,
      recommendedInsulation: 'Calcium Silicate',
      highTempFlag: true,
      coldServiceFlag: false,
      serviceNote: 'High-temp alloy steel (flanged B16.34 limit 1000°F). Use Mineral Wool or Calcium Silicate; verify 140°F burn protection.',
    };
  }

  if (/(LCB|LCC|LF2|LOW\s*TEMP)/.test(raw)) {
    return {
      code: raw || 'LCB',
      gradeLabel: 'ASTM A352 LCB / A350 LF2 (Low-Temp CS)',
      maxTempF: 650,
      minTempF: -50,
      suggestedServiceTempF: 35,
      recommendedInsulation: 'Cellular Glass',
      highTempFlag: false,
      coldServiceFlag: true,
      serviceNote: 'Low-temp carbon steel rated to -50°F. Vapor-tight Cellular Glass or Elastomeric Foam recommended for dew-point control.',
    };
  }

  if (/(CF8M|CF3M|CF8|316|304|F316|F304|SS|STAINLESS)/.test(raw)) {
    const is316 = /M|316/.test(raw);
    return {
      code: raw || (is316 ? 'CF8M' : 'CF8'),
      gradeLabel: is316 ? 'ASTM A351 CF8M / 316 SS' : 'ASTM A351 CF8 / 304 SS',
      maxTempF: 1000,
      minTempF: -325,
      suggestedServiceTempF: pressureClass === 600 ? 600 : pressureClass === 300 ? 450 : 300,
      recommendedInsulation: 'Mineral Wool',
      highTempFlag: pressureClass >= 300,
      coldServiceFlag: false,
      serviceNote: 'Austenitic stainless (chloride-free ASTM C795 insulation required to prevent stress-corrosion cracking).',
    };
  }

  if (/(BRONZE|B62|B61|BRASS|C83600|C84400)/.test(raw)) {
    return {
      code: raw || 'B62',
      gradeLabel: 'ASTM B62 Cast Bronze',
      maxTempF: 550,
      minTempF: -20,
      suggestedServiceTempF: 220,
      recommendedInsulation: 'Fiberglass',
      highTempFlag: false,
      coldServiceFlag: false,
      serviceNote: 'Bronze body (max 550°F per ASME B16.24). Standard Fiberglass or Elastomeric for hydronic/low-pressure steam.',
    };
  }

  if (/(A126|A395|CAST IRON|DUCTILE|DI|CI)/.test(raw)) {
    return {
      code: raw || 'A395',
      gradeLabel: 'ASTM A395 Ductile / A126 Cast Iron',
      maxTempF: 450,
      minTempF: -20,
      suggestedServiceTempF: 180,
      recommendedInsulation: 'Fiberglass',
      highTempFlag: false,
      coldServiceFlag: false,
      serviceNote: 'Iron body (max 450°F). Typical for HVAC, chilled/hot water, and low-pressure utility lines.',
    };
  }

  const suggested = pressureClass === 600 ? 650 : pressureClass === 300 ? 500 : 350;
  return {
    code: raw || 'WCB',
    gradeLabel: 'ASTM A216 WCB / A105 Carbon Steel',
    maxTempF: 800,
    minTempF: -20,
    suggestedServiceTempF: suggested,
    recommendedInsulation: pressureClass >= 300 ? 'Mineral Wool' : 'Fiberglass',
    highTempFlag: true,
    coldServiceFlag: false,
    serviceNote: 'ASME B16.34 Carbon Steel (max 800°F continuous). Check 140°F personnel protection on Class 150#–600# steam/process.',
  };
}

export function calculateValveBoxSpec(params: {
  nominal: string;
  pressureClass: PressureClass;
  componentType: CatalogComponentType;
  insulationThickness: number;
  boltPullClearance?: number;
  lap?: number;
  flangeSkirt?: number;
  manufacturer?: string;
  bonnetHeightOverride?: number;
}): ValveBoxDimensions {
  const pipeEntry = PIPE_SIZES.find(s => s.nominal === params.nominal) || PIPE_SIZES.find(s => s.nominal === '6')!;
  const pipeOD = pipeEntry.ips || 6.625;
  const insul = Math.max(0, params.insulationThickness ?? 1.5);
  const lap = Math.max(0, params.lap ?? 1.5);
  const skirt = Math.max(0.5, params.flangeSkirt ?? 0.75);

  const flange = ASME_B16_5_FLANGES[params.pressureClass]?.[params.nominal]
    || ASME_B16_5_FLANGES[150]['6'];
  const valveFF = ASME_B16_10_VALVES[params.pressureClass]?.[params.nominal]
    || ASME_B16_10_VALVES[150]['6'];
  const grooved = VICTAULIC_COUPLINGS[params.nominal] || { od: pipeOD + 1.75, width: 2.06 };

  let baseOD = flange.od;
  let faceToFace = 0;
  let boltPull = params.boltPullClearance ?? 2.5;
  let standardRef = `ASME B16.5 / B16.10 Class ${params.pressureClass}#`;

  if (params.componentType === 'grooved-coupling') {
    baseOD = grooved.od;
    faceToFace = grooved.width;
    boltPull = params.boltPullClearance ?? 1.5;
    standardRef = 'Victaulic Style 07 / 77 / 107';
  } else if (params.componentType === 'flange-pair') {
    baseOD = flange.od;
    faceToFace = flange.thickness * 2 + 0.125; // 2 flanges + 1/8" gasket
    boltPull = params.boltPullClearance ?? Math.max(2.0, flange.studLen * 0.6);
    standardRef = `ASME B16.5 Class ${params.pressureClass}# Flange Pair`;
  } else if (params.componentType === 'y-strainer') {
    baseOD = flange.od;
    faceToFace = Math.round((valveFF.globe * 1.05 + flange.thickness * 2) * 4) / 4;
    boltPull = params.boltPullClearance ?? Math.max(2.0, flange.studLen * 0.5);
    standardRef = `ASME B16.5 Class ${params.pressureClass}# Flanged Y-Strainer`;
  } else if (params.componentType === 'basket-strainer') {
    baseOD = Math.round((flange.od * 1.18) * 4) / 4;
    faceToFace = Math.round((valveFF.globe * 1.15 + flange.thickness * 2) * 4) / 4;
    boltPull = params.boltPullClearance ?? Math.max(2.0, flange.studLen * 0.5);
    standardRef = `Simplex Basket Strainer Class ${params.pressureClass}#`;
  } else if (params.componentType === 'steam-trap') {
    baseOD = Math.round(Math.max(flange.od, pipeOD + 4.5) * 4) / 4;
    faceToFace = Math.round((Math.max(7.5, valveFF.gate * 0.95) + flange.thickness * 2) * 4) / 4;
    boltPull = params.boltPullClearance ?? 2.0;
    standardRef = `Flanged Steam Trap Class ${params.pressureClass}#`;
  } else if (params.componentType === 'expansion-joint') {
    baseOD = Math.round((flange.od + 1.5) * 4) / 4;
    faceToFace = Math.round((Math.max(8.0, pipeOD * 1.2 + 4.0) + flange.thickness * 2) * 4) / 4;
    boltPull = params.boltPullClearance ?? Math.max(2.5, flange.studLen * 0.6);
    standardRef = `EJMA Bellows Expansion Joint Class ${params.pressureClass}#`;
  } else if (params.componentType === 'control-valve') {
    baseOD = flange.od;
    faceToFace = Math.round((valveFF.globe * 1.02 + flange.thickness * 2) * 4) / 4;
    boltPull = params.boltPullClearance ?? Math.max(2.5, flange.studLen * 0.55);
    standardRef = `ISA-75.08.01 Class ${params.pressureClass}# Control Valve`;
  } else {
    baseOD = flange.od;
    faceToFace = (valveFF as any)[params.componentType] ?? valveFF.gate ?? 10.5;
    faceToFace += flange.thickness * 2;
    boltPull = params.boltPullClearance ?? Math.max(2.0, flange.studLen * 0.5);
  }

  const boxOD = baseOD + 2 * insul;
  const boxLength = faceToFace + 2 * boltPull;
  const wrapperStretchout = Math.PI * boxOD + lap;
  const pipeJacketOD = pipeOD + 2 * insul;
  const endDiscCutOD = boxOD + 2 * skirt;

  const bonnetProfile = getValveBonnetProfile(
    params.nominal,
    params.pressureClass,
    params.componentType,
    params.manufacturer
  );
  const bonnetHeight =
    bonnetProfile.hasBonnet && params.bonnetHeightOverride && params.bonnetHeightOverride > 0
      ? params.bonnetHeightOverride
      : bonnetProfile.bonnetHeight;
  const bonnetDiameter = bonnetProfile.hasBonnet ? bonnetProfile.bonnetNeckOD + 2 * insul : 0;
  const stemCutoutDiameter = bonnetProfile.stemCutoutDiameter;

  // Removable blanket area: cylindrical wrapper + 2 annular end discs + bonnet hood
  const wrapperSqFt = (Math.PI * boxOD * boxLength) / 144;
  const endDiscsSqFt = (2 * Math.PI * ((boxOD / 2) ** 2 - (pipeJacketOD / 2) ** 2)) / 144;
  const blanketAreaSqFt = Math.max(0.5, wrapperSqFt + endDiscsSqFt);

  let bonnetAreaSqFt = 0;
  if (bonnetProfile.hasBonnet && bonnetHeight > boxOD / 2) {
    const exposedBonnetH = Math.max(1.5, bonnetHeight - boxOD / 2);
    const bonnetCylSqFt = (Math.PI * bonnetDiameter * exposedBonnetH) / 144;
    const bonnetTopSqFt =
      (Math.PI * Math.max(0, (bonnetDiameter / 2) ** 2 - (stemCutoutDiameter / 2) ** 2)) / 144;
    bonnetAreaSqFt = bonnetCylSqFt + bonnetTopSqFt;
  }
  let sideLegLength = 0;
  let sideLegOD = 0;
  let sideLegAreaSqFt = 0;
  if (params.componentType === 'y-strainer') {
    sideLegLength = Math.round((pipeOD * 1.35 + 4.0) * 4) / 4;
    sideLegOD = Math.round((pipeOD * 0.92 + 2 * insul + 1.0) * 4) / 4;
    sideLegAreaSqFt = (Math.PI * sideLegOD * sideLegLength + Math.PI * (sideLegOD / 2) ** 2) / 144;
  }

  const totalBlanketAreaSqFt = blanketAreaSqFt + bonnetAreaSqFt + sideLegAreaSqFt;
  const dRingStraps =
    Math.max(2, Math.ceil(boxLength / 8) + 1) +
    (bonnetProfile.hasBonnet ? 1 : 0) +
    (sideLegLength > 0 ? 1 : 0);

  return {
    nominal: params.nominal,
    pipeOD,
    pressureClass: params.pressureClass,
    componentType: params.componentType,
    componentLabel: COMPONENT_LABELS[params.componentType],
    standardRef,
    flangeOD: baseOD,
    faceToFace,
    boltPullClearance: boltPull,
    insulationThickness: insul,
    boxOD,
    boxLength,
    wrapperStretchout,
    pipeJacketOD,
    endDiscCutOD,
    blanketAreaSqFt,
    hasBonnet: bonnetProfile.hasBonnet,
    bonnetHeight,
    bonnetDiameter,
    stemCutoutDiameter,
    bonnetAreaSqFt,
    totalBlanketAreaSqFt,
    dRingStraps,
    bonnetNote: bonnetProfile.note,
    sideLegLength,
    sideLegOD,
  };
}

export function normalizeNominalFromPlate(raw: string | undefined): string {
  if (!raw) return '6';
  const cleaned = raw.trim().replace(/["'”]|nps|dn|in\.?/gi, '').trim();
  const exact = PIPE_SIZES.find(s => s.nominal === cleaned);
  if (exact) return exact.nominal;
  // Common metric DN -> NPS mapping
  const dnMap: Record<string, string> = {
    '15': '1/2', '20': '3/4', '25': '1', '32': '1-1/4', '40': '1-1/2',
    '50': '2', '65': '2-1/2', '80': '3', '100': '4', '125': '5',
    '150': '6', '200': '8', '250': '10', '300': '12', '350': '14',
    '400': '16', '450': '18', '500': '20', '600': '24',
  };
  if (dnMap[cleaned]) return dnMap[cleaned];
  const decimalMap: Record<string, string> = {
    '0.5': '1/2', '0.75': '3/4', '1.25': '1-1/4', '1.5': '1-1/2', '2.5': '2-1/2', '3.5': '3-1/2',
  };
  if (decimalMap[cleaned]) return decimalMap[cleaned];
  return '6';
}

export function matchCatalogFromDataPlate(
  plate: DataPlateRecord,
  insulationThickness = 1.5
): ValveBoxDimensions {
  const nominal = normalizeNominalFromPlate(plate.nominal);
  const pressureClass: PressureClass =
    plate.pressureClass === 300 || plate.pressureClass === 600 ? plate.pressureClass : 150;
  return calculateValveBoxSpec({
    nominal,
    pressureClass,
    componentType: plate.componentType || 'gate',
    insulationThickness,
    manufacturer: plate.manufacturer,
  });
}
