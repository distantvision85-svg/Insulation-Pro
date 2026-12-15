
export enum Tab {
  HOME = 'home',
  PROJECTS = 'projects',
  INSULATION = 'insulation',
  LAYOUT = 'layout',
  ADVANCED = 'advanced',
  SETTINGS = 'settings'
}

export enum SubTab {
  INPUT = 'input',
  RESULTS = 'results',
  DRAWING = 'drawing',
  PROCEDURE = 'procedure',
  GUIDE = 'guide',
  ANALYSIS = 'analysis'
}

export enum DraftView {
  PROFILE = 'profile',
  ELEVATION = 'elevation',
  PATTERN = 'pattern',
  GHOST = 'ghost'
}

export enum ProjectSubTab {
  DEVELOP = 'develop',
  NOTES = 'notes',
  MATERIALS = 'materials',
  LAYOUTS = 'layouts',
  BOM = 'bom',
  LOGS = 'logs'
}

export type PipeSchedule = '40' | '80' | '160' | 'STD' | 'XS';

export type LayoutType = 'cone' | 'tee' | 'reducer' | 'offset' | 'square-to-round' | 'bullhead-tee' | 'gored-elbow' | 'endcap-1pc' | 'endcap-2pc' | 'valve-box' | 'vessel-head';

export interface GlobalPipeSpecs {
  nominal: string;
  od: number;
  material: string;
  thickness: number;
  schedule?: PipeSchedule;
}

export interface Ordinate {
  index: number;
  value: number;
  label: string;
  chordValue?: number;
  isMarked?: boolean;
}

export interface DraftingStep {
  phase: 'Descriptive' | 'Projection' | 'Development' | 'Fabrication';
  title: string;
  description: string;
  technicalNote?: string;
}

export interface DraftingProcedure {
  method: 'Parallel Line' | 'Radial Line' | 'Triangulation';
  steps: DraftingStep[];
  standardReference?: string;
  authority?: string;
}

export interface ValidationMetric {
  id: string;
  label: string;
  status: 'pass' | 'fail' | 'warn';
  message: string;
  expected?: string;
  actual?: string;
}

export interface LayoutValidation {
  isFeasible: boolean;
  metrics: ValidationMetric[];
}

export interface FabricationAdvisory {
  weldPrep: string;
  formingTips: string;
  insulationFitment: string;
  standardsCompliance: string;
}

export interface InsulationData {
  thickness: number;
  length: number;
  layerCount: number;
  overlap: number;
  pipeSystem: string;
  insulationType: string;
  jacketType: string;
  rollWidth: 36 | 48;
  lapLength: number;
  hemLength: number;
  elbowRadius: 'LR' | 'SR' | 'Custom';
  customRadius: number;
  fittings: Record<string, number>;
  pipeOD: number;
  nominalSize: string;
  pipeMaterial: string;
  wastePercent?: number;
  useAstmStepped?: boolean;
}

export type ItemWorkStatus = 'measured' | 'fabricated' | 'installed';

export interface SavedItem {
  id: string;
  name: string;
  type: 'insulation' | 'layout';
  timestamp: number;
  photoId?: string;
  workStatus?: 'measured' | 'fabricated' | 'installed';
  parameters: any;
  results: CalculationResult[];
  ordinates?: Ordinate[];
}

export interface ProjectSpec {
  recommendedSystems: string[];
  materialChecklist: string[];
  engineeringChallenges: string[];
  safetyRequirements: string[];
}

export interface ProjectLog {
  id: string;
  timestamp: number;
  type: 'creation' | 'item_added' | 'spec_developed' | 'status_change' | 'note_added';
  message: string;
}

export interface ProjectSpecPreset {
  pipeSystem?: string;
  insulationType?: string;
  jacketType?: string;
  thickness?: number;
  layerCount?: number;
  rollWidth?: 36 | 48;
  overlap?: number;
}

export interface Project {
  id: string;
  name: string;
  client: string;
  location: string;
  status: 'active' | 'completed' | 'on-hold' | 'archived';
  createdAt: number;
  items: SavedItem[];
  notes: string;
  developmentSpec?: ProjectSpec;
  specPreset?: ProjectSpecPreset;
  draftTakeOff?: Partial<InsulationData>;
  progress: number;
  logs: ProjectLog[];
}

export type ImperialDisplay = 'decimal' | 'fraction16' | 'fraction32';

export interface FeatureFlags {
  bomTab: boolean;
  costingTab: boolean;
  journalTab: boolean;
  specPresets: boolean;
  sizingNumbers: boolean;
  layoutLab: boolean;
  thermalAi: boolean;
}

export interface AppSettings {
  unitSystem: 'imperial' | 'metric';
  imperialDisplay?: ImperialDisplay;
  themeColor: string;
  showGrid: boolean;
  precision: number;
  hapticFeedback: boolean;
  wakeLock?: boolean;
  defaultLap?: number;
  jacketGauge?: number;
  features?: Partial<FeatureFlags>;
}

export interface CalculationResult {
  label: string;
  value: string | number;
  unit: string;
  isActionable?: boolean;
}

export interface LayoutParams {
  type: LayoutType;
  mainDiameter: number;
  branchDiameter?: number;
  height?: number;
  angle?: number;
  segments?: number;
  thickness: number;
  insulationThickness?: number;
  pipeWall?: number;
  offset?: number;
  sideLength?: number;
  sideWidth?: number;
  numPieces?: number;
  radius?: number;
  radiusType?: 'LR' | 'SR' | 'Custom';
  beadCrimpAllowance?: number;
  lap?: number;
  startNumber?: number;
  ordinateCount?: number;
  nominal?: string;
  material?: string;
  schedule?: PipeSchedule;
  mainNominal?: string;
  branchNominal?: string;
  pressureClass?: 150 | 300 | 600;
  componentType?: string;
  boltPullClearance?: number;
  bonnetHeight?: number;
  manufacturer?: string;
  vesselMode?: 'tank-head' | 'rect-duct';
  headProfile?: '2to1-ellipsoidal' | 'hemispherical' | 'flat';
}
