import { LayoutParams, LayoutType } from '../types';

export type LayoutCategory = 'Elbows & Tees' | 'Cones & Transitions' | 'Caps & Boxes' | 'Specialty';

export const LAYOUT_CATEGORIES: LayoutCategory[] = [
  'Elbows & Tees',
  'Cones & Transitions',
  'Caps & Boxes',
  'Specialty',
];

export type FieldControlKind =
  | 'number'
  | 'nominal-main'
  | 'nominal-branch'
  | 'thickness'
  | 'lap'
  | 'radius-type'
  | 'lap-ordinate'
  | 'lap-direction'
  | 'pressure-class'
  | 'component-type'
  | 'vessel-mode'
  | 'head-profile';

export interface LayoutFieldDef {
  key: keyof LayoutParams;
  label: string;
  kind: FieldControlKind;
  unit?: 'in' | 'deg' | 'pcs' | 'none';
  min?: number;
  max?: number;
  step?: number;
  helper?: string;
}

export interface LayoutFormSchema {
  type: LayoutType;
  category: LayoutCategory;
  shortLabel: string;
  summary: string;
  primaryFields: LayoutFieldDef[];
  geometryFields: LayoutFieldDef[];
  advancedFields: LayoutFieldDef[];
}

const F_MAIN_NOMINAL: LayoutFieldDef = { key: 'mainDiameter', label: 'Main Pipe OD', kind: 'nominal-main', unit: 'in', min: 0.5, max: 120, step: 0.125 };
const F_BRANCH_NOMINAL: LayoutFieldDef = { key: 'branchDiameter', label: 'Branch / Small OD', kind: 'nominal-branch', unit: 'in', min: 0.5, max: 120, step: 0.125 };
const F_INSUL_THK: LayoutFieldDef = { key: 'insulationThickness', label: 'Insulation Thickness', kind: 'thickness', unit: 'in', min: 0, max: 12, step: 0.5 };
const F_LAP: LayoutFieldDef = { key: 'lap', label: 'Seam Lap', kind: 'lap', unit: 'in', min: 0, max: 6, step: 0.5 };
const F_BEAD: LayoutFieldDef = { key: 'beadCrimpAllowance', label: 'Bead / Crimp Allow.', kind: 'number', unit: 'in', min: 0, max: 3, step: 0.125 };
const F_BEAD_ALLOW: LayoutFieldDef = { key: 'beadAllowance', label: 'Bead Allowance', kind: 'number', unit: 'in', min: 0, max: 2, step: 0.125, helper: 'Swage / bead stand-off beyond outer jacket radius' };
const F_CRIMP_ALLOW: LayoutFieldDef = { key: 'crimpAllowance', label: 'Crimp Allowance', kind: 'number', unit: 'in', min: 0, max: 3, step: 0.125, helper: 'Notched turn-down crimp skirt beyond bead line' };
const F_HEM_ALLOW: LayoutFieldDef = { key: 'hemAllowance', label: 'Hem Allowance', kind: 'number', unit: 'in', min: 0, max: 1.5, step: 0.125, helper: 'Safety fold-back edge allowance' };

