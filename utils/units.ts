import { ImperialDisplay } from '../types';

export type UnitSystem = 'imperial' | 'metric';

export const IN_TO_MM = 25.4;
export const FT_TO_M = 0.3048;
export const SQFT_TO_SQM = 0.092903;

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

  if (unitSystem !== 'metric') {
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
    return { value: (num * IN_TO_MM).toFixed(Math.min(precision, 2)), unit: 'mm' };
  }
  if (u === 'lin ft' || u === 'ft') {
    return { value: (num * FT_TO_M).toFixed(2), unit: 'm' };
  }
  if (u === 'sq ft') {
    return { value: (num * SQFT_TO_SQM).toFixed(2), unit: 'sq m' };
  }
  return { value: String(value), unit };
}
