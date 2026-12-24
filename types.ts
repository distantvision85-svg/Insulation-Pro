
export enum Tab {
  HOME = 'home',
  PROJECTS = 'projects',
  INSULATION = 'insulation',
  LAYOUT = 'layout',
  ADVANCED = 'advanced',
  NOTEPAD = 'notepad',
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
  MANIFEST = 'manifest',
  DRAWINGS = 'drawings',
  QA = 'qa',
  LOGS = 'logs'
}

export type PipeSchedule = '40' | '80' | '160' | 'STD' | 'XS';

export type LayoutType = 'cone' | 'tee' | 'reducer' | 'offset' | 'square-to-round' | 'bullhead-tee' | 'gored-elbow' | 'endcap-1pc' | 'endcap-2pc' | 'valve-box' | 'vessel-head' | 'offset-tee' | 'true-wye' | 'pipe-on-cone' | 'oblique-cone' | 'oval-to-round' | 'conical-cap' | 'pipe-sphere' | 'roof-flashing' | 'expansion-joint' | 'duct-elbow';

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

export type MaterialReceiptKind = 'box-label' | 'packing-slip';

export interface MaterialLineItem {
  id: string;
  manufacturer: string;
  productName: string;
  category: 'pipe-covering' | 'jacketing' | 'fitting-cover' | 'board-blanket' | 'accessory';
  nominalSize?: string;
  thickness?: number;
  astmSpec?: string;
  qtyOrdered?: number;
  qtyReceived: number;
  unit: 'cartons' | 'rolls' | 'sheets' | 'pcs' | 'lf' | 'sqft';
  yieldPerUnit?: number;
  yieldUnit?: 'lf' | 'pcs' | 'sqft';
  lotNumber?: string;
  backordered?: number;
  damaged?: boolean;
  notes?: string;
}

export interface MaterialManifestEntry {
  id: string;
  timestamp: number;
  kind: MaterialReceiptKind;
  supplier?: string;
  poNumber?: string;
  deliveryDate?: string;
  photoId?: string;
  lines: MaterialLineItem[];
  notes?: string;
}

export interface MaterialGuideEntry {
  id: string;
  manufacturer: string;
  productName: string;
  category: MaterialLineItem['category'];
  astmSpec?: string;
  maxTempF?: number;
  nominalSize?: string;
  thickness?: number;
  yieldPerUnit?: number;
  yieldUnit?: 'lf' | 'pcs' | 'sqft';
  unit: MaterialLineItem['unit'];
  notes?: string;
  updatedAt: number;
}

export interface DrawingPin {
  id: string;
  number: number;
  xPct: number;
  yPct: number;
  label: string;
  note?: string;
  status: ItemWorkStatus;
  linkedItemId?: string;
  createdAt: number;
}

export interface ProjectDrawing {
  id: string;
  name: string;
  imageDataUrl: string;
  pins: DrawingPin[];
  createdAt: number;
}


export type QaCheckStatus = 'pending' | 'pass' | 'fail' | 'na';

export interface QaChecklistItem {
  id: string;
  category: string;
  title: string;
  specRef?: string;
  status: QaCheckStatus;
  note?: string;
  linkedItemId?: string;
  updatedAt: number;
}

export interface ProjectQaChecklist {
  id: string;
  templateId: string;
  name: string;
  inspectorName?: string;
  signedOffAt?: number;
  items: QaChecklistItem[];
  createdAt: number;
}

export interface ProjectBidConfig {
  laborRate: number;
  crewSize: number;
  hoursPerShift: number;
  accessFactor: number;
  accessLabel: string;
  shiftFactor: number;
  shiftLabel: string;
  insulationUnitCostPerLf: number;
  jacketingUnitCostPerSqFt: number;
  fittingUnitCost: number;
  consumablesPct: number;
  wastePct: number;
  overheadPct: number;
  profitPct: number;
  taxPct: number;
}

export interface Project {
  id: string;
  name: string;
  client: string;
  location: string;
  status: 'active' | 'completed' | 'on-hold' | 'archived';
  createdAt: number;
  items: SavedItem[];
  manifest?: MaterialManifestEntry[];
  drawings?: ProjectDrawing[];
  qaChecklists?: ProjectQaChecklist[];
  bidConfig?: ProjectBidConfig;
  notes: string;
  developmentSpec?: ProjectSpec;
  specPreset?: ProjectSpecPreset;
  draftTakeOff?: Partial<InsulationData>;
  progress: number;
  logs: ProjectLog[];
}