export const LAYOUT_FIELD_SCHEMAS: Record<LayoutType, LayoutFormSchema> = {
  'gored-elbow': {
    type: 'gored-elbow',
    category: 'Elbows & Tees',
    shortLabel: 'Gored Elbow',
    summary: 'Multi-piece mitered elbow gores with symmetrical CLR stations.',
    primaryFields: [F_MAIN_NOMINAL, F_INSUL_THK],
    geometryFields: [
      { key: 'radiusType', label: 'Elbow Radius', kind: 'radius-type', unit: 'none' },
      { key: 'numPieces', label: 'Gore Pieces', kind: 'number', unit: 'pcs', min: 2, max: 24, step: 1 },
      { key: 'angle', label: 'Turn Angle', kind: 'number', unit: 'deg', min: 15, max: 180, step: 5 },
      { key: 'radius', label: 'Custom CLR', kind: 'number', unit: 'in', min: 1, max: 240, step: 0.5, helper: 'Used when Radius = Custom' },
    ],
    advancedFields: [
      F_LAP,
      { key: 'lapOrdinate', label: 'Lap Station', kind: 'lap-ordinate', unit: 'none' },
      { key: 'lapDirection', label: 'Lap Side', kind: 'lap-direction', unit: 'none' },
      F_BEAD,
    ],
  },
  'tee': {
    type: 'tee',
    category: 'Elbows & Tees',
    shortLabel: '90° / Lateral Tee',
    summary: 'Branch-to-header intersection (90° straight or angled lateral).',
    primaryFields: [
      { ...F_MAIN_NOMINAL, label: 'Header Pipe OD' },
      { ...F_BRANCH_NOMINAL, label: 'Branch Pipe OD' },
      F_INSUL_THK,
    ],
    geometryFields: [
      { key: 'angle', label: 'Branch Angle', kind: 'number', unit: 'deg', min: 25, max: 90, step: 5 },
    ],
    advancedFields: [F_LAP],
  },
  'bullhead-tee': {
    type: 'bullhead-tee',
    category: 'Elbows & Tees',
    shortLabel: 'Bullhead Tee',
    summary: 'Symmetrical V-crotch tee intersection (90° standard = 45° miters).',
    primaryFields: [
      { ...F_MAIN_NOMINAL, label: 'Opposing Run OD' },
      { ...F_BRANCH_NOMINAL, label: 'Bull Branch OD' },
      F_INSUL_THK,
    ],
    geometryFields: [
      { key: 'angle', label: 'Intersection Angle', kind: 'number', unit: 'deg', min: 30, max: 150, step: 5, helper: '90° = standard 45° miters' },
    ],
    advancedFields: [F_LAP, F_BEAD],
  },
  'offset-tee': {
    type: 'offset-tee',
    category: 'Elbows & Tees',
    shortLabel: 'Offset / Eccentric Tee',
    summary: 'Off-center branch intersecting a larger header pipe.',
    primaryFields: [
      { ...F_MAIN_NOMINAL, label: 'Header Pipe OD' },
      { ...F_BRANCH_NOMINAL, label: 'Branch Pipe OD' },
      F_INSUL_THK,
    ],
    geometryFields: [
      { key: 'offset', label: 'Centerline Offset', kind: 'number', unit: 'in', min: 0, max: 48, step: 0.25 },
      { key: 'angle', label: 'Branch Angle', kind: 'number', unit: 'deg', min: 30, max: 90, step: 5 },
    ],
    advancedFields: [F_LAP],
  },
  'true-wye': {
    type: 'true-wye',
    category: 'Elbows & Tees',
    shortLabel: 'True Y / Wye',
    summary: 'Equal-diameter 3-way symmetrical Y-branch with double-miter junction.',
    primaryFields: [
      { ...F_MAIN_NOMINAL, label: 'Common Pipe OD' },
      F_INSUL_THK,
    ],
    geometryFields: [
      { key: 'angle', label: 'Included Split Angle', kind: 'number', unit: 'deg', min: 30, max: 150, step: 5 },
    ],
    advancedFields: [F_LAP],
  },
  'duct-elbow': {
    type: 'duct-elbow',
    category: 'Elbows & Tees',
    shortLabel: 'Rect. Duct Elbow',
    summary: 'Rectangular duct heel, throat, and cheek turn pattern.',
    primaryFields: [
      { key: 'sideWidth', label: 'Duct Width (W in turn)', kind: 'number', unit: 'in', min: 4, max: 144, step: 0.5 },
      { key: 'sideLength', label: 'Duct Depth (D)', kind: 'number', unit: 'in', min: 4, max: 144, step: 0.5 },
      F_INSUL_THK,
    ],
    geometryFields: [
      { key: 'radius', label: 'Throat Radius', kind: 'number', unit: 'in', min: 2, max: 96, step: 0.5 },
      { key: 'angle', label: 'Turn Angle', kind: 'number', unit: 'deg', min: 15, max: 180, step: 5 },
    ],
    advancedFields: [F_BEAD],
  },
  'cone': {
    type: 'cone',
    category: 'Cones & Transitions',
    shortLabel: '45° Bevel / Conical Endcap',
    summary: 'Inner radius fits bare pipe OD; outer radius fits insulated OD, plus bead, crimp, lap, and hem.',
    primaryFields: [
      { ...F_BRANCH_NOMINAL, label: 'Inner Pipe OD (Pipe Fit)' },
      F_INSUL_THK,
      { key: 'angle', label: 'Bevel Angle (°)', kind: 'number', unit: 'deg', min: 15, max: 75, step: 5 },
    ],
    geometryFields: [],
    advancedFields: [F_BEAD_ALLOW, F_CRIMP_ALLOW, F_LAP, F_HEM_ALLOW],
  },
  'reducer': {
    type: 'reducer',
    category: 'Cones & Transitions',
    shortLabel: 'Concentric / Ecc. Reducer',
    summary: 'Triangulated round-to-round reducer (0 offset = concentric).',
    primaryFields: [
      { ...F_MAIN_NOMINAL, label: 'Large Pipe OD' },
      { ...F_BRANCH_NOMINAL, label: 'Small Pipe OD' },
      F_INSUL_THK,
    ],
    geometryFields: [
      { key: 'height', label: 'Reducer Length', kind: 'number', unit: 'in', min: 2, max: 120, step: 0.5 },
      { key: 'offset', label: 'Eccentric Offset', kind: 'number', unit: 'in', min: 0, max: 48, step: 0.25, helper: '0 = concentric' },
    ],
    advancedFields: [F_LAP, F_BEAD],
  },
  'offset': {
    type: 'offset',
    category: 'Cones & Transitions',
    shortLabel: 'Pipe Offset',
    summary: 'Parallel-axis angled pipe offset transition.',
    primaryFields: [F_MAIN_NOMINAL, F_INSUL_THK],
    geometryFields: [
      { key: 'offset', label: 'Center Offset', kind: 'number', unit: 'in', min: 0.5, max: 96, step: 0.5 },
      { key: 'height', label: 'Run Length', kind: 'number', unit: 'in', min: 2, max: 144, step: 0.5 },
    ],
    advancedFields: [F_LAP],
  },
  'square-to-round': {
    type: 'square-to-round',
    category: 'Cones & Transitions',
    shortLabel: 'Square-to-Round',
    summary: 'Triangulated rectangular base to round neck transition.',
    primaryFields: [
      { key: 'sideLength', label: 'Base Length (A)', kind: 'number', unit: 'in', min: 2, max: 144, step: 0.5 },
      { key: 'sideWidth', label: 'Base Width (B)', kind: 'number', unit: 'in', min: 2, max: 144, step: 0.5 },
      { ...F_BRANCH_NOMINAL, label: 'Round Neck OD' },
      F_INSUL_THK,
    ],
    geometryFields: [
      { key: 'height', label: 'Transition Height', kind: 'number', unit: 'in', min: 2, max: 120, step: 0.5 },
      { key: 'offset', label: 'Neck Offset', kind: 'number', unit: 'in', min: 0, max: 48, step: 0.25 },
    ],
    advancedFields: [F_LAP],
  },
  'oval-to-round': {
    type: 'oval-to-round',
    category: 'Cones & Transitions',
    shortLabel: 'Oval-to-Round',
    summary: 'Triangulated stadium/oval base to round collar transition.',
    primaryFields: [
      { key: 'sideLength', label: 'Oval Major Length', kind: 'number', unit: 'in', min: 4, max: 144, step: 0.5 },
      { key: 'sideWidth', label: 'Oval Minor Width', kind: 'number', unit: 'in', min: 2, max: 120, step: 0.5 },
      { ...F_BRANCH_NOMINAL, label: 'Round Collar OD' },
      F_INSUL_THK,
    ],
    geometryFields: [
      { key: 'height', label: 'Transition Height', kind: 'number', unit: 'in', min: 2, max: 120, step: 0.5 },
    ],
    advancedFields: [F_LAP],
  },
  'oblique-cone': {
    type: 'oblique-cone',
    category: 'Cones & Transitions',
    shortLabel: 'Oblique Cone',
    summary: 'Off-axis tilted frustum cone transition.',
    primaryFields: [
      { ...F_MAIN_NOMINAL, label: 'Base Diameter' },
      { ...F_BRANCH_NOMINAL, label: 'Top Diameter' },
      F_INSUL_THK,
    ],
    geometryFields: [
      { key: 'height', label: 'Vertical Height', kind: 'number', unit: 'in', min: 2, max: 120, step: 0.5 },
      { key: 'offset', label: 'Top Center Offset', kind: 'number', unit: 'in', min: 0, max: 48, step: 0.25 },
    ],
    advancedFields: [F_LAP],
  },
  'endcap-1pc': {
    type: 'endcap-1pc',
    category: 'Caps & Boxes',
    shortLabel: '1-Piece End Cap',
    summary: 'Blind circular end cap: outer jacket radius plus bead and crimp allowances.',
    primaryFields: [F_MAIN_NOMINAL, F_INSUL_THK],
    geometryFields: [],
    advancedFields: [F_BEAD_ALLOW, F_CRIMP_ALLOW],
  },
  'endcap-2pc': {
    type: 'endcap-2pc',
    category: 'Caps & Boxes',
    shortLabel: '2-Piece End Cap',
    summary: 'Split penetration cap: outer jacket radius, inner pipe cutout, bead & crimp, Part A hem, and Part B lap.',
    primaryFields: [F_MAIN_NOMINAL, F_INSUL_THK],
    geometryFields: [],
    advancedFields: [
      F_BEAD_ALLOW,
      F_CRIMP_ALLOW,
      { ...F_HEM_ALLOW, label: 'Part A Hem', helper: 'Safety hem folded along Part A straight centerline edge' },
      { ...F_LAP, label: 'Part B Lap', helper: 'Overlap tab extending past centerline on Part B' },
    ],
  },
  'conical-cap': {
    type: 'conical-cap',
    category: 'Caps & Boxes',
    shortLabel: 'Conical Rain Cap',
    summary: 'Sloped conical weather cap with outer radius, bead & crimp skirt, lap, and hem.',
    primaryFields: [F_MAIN_NOMINAL, F_INSUL_THK],
    geometryFields: [
      { key: 'height', label: 'Cone Peak Height', kind: 'number', unit: 'in', min: 1, max: 60, step: 0.5 },
    ],
    advancedFields: [F_BEAD_ALLOW, F_CRIMP_ALLOW, F_LAP, F_HEM_ALLOW],
  },
  'valve-box': {
    type: 'valve-box',
    category: 'Caps & Boxes',
    shortLabel: 'Valve / Flange Box',
    summary: 'ASME B16.5/B16.10 removable valve or flange box with bonnet cutout.',
    primaryFields: [F_MAIN_NOMINAL, F_INSUL_THK],
    geometryFields: [
      { key: 'componentType', label: 'Valve / Fitting Type', kind: 'component-type', unit: 'none' },
      { key: 'pressureClass', label: 'ASME Pressure Class', kind: 'pressure-class', unit: 'none' },
      { key: 'boltPullClearance', label: 'Bolt Pull Clearance', kind: 'number', unit: 'in', min: 0, max: 8, step: 0.25 },
    ],
    advancedFields: [
      F_LAP,
      F_BEAD,
      { key: 'bonnetHeight', label: 'Bonnet Height Override', kind: 'number', unit: 'in', min: 0, max: 48, step: 0.5, helper: '0 = ASME auto' },
    ],
  },
  'vessel-head': {
    type: 'vessel-head',
    category: 'Caps & Boxes',
    shortLabel: 'Vessel Head / Rect. Duct',
    summary: 'ASME 2:1 ellipsoidal, hemispherical, or flat tank head gores and rectangular duct wrappers.',
    primaryFields: [
      { key: 'vesselMode', label: 'Equipment Mode', kind: 'vessel-mode', unit: 'none' },
      { ...F_MAIN_NOMINAL, label: 'Vessel Shell OD' },
      { key: 'sideWidth', label: 'Duct Width (W)', kind: 'number', unit: 'in', min: 4, max: 144, step: 0.5 },
      { key: 'sideLength', label: 'Duct Height (H)', kind: 'number', unit: 'in', min: 4, max: 144, step: 0.5 },
      F_INSUL_THK,
    ],
    geometryFields: [
      { key: 'headProfile', label: 'Head Profile', kind: 'head-profile', unit: 'none' },
      { key: 'segments', label: 'Gore Count', kind: 'number', unit: 'pcs', min: 4, max: 32, step: 2 },
      { key: 'height', label: 'Shell / Duct Length (ft)', kind: 'number', unit: 'none', min: 1, max: 200, step: 1 },
    ],
    advancedFields: [F_LAP],
  },
  'pipe-on-cone': {
    type: 'pipe-on-cone',
    category: 'Specialty',
    shortLabel: 'Pipe on Cone',
    summary: 'Cylindrical nozzle intersecting a conical vessel transition.',
    primaryFields: [
      { ...F_MAIN_NOMINAL, label: 'Cone Base OD (D₁)' },
      { ...F_BRANCH_NOMINAL, label: 'Cone Top OD (D₂)' },
      { key: 'sideWidth', label: 'Nozzle Pipe OD', kind: 'number', unit: 'in', min: 1, max: 60, step: 0.25 },
      F_INSUL_THK,
    ],
    geometryFields: [
      { key: 'height', label: 'Cone Height', kind: 'number', unit: 'in', min: 4, max: 144, step: 0.5 },
    ],
    advancedFields: [F_LAP],
  },
  'pipe-sphere': {
    type: 'pipe-sphere',
    category: 'Specialty',
    shortLabel: 'Pipe on Sphere',
    summary: 'Nozzle saddle intersection on a spherical tank or dome.',
    primaryFields: [
      { ...F_MAIN_NOMINAL, label: 'Sphere Diameter' },
      { ...F_BRANCH_NOMINAL, label: 'Nozzle Pipe OD' },
      F_INSUL_THK,
    ],
    geometryFields: [
      { key: 'offset', label: 'Nozzle Radial Offset', kind: 'number', unit: 'in', min: 0, max: 60, step: 0.5, helper: '0 = centered on pole' },
    ],
    advancedFields: [F_LAP],
  },
  'roof-flashing': {
    type: 'roof-flashing',
    category: 'Specialty',
    shortLabel: 'Roof Flashing Collar',
    summary: 'Pitched roof penetration sleeve and elliptical base collar.',
    primaryFields: [F_MAIN_NOMINAL, F_INSUL_THK],
    geometryFields: [
      { key: 'angle', label: 'Roof Pitch Angle', kind: 'number', unit: 'deg', min: 5, max: 60, step: 2.5 },
    ],
    advancedFields: [F_LAP],
  },
  'expansion-joint': {
    type: 'expansion-joint',
    category: 'Specialty',
    shortLabel: 'Expansion Joint / Bellows',
    summary: 'Removable bellows / expansion-joint cover wrapper and end rings.',
    primaryFields: [
      { ...F_MAIN_NOMINAL, label: 'Pipe OD' },
      { ...F_BRANCH_NOMINAL, label: 'Bellows OD' },
      F_INSUL_THK,
    ],
    geometryFields: [
      { key: 'height', label: 'Bellows Length', kind: 'number', unit: 'in', min: 4, max: 60, step: 1 },
    ],
    advancedFields: [F_LAP, F_BEAD],
  },
};

export function getLayoutFieldSchema(type: LayoutType): LayoutFormSchema {
  return LAYOUT_FIELD_SCHEMAS[type] || LAYOUT_FIELD_SCHEMAS['tee'];
}
