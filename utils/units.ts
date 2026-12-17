import { AppSettings, ImperialDisplay, UnitReadoutMode, UnitSystemType } from '../types';

export type UnitSystem = UnitSystemType;

export const IN_TO_MM = 25.4;
export const IN_TO_M = 0.0254;
export const FT_TO_M = 0.3048;
export const SQFT_TO_SQM = 0.092903;
export const BTU_SQFT_TO_W_SQM = 3.15459;
export const BTU_FT_TO_W_M = 0.96128;
export const PSI_TO_KPA = 6.89476;
export const PSI_TO_BAR = 0.0689476;

export const UNIT_MODE_OPTIONS: { id: UnitReadoutMode; label: string; shortLabel: string }[] = [
  { id: 'fraction16', label: 'Fractional (1/16")', shortLabel: '1/16"' },
  { id: 'fraction32', label: 'Fractional (1/32")', shortLabel: '1/32"' },
  { id: 'decimal', label: 'Decimal (in)', shortLabel: 'Dec in' },
  { id: 'metric', label: 'Metric (mm / m)', shortLabel: 'mm' },
  { id: 'si', label: 'SI (m / °C / W)', shortLabel: 'SI' },
];

export function getUnitReadoutMode(settings: Pick<AppSettings, 'unitSystem' | 'imperialDisplay'>): UnitReadoutMode {
  if (settings.unitSystem === 'si') return 'si';
  if (settings.unitSystem === 'metric') return 'metric';
  if (settings.imperialDisplay === 'fraction16') return 'fraction16';
  if (settings.imperialDisplay === 'fraction32') return 'fraction32';
  return 'decimal';
}

export function unitSettingsForMode(mode: UnitReadoutMode): Pick<AppSettings, 'unitSystem' | 'imperialDisplay'> {
  if (mode === 'si') return { unitSystem: 'si', imperialDisplay: 'decimal' };
  if (mode === 'metric') return { unitSystem: 'metric', imperialDisplay: 'decimal' };
  return { unitSystem: 'imperial', imperialDisplay: mode };
}

export function fToC(tempF: number): number {
  return ((tempF - 32) * 5) / 9;
}

export function mphToMs(mph: number): number {
  return mph * 0.44704;
}