export type ImperialDisplay = 'decimal' | 'fraction16' | 'fraction32';
export type UnitSystemType = 'imperial' | 'metric' | 'si';
export type UnitReadoutMode = 'fraction16' | 'fraction32' | 'decimal' | 'metric' | 'si';

export interface FeatureFlags {
  bomTab: boolean;
  costingTab: boolean;
  journalTab: boolean;
  specPresets: boolean;
  sizingNumbers: boolean;
  layoutLab: boolean;
  thermalAi: boolean;
}

export interface DraftingVisualSettings {
  showDimensions: boolean;
  showLabels: boolean;
  labelScale: number;
  labelBackground: 'pill' | 'solid' | 'none';
  dimensionColor: string;
  labelColor: string;
  allowDragLabels: boolean;
}

export interface SavedSpecPreset {
  id: string;
  name: string;
  pipeSystem: string;
  insulationType: string;
  jacketType: string;
  thickness: number;
  layerCount: 1 | 2;
  rollWidth: 36 | 48;
  overlap: number;
}

export type UiThemeMode = 'daylight' | 'dark';
export type AppLanguage = 'en' | 'fr' | 'es';
export type WorkspaceMode = 'full' | 'field';

export type AppThemeId =
  | 'salamander-forge'
  | 'salamander-ember'
  | 'aluminum-jacket'
  | 'refinery-piping'
  | 'copper-process'
  | 'cryo-frost'
  | 'sunlight-high-contrast';

export type DashboardLayoutStyle = 'grid-2x2' | 'list-compact' | 'hero-plus-grid' | 'bento-3col';

export type AppPageDestination =
  | 'layout'
  | 'insulation'
  | 'advanced'
  | 'notepad'
  | 'projects'
  | 'receiving'
  | 'labor'
  | 'settings'
  | 'thermal'
  | 'tape'
  | 'cam'
  | 'plates'
  | 'guide';

export type DashboardTileAccent = 'orange' | 'indigo' | 'cyan' | 'emerald' | 'amber' | 'rose' | 'slate';

export interface DashboardTileConfig {
  id: string;
  label: string;
  subtitle: string;
  target: AppPageDestination;
  accent: DashboardTileAccent;
  enabled: boolean;
}

export interface DashboardConfig {
  layoutStyle: DashboardLayoutStyle;
  tiles: DashboardTileConfig[];
}

export interface AppSettings {
  unitSystem: UnitSystemType;
  imperialDisplay?: ImperialDisplay;
  themeColor: string;
  showGrid: boolean;
  precision: number;
  hapticFeedback: boolean;
  wakeLock?: boolean;
  daylightMode?: boolean;
  layoutPresets?: SavedLayoutPreset[];
  defaultLap?: number;
  lapMin?: number;
  lapMax?: number;
  lapStep?: number;
  jacketGauge?: number;
  features?: Partial<FeatureFlags>;
  draftingVisuals?: Partial<DraftingVisualSettings>;
  specPresets?: SavedSpecPreset[];
  /** Show 1-tap quick presets across Take-Off, Layouts, Thermal & Jobs (hidden by default) */
  showPresets?: boolean;
  uiTheme?: UiThemeMode;
  appTheme?: AppThemeId;
  dashboard?: DashboardConfig;
  language?: AppLanguage;
  workspaceMode?: WorkspaceMode;
  cloudSyncUrl?: string;
  cloudSyncToken?: string;
}

export type ResultGroup = 'fit' | 'allowances' | 'layout' | 'parts';

export interface CalculationResult {
  label: string;
  value: string | number;
  unit: string;
  isActionable?: boolean;
  group?: ResultGroup;
  note?: string;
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
  beadAllowance?: number;
  crimpAllowance?: number;
  hemAllowance?: number;
  lap?: number;
  lapOrdinate?: number;
  lapDirection?: 'right' | 'left';
  startNumber?: number;
  ordinateCount?: number;
  nominal?: string;
  material?: string;
  schedule?: PipeSchedule;
  mainNominal?: string;
  branchNominal?: string;
  pressureClass?: 150 | 300 | 600 | 900 | 1500;
  componentType?: string;
  boltPullClearance?: number;
  bonnetHeight?: number;
  manufacturer?: string;
  vesselMode?: 'tank-head' | 'rect-duct';
  headProfile?: '2to1-ellipsoidal' | 'hemispherical' | 'flat';
}

export interface SavedLayoutPreset {
  id: string;
  name: string;
  params: LayoutParams;
}
