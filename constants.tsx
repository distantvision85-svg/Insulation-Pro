declare const __APP_VERSION__: string | undefined;
export const APP_VERSION: string = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '3.36.0';
export const LABEL_OFFSETS_STORAGE_KEY = 'insul_pro_label_offsets_v1';

import { SavedLayoutPreset,SavedSpecPreset } from './types';
import {
Briefcase,
Layers,
Ruler,
Calculator,
Settings,
Plus,
CheckCircle2,
AlertCircle,
ArrowRight,
Info,
Trash2,
Target,
FileText,
Zap
} from 'lucide-react';
import { AppSettings } from './types';

export const ICONS = {
  PROJECTS: <Briefcase className="w-5 h-5" />,
  INSULATION: <Layers className="w-5 h-5" />,
  LAYOUT: <Ruler className="w-5 h-5" />,
  ADVANCED: <Calculator className="w-5 h-5" />,
  SETTINGS: <Settings className="w-5 h-5" />,
  PLUS: <Plus className="w-5 h-5" />,
  CHECK: <CheckCircle2 className="w-5 h-5 text-green-500" />,
  ALERT: <AlertCircle className="w-5 h-5 text-amber-500" />,
  NEXT: <ArrowRight className="w-4 h-4" />,
  INFO: <Info className="w-4 h-4" />,
  TRASH: <Trash2 className="w-4 h-4" />,
  BULLSEYE: <Target className="w-5 h-5" />,
  LOG: <FileText className="w-5 h-5" />,
  ADVISOR: <Zap className="w-5 h-5" />
};

export const DEFAULT_FEATURES = {
  bomTab: true,
  costingTab: true,
  journalTab: true,
  specPresets: false,
  sizingNumbers: true,
  layoutLab: true,
  thermalAi: true,
};

export const DEFAULT_SETTINGS: AppSettings = {
  unitSystem: 'imperial',
  imperialDisplay: 'fraction16',
  themeColor: '#0f172a',
  showGrid: true,
  precision: 3,
  hapticFeedback: false,
  wakeLock: true,
  defaultLap: 1.5,
  jacketGauge: 0.016,
  showPresets: false,
  features: { ...DEFAULT_FEATURES },
};

// Standard ASTM C585-10 Pipe ODs
export const PIPE_SIZES = [
  { nominal: "1/2", ips: 0.840, cts: 0.625, sch40: 0.109, sch80: 0.147 },
  { nominal: "3/4", ips: 1.050, cts: 0.875, sch40: 0.113, sch80: 0.154 },
  { nominal: "1", ips: 1.315, cts: 1.125, sch40: 0.133, sch80: 0.179 },
  { nominal: "1-1/4", ips: 1.660, cts: 1.375, sch40: 0.140, sch80: 0.191 },
  { nominal: "1-1/2", ips: 1.900, cts: 1.625, sch40: 0.145, sch80: 0.200 },
  { nominal: "2", ips: 2.375, cts: 2.125, sch40: 0.154, sch80: 0.218 },
  { nominal: "2-1/2", ips: 2.875, cts: 2.625, sch40: 0.203, sch80: 0.276 },
  { nominal: "3", ips: 3.500, cts: 3.125, sch40: 0.216, sch80: 0.300 },
  { nominal: "3-1/2", ips: 4.000, cts: 3.625, sch40: 0.226, sch80: 0.318 },
  { nominal: "4", ips: 4.500, cts: 4.125, sch40: 0.237, sch80: 0.337 },
  { nominal: "5", ips: 5.563, cts: 5.125, sch40: 0.258, sch80: 0.375 },
  { nominal: "6", ips: 6.625, cts: 6.125, sch40: 0.280, sch80: 0.432 },
  { nominal: "8", ips: 8.625, cts: 8.125, sch40: 0.322, sch80: 0.500 },
  { nominal: "10", ips: 10.750, cts: 10.125, sch40: 0.365, sch80: 0.500 },
  { nominal: "12", ips: 12.750, cts: 12.125, sch40: 0.406, sch80: 0.500 },
  { nominal: "14", ips: 14.000, cts: 0, sch40: 0.438, sch80: 0.750 },
  { nominal: "16", ips: 16.000, cts: 0, sch40: 0.500, sch80: 0.844 },
  { nominal: "18", ips: 18.000, cts: 0, sch40: 0.562, sch80: 0.938 },
  { nominal: "20", ips: 20.000, cts: 0, sch40: 0.594, sch80: 1.031 },
  { nominal: "24", ips: 24.000, cts: 0, sch40: 0.688, sch80: 1.219 },
  { nominal: "Custom", ips: 0, cts: 0, sch40: 0, sch80: 0 }
];