export function parseNominalInches(nominal?: string): number {
  if (!nominal) return 6;
  const cleaned = nominal.trim();
  if (cleaned.includes('-')) {
    const [whole, frac] = cleaned.split('-');
    const [num, den] = frac.split('/').map(Number);
    if (!isNaN(Number(whole)) && !isNaN(num) && !isNaN(den) && den !== 0) {
      return Number(whole) + num / den;
    }
  }
  if (cleaned.includes('/')) {
    const [num, den] = cleaned.split('/').map(Number);
    if (!isNaN(num) && !isNaN(den) && den !== 0) {
      return num / den;
    }
  }
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 6 : parsed;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function formatInchesFraction(valueInches: number, denominator: 16 | 32 = 16): string {
  const sign = valueInches < 0 ? '-' : '';
  const abs = Math.abs(valueInches);
  const totalTicks = Math.round(abs * denominator);
  const whole = Math.floor(totalTicks / denominator);
  const rem = totalTicks % denominator;
  if (rem === 0) {
    return `${sign}${whole}`;
  }
  const divisor = gcd(rem, denominator);
  const num = rem / divisor;
  const den = denominator / divisor;
  if (whole === 0) {
    return `${sign}${num}/${den}`;
  }
  return `${sign}${whole}-${num}/${den}`;
}

export function formatLength(
  valueInches: number,
  unitSystem: UnitSystem,
  precision = 3,
  imperialDisplay: ImperialDisplay = 'decimal'
): { value: string; unit: string } {
  if (unitSystem === 'si') {
    return { value: (valueInches * IN_TO_M).toFixed(Math.max(precision, 3)), unit: 'm' };
  }
  if (unitSystem === 'metric') {
    return { value: (valueInches * IN_TO_MM).toFixed(Math.min(precision, 2)), unit: 'mm' };
  }
  if (imperialDisplay === 'fraction16') {
    return { value: formatInchesFraction(valueInches, 16), unit: 'in' };
  }
  if (imperialDisplay === 'fraction32') {
    return { value: formatInchesFraction(valueInches, 32), unit: 'in' };
  }
  return { value: valueInches.toFixed(precision), unit: 'in' };
}

export function formatResultValue(
  value: string | number,
  unit: string,
  unitSystem: UnitSystem,
  precision = 3,
  imperialDisplay: ImperialDisplay = 'decimal'
): { value: string; unit: string } {
  const num = typeof value === 'number' ? value : parseFloat(value);
  const u = unit.toLowerCase().trim();

  if (unitSystem === 'imperial') {
    if (!isNaN(num) && u === 'in' && (imperialDisplay === 'fraction16' || imperialDisplay === 'fraction32')) {
      return {
        value: formatInchesFraction(num, imperialDisplay === 'fraction32' ? 32 : 16),
        unit
      };
    }
    return { value: String(value), unit };
  }

  if (isNaN(num)) return { value: String(value), unit };

  if (u === 'in') {
    if (unitSystem === 'si') {
      return { value: (num * IN_TO_M).toFixed(Math.max(precision, 3)), unit: 'm' };
    }
    return { value: (num * IN_TO_MM).toFixed(Math.min(precision, 2)), unit: 'mm' };
  }
  if (u === 'lin ft' || u === 'ft') {
    return { value: (num * FT_TO_M).toFixed(2), unit: 'm' };
  }
  if (u === 'sq ft') {
    return { value: (num * SQFT_TO_SQM).toFixed(2), unit: unitSystem === 'si' ? 'm²' : 'sq m' };
  }
  if (u === '°f' || u === 'f') {
    return { value: fToC(num).toFixed(1), unit: '°C' };
  }
  if (u === 'mph') {
    return unitSystem === 'si'
      ? { value: mphToMs(num).toFixed(2), unit: 'm/s' }
      : { value: (num * 1.60934).toFixed(1), unit: 'km/h' };
  }
  if (u === 'psi') {
    return unitSystem === 'si'
      ? { value: (num * PSI_TO_KPA).toFixed(1), unit: 'kPa' }
      : { value: (num * PSI_TO_BAR).toFixed(2), unit: 'bar' };
  }
  if (u.includes('btu/hr') && u.includes('ft²')) {
    return { value: (num * BTU_SQFT_TO_W_SQM).toFixed(1), unit: 'W/m²' };
  }
  if (u.includes('btu/hr') && u.includes('ft')) {
    return { value: (num * BTU_FT_TO_W_M).toFixed(1), unit: 'W/m' };
  }
  return { value: String(value), unit };
}

export function formatSvgInchesLabel(
  label: string,
  unitSystem: UnitSystem,
  precision = 2,
  imperialDisplay: ImperialDisplay = 'decimal'
): string {
  if (unitSystem === 'imperial' && imperialDisplay === 'decimal') return label;
  return label.replace(/(\b\d+(?:\.\d+)?)"/g, (_, numStr) => {
    const val = parseFloat(numStr);
    if (isNaN(val)) return `${numStr}"`;
    if (unitSystem === 'si') return `${(val * IN_TO_M).toFixed(3)}m`;
    if (unitSystem === 'metric') return `${(val * IN_TO_MM).toFixed(1)}mm`;
    const frac = formatInchesFraction(val, imperialDisplay === 'fraction32' ? 32 : 16);
    return `${frac}"`;
  });
}

export function cToF(tempC: number): number {
  return (tempC * 9) / 5 + 32;
}

export function msToMph(ms: number): number {
  return ms / 0.44704;
}

export function kmhToMph(kmh: number): number {
  return kmh / 1.60934;
}

const NPS_TO_DN: Record<string, number> = {
  '1/2': 15, '3/4': 20, '1': 25, '1-1/4': 32, '1-1/2': 40,
  '2': 50, '2-1/2': 65, '3': 80, '3-1/2': 90, '4': 100,
  '5': 125, '6': 150, '8': 200, '10': 250, '12': 300,
  '14': 350, '16': 400, '18': 450, '20': 500, '24': 600,
  '30': 750, '36': 900,
};

export function formatNominalDisplay(nominal: string, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') return `${nominal}"`;
  const dn = NPS_TO_DN[nominal] ?? Math.round(parseNominalInches(nominal) * 25);
  return `${nominal}" (DN${dn})`;
}

