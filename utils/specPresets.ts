import { SavedSpecPreset } from '../types';

export interface IndustrialSpecPreset extends SavedSpecPreset {
  badge: string;
  serviceTempRange: string;
  flangeWidthIn: number;
  builtIn?: boolean;
}

const CUSTOM_SPEC_PRESETS_KEY = 'insul_pro_custom_spec_presets_v1';

export const BUILT_IN_SPEC_PRESETS: IndustrialSpecPreset[] = [
  {
    id: 'spec-steam-600',
    name: '600# Mill Steam',
    badge: 'High Temp',
    serviceTempRange: '350–1000°F',
    pipeSystem: 'Steam / High Temp',
    insulationType: 'Calcium Silicate',
    jacketType: 'Aluminum (Smooth)',
    thickness: 2.0,
    layerCount: 1,
    rollWidth: 36,
    overlap: 1.5,
    flangeWidthIn: 0.625,
    builtIn: true,
  },
  {
    id: 'spec-chilled-cw',
    name: 'Chilled Water / Cold',
    badge: 'Vapor Seal',
    serviceTempRange: '35–60°F',
    pipeSystem: 'Chilled Water / Cold',
    insulationType: 'Cellular Glass',
    jacketType: 'PVC (20 mil)',
    thickness: 1.5,
    layerCount: 1,
    rollWidth: 36,
    overlap: 1.5,
    flangeWidthIn: 0.5,
    builtIn: true,
  },
  {
    id: 'spec-mineral-acoustic',
    name: 'Process / Acoustic Wool',
    badge: 'Hydrophobic',
    serviceTempRange: '150–1200°F',
    pipeSystem: 'Process / Steam',
    insulationType: 'Mineral Wool',
    jacketType: 'Aluminum (Stucco)',
    thickness: 2.0,
    layerCount: 1,
    rollWidth: 36,
    overlap: 2.0,
    flangeWidthIn: 0.625,
    builtIn: true,
  },
  {
    id: 'spec-cryo-dual',
    name: 'Cryo / LNG Dual-Layer',
    badge: '2-Layer',
    serviceTempRange: '-260–32°F',
    pipeSystem: 'Cryogenic',
    insulationType: 'Cellular Glass',
    jacketType: 'Stainless Steel (304)',
    thickness: 1.5,
    layerCount: 2,
    rollWidth: 36,
    overlap: 2.0,
    flangeWidthIn: 0.625,
    builtIn: true,
  },
  {
    id: 'spec-hvac-asj',
    name: 'Commercial Domestic / HVAC',
    badge: 'Standard',
    serviceTempRange: '40–250°F',
    pipeSystem: 'Domestic / Heating',
    insulationType: 'Fiberglass',
    jacketType: 'ASJ (All-Service)',
    thickness: 1.0,
    layerCount: 1,
    rollWidth: 36,
    overlap: 1.5,
    flangeWidthIn: 0.5,
    builtIn: true,
  },
];

export function loadSpecPresets(): IndustrialSpecPreset[] {
  try {
    if (typeof localStorage === 'undefined') return BUILT_IN_SPEC_PRESETS;
    const raw = localStorage.getItem(CUSTOM_SPEC_PRESETS_KEY);
    if (!raw) return BUILT_IN_SPEC_PRESETS;
    const custom = JSON.parse(raw);
    if (!Array.isArray(custom)) return BUILT_IN_SPEC_PRESETS;
    return [...BUILT_IN_SPEC_PRESETS, ...custom];
  } catch {
    return BUILT_IN_SPEC_PRESETS;
  }
}

export function saveCustomSpecPreset(preset: Omit<IndustrialSpecPreset, 'id' | 'builtIn'>): IndustrialSpecPreset[] {
  const newPreset: IndustrialSpecPreset = {
    ...preset,
    id: `spec_custom_${Date.now().toString(36)}`,
    builtIn: false,
  };
  const currentCustom = loadSpecPresets().filter((p) => !p.builtIn);
  const nextCustom = [newPreset, ...currentCustom].slice(0, 12);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CUSTOM_SPEC_PRESETS_KEY, JSON.stringify(nextCustom));
    }
  } catch {
    // Ignore quota errors
  }
  return [...BUILT_IN_SPEC_PRESETS, ...nextCustom];
}

export function deleteCustomSpecPreset(id: string): IndustrialSpecPreset[] {
  const currentCustom = loadSpecPresets().filter((p) => !p.builtIn && p.id !== id);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CUSTOM_SPEC_PRESETS_KEY, JSON.stringify(currentCustom));
    }
  } catch {
    // Ignore quota errors
  }
  return [...BUILT_IN_SPEC_PRESETS, ...currentCustom];
}

export function loadCustomSpecPresets(): IndustrialSpecPreset[] {
  return loadSpecPresets().filter((p) => !p.builtIn);
}

export function replaceCustomSpecPresets(presets: IndustrialSpecPreset[]): IndustrialSpecPreset[] {
  const clean = (Array.isArray(presets) ? presets : [])
    .filter((p) => p && typeof p === 'object' && !p.builtIn && typeof p.name === 'string')
    .slice(0, 12);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CUSTOM_SPEC_PRESETS_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore quota errors
  }
  return [...BUILT_IN_SPEC_PRESETS, ...clean];
}