export const PIPE_SCHEDULES = ['40', '80', 'STD', 'XS'];

export const PIPE_SYSTEMS = [
  'Low Temp Steam',
  'High Temp Steam',
  'Chilled Water',
  'Ammonia',
  'Cryogenic',
  'Fire Protection',
];

export const PIPE_MATERIALS = [
  'Carbon Steel',
  'Stainless Steel (316)',
  'Copper (Type L)',
  'Aluminum',
];

export const INSULATION_TYPES = [
  'Rock Wool',
  'Fiberglass',
  'Calcium Silicate',
  'Foam Glass',
  'Aerogel',
];

export const JACKET_TYPES = [
  'Aluminum (Smooth)',
  'Aluminum (Embossed)',
  'Stainless Steel',
  'PVC',
];

export const FITTING_CHARTS: Record<string, Record<string, Record<string, string>>> = {
  "90LR": {
    "1/2": { "1/2": "1", "1": "2", "1.5": "5", "2": "8" },
    "1": { "1": "3", "1.5": "6", "2": "11", "3": "23" },
    "2": { "1": "7", "1.5": "10", "2": "18", "3": "15" },
    "6": { "1": "32", "1.5": "35", "2": "37", "3": "44" }
  },
  "SAFETYJACS": {
    "1/2": { "1": "1", "1.5": "3", "2": "5", "3": "8" },
    "1": { "1": "2", "1.5": "4", "2": "6", "3": "8" },
    "2": { "1": "4", "1.5": "6", "2": "7", "3": "9" },
    "6": { "1": "9", "1.5": "10", "2": "11", "3": "13" }
  }
};

export const DEFAULT_SPEC_PRESETS: SavedSpecPreset[] = [
  {
    id: 'preset-chilled-pvc',
    name: 'Chilled Water — Elastomeric + PVC',
    pipeSystem: 'Chilled Water',
    insulationType: 'Elastomeric (Armaflex)',
    jacketType: 'PVC (Zeston)',
    thickness: 1.0,
    layerCount: 1,
    rollWidth: 36,
    overlap: 1.5,
  },
  {
    id: 'preset-steam-fg',
    name: 'Low-Press Steam — Fiberglass + Alum',
    pipeSystem: 'Steam (Low Press)',
    insulationType: 'Fiberglass (ASJ)',
    jacketType: 'Aluminum (Smooth)',
    thickness: 1.5,
    layerCount: 1,
    rollWidth: 36,
    overlap: 1.5,
  },
  {
    id: 'preset-ht-calsil',
    name: '600°F Steam — 2-Layer CalSil + Alum',
    pipeSystem: 'Steam (High Press)',
    insulationType: 'Calcium Silicate',
    jacketType: 'Aluminum (Stucco)',
    thickness: 2.0,
    layerCount: 2,
    rollWidth: 36,
    overlap: 2.0,
  },
  {
    id: 'preset-cryo-ss',
    name: 'Cryogenic — 2-Layer Foamglas + SS',
    pipeSystem: 'Cryogenic',
    insulationType: 'Cellular Glass (Foamglas)',
    jacketType: 'Stainless Steel',
    thickness: 2.0,
    layerCount: 2,
    rollWidth: 36,
    overlap: 2.0,
  },
];

export const DEFAULT_LAYOUT_PRESETS: SavedLayoutPreset[] = [
  {
    id: 'lp_tee_6x4',
    name: '6"×4" 90° Tee · 1.5"',
    params: { type: 'tee', mainNominal: '6', branchNominal: '4', mainDiameter: 6.625, branchDiameter: 4.5, thickness: 1.5, insulationThickness: 1.5, angle: 90, lap: 2, ordinateCount: 12 },
  },
  {
    id: 'lp_elbow_6_lr',
    name: '6" LR 4-Pc Elbow · 1.5"',
    params: { type: 'gored-elbow', nominal: '6', mainDiameter: 6.625, thickness: 1.5, radiusType: 'LR', numPieces: 4, angle: 90, lap: 2, ordinateCount: 24 },
  },
  {
    id: 'lp_red_8x4',
    name: '8"×4" Reducer · 1.5"',
    params: { type: 'reducer', mainDiameter: 8.625, branchDiameter: 4.5, height: 12, offset: 0, thickness: 1.5, insulationThickness: 1.5, lap: 2, ordinateCount: 24 },
  },
  {
    id: 'lp_valve_6_150',
    name: '6" 150# Gate Valve',
    params: { type: 'valve-box', nominal: '6', mainDiameter: 6.625, pressureClass: 150, componentType: 'gate', thickness: 1.5, insulationThickness: 1.5, boltPullClearance: 2.5, lap: 1.5 },
  },
];