export function formatThicknessDisplay(
  inches: number,
  unitSystem: UnitSystem,
  imperialDisplay: ImperialDisplay = 'decimal'
): string {
  if (unitSystem !== 'imperial') {
    return `${Math.round(inches * IN_TO_MM)} mm (${inches}")`;
  }
  if (imperialDisplay === 'fraction16' || imperialDisplay === 'fraction32') {
    return `${formatInchesFraction(inches, imperialDisplay === 'fraction32' ? 32 : 16)}"`;
  }
  return `${inches}"`;
}

export const DEFAULT_LAP_MIN = 1;
export const DEFAULT_LAP_MAX = 5;
export const DEFAULT_LAP_STEP = 0.5;

export function getLapOptions(
  settings?: { lapMin?: number; lapMax?: number; lapStep?: number },
  includeValue?: number
): number[] {
  const minRaw = settings?.lapMin ?? DEFAULT_LAP_MIN;
  const maxRaw = settings?.lapMax ?? DEFAULT_LAP_MAX;
  const stepRaw = settings?.lapStep ?? DEFAULT_LAP_STEP;

  const min = Math.max(0, Math.min(10, Number.isFinite(minRaw) ? minRaw : DEFAULT_LAP_MIN));
  const max = Math.max(min, Math.min(12, Number.isFinite(maxRaw) ? maxRaw : DEFAULT_LAP_MAX));
  const step = stepRaw === 0.25 || stepRaw === 0.5 || stepRaw === 1 ? stepRaw : DEFAULT_LAP_STEP;

  const opts: number[] = [];
  const count = Math.round((max - min) / step);
  for (let i = 0; i <= count && i <= 60; i++) {
    const val = Number((min + i * step).toFixed(4));
    if (val <= max + 1e-6) opts.push(val);
  }
  if (opts.length === 0) opts.push(min);

  if (typeof includeValue === 'number' && Number.isFinite(includeValue) && includeValue >= 0) {
    const normalized = Number(includeValue.toFixed(4));
    if (!opts.some(v => Math.abs(v - normalized) < 1e-4)) {
      opts.push(normalized);
      opts.sort((a, b) => a - b);
    }
  }
  return opts;
}

export function formatLapOption(
  inches: number,
  unitSystem: UnitSystem = 'imperial',
  imperialDisplay: ImperialDisplay = 'decimal'
): string {
  if (unitSystem === 'si') {
    return `${(inches * IN_TO_M).toFixed(3)} m`;
  }
  if (unitSystem === 'metric') {
    return `${Math.round(inches * IN_TO_MM)} mm`;
  }
  if (imperialDisplay === 'fraction16' || imperialDisplay === 'fraction32') {
    return `${formatInchesFraction(inches, imperialDisplay === 'fraction32' ? 32 : 16)}"`;
  }
  return `${Number.isInteger(inches) ? inches.toFixed(0) : Number(inches.toFixed(3))}"`;
}

export const STANDARD_INSULATION_THICKNESSES = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6];
export const STANDARD_FLANGE_WIDTHS = [0.5, 0.625, 0.75, 1.0, 1.25, 1.5];

export function getFlangeWidthOptions(currentValue?: number, includeZeroAndQuarter = false): number[] {
  const base = includeZeroAndQuarter
    ? [0, 0.25, ...STANDARD_FLANGE_WIDTHS]
    : [...STANDARD_FLANGE_WIDTHS];
  const opts = [...base];
  if (typeof currentValue === 'number' && Number.isFinite(currentValue) && currentValue >= 0) {
    if (!opts.some((v) => Math.abs(v - currentValue) < 1e-4)) {
      opts.push(currentValue);
      opts.sort((a, b) => a - b);
    }
  }
  return opts;
}

export function getInsulationThicknessOptions(includeValue?: number): number[] {
  const opts = [...STANDARD_INSULATION_THICKNESSES];
  if (typeof includeValue === 'number' && Number.isFinite(includeValue) && includeValue >= 0) {
    const norm = Number(includeValue.toFixed(3));
    if (!opts.some(v => Math.abs(v - norm) < 1e-3)) {
      opts.push(norm);
      opts.sort((a, b) => a - b);
    }
  }
  return opts;
}
