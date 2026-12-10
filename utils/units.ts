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

export function formatLength(valueInches: number, unitSystem: UnitSystem, precision = 3): { value: string; unit: string } {
  if (unitSystem === 'metric') {
    return { value: (valueInches * IN_TO_MM).toFixed(Math.min(precision, 2)), unit: 'mm' };
  }
  return { value: valueInches.toFixed(precision), unit: 'in' };
}

export function formatResultValue(
  value: string | number,
  unit: string,
  unitSystem: UnitSystem,
  precision = 3
): { value: string; unit: string } {
  if (unitSystem !== 'metric') {
    return { value: String(value), unit };
  }
  const num = typeof value === 'number' ? value : parseFloat(value);
  if (isNaN(num)) return { value: String(value), unit };

  const u = unit.toLowerCase().trim();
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
