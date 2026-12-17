import { PIPE_SIZES } from '../constants';
import { getTakeOffSizing } from './fittingSizing';
import { resolveInsulationOuterOD } from './pipingCatalog';
import { formatInchesFraction, IN_TO_M, IN_TO_MM } from './units';

export interface FractionalEvalResult {
  value: number;
  formatted16: string;
  formatted32: string;
  mm: number;
  meters: number;
}

/**
 * Parses a single shop-fraction token such as:
 * "14-7/16", "14 7/16", "7/16", "12.5", "6"
 */
export function parseSingleInchToken(token: string): number | null {
  const s = token.trim().replace(/"/g, '');
  if (!s) return null;

  // Mixed number: 14-7/16 or 14 7/16
  const mixed = s.match(/^(\d+)[-\s]+(\d+)\/(\d+)$/);
  if (mixed) {
    const whole = parseInt(mixed[1], 10);
    const num = parseInt(mixed[2], 10);
    const den = parseInt(mixed[3], 10);
    if (den === 0) return null;
    return whole + num / den;
  }

  // Simple fraction: 7/16
  const frac = s.match(/^(\d+)\/(\d+)$/);
  if (frac) {
    const num = parseInt(frac[1], 10);
    const den = parseInt(frac[2], 10);
    if (den === 0) return null;
    return num / den;
  }

  // Decimal or integer
  if (/^\d+(\.\d+)?$/.test(s)) {
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/**
 * Evaluates a shop tape-measure expression with +, -, *, / and fractional inches.
 * Examples: "14-7/16 + 2-3/8 - 1-1/2", "36 / 4", "12 1/2 * 2"
 */
export function evaluateTapeExpression(expr: string): FractionalEvalResult | null {
  const cleaned = expr.trim().replace(/×/g, '*').replace(/÷/g, '/').replace(/"/g, '');
  if (!cleaned) return null;

  // Tokenize into operands and binary operators (+, -, *, /) without splitting mixed numbers like 14-7/16
  const tokens: string[] = [];
  let buf = '';
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const prev = i > 0 ? cleaned[i - 1] : '';
    const next = i + 1 < cleaned.length ? cleaned[i + 1] : '';

    // '-' is part of a mixed fraction ONLY when immediately between digits and followed eventually by '/' (e.g. 14-7/16)
    const isMixedHyphen =
      ch === '-' &&
      /\d/.test(prev) &&
      /\d/.test(next) &&
      /^\d+\/\d+/.test(cleaned.slice(i + 1));

    // '/' is part of a fraction when surrounded by digits with no spaces (e.g. 7/16)
    const isFractionSlash =
      ch === '/' &&
      /\d/.test(prev) &&
      /\d/.test(next);

    if ((ch === '+' || ch === '-' || ch === '*' || ch === '/') && !isMixedHyphen && !isFractionSlash) {
      if (buf.trim()) {
        tokens.push(buf.trim());
        buf = '';
      }
      // Handle leading unary minus
      if (ch === '-' && (tokens.length === 0 || ['+', '-', '*', '/'].includes(tokens[tokens.length - 1]))) {
        buf = '-';
      } else {
        tokens.push(ch);
      }
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) tokens.push(buf.trim());
  if (tokens.length === 0) return null;

  // Convert operand tokens to numbers
  const values: number[] = [];
  const ops: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (i % 2 === 0) {
      const neg = t.startsWith('-');
      const parsed = parseSingleInchToken(neg ? t.slice(1) : t);
      if (parsed === null) return null;
      values.push(neg ? -parsed : parsed);
    } else {
      if (!['+', '-', '*', '/'].includes(t)) return null;
      ops.push(t);
    }
  }
  if (values.length !== ops.length + 1) return null;

  // Pass 1: * and /
  const addVals: number[] = [values[0]];
  const addOps: string[] = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const rhs = values[i + 1];
    if (op === '*' || op === '/') {
      const lhs = addVals.pop()!;
      if (op === '/' && Math.abs(rhs) < 1e-9) return null;
      addVals.push(op === '*' ? lhs * rhs : lhs / rhs);
    } else {
      addOps.push(op);
      addVals.push(rhs);
    }
  }

  // Pass 2: + and -
  let total = addVals[0];
  for (let i = 0; i < addOps.length; i++) {
    total = addOps[i] === '+' ? total + addVals[i + 1] : total - addVals[i + 1];
  }
  if (!Number.isFinite(total)) return null;

  return {
    value: total,
    formatted16: `${formatInchesFraction(total, 16)}"`,
    formatted32: `${formatInchesFraction(total, 32)}"`,
    mm: total * IN_TO_MM,
    meters: total * IN_TO_M,
  };
}

export interface WrapAroundMatch {
  nominal: string;
  bareOD: number;
  expectedOD: number;
  expectedCirc: number;
  deltaCircIn: number;
  deltaODIn: number;
  jacketSize: string;
  jacketStandard: string;
  isAstmStepped: boolean;
}

export interface WrapAroundLookupResult {
  measuredCirc: number;
  measuredOD: number;
  insulationThickness: number;
  material: 'IPS' | 'Copper';
  matches: WrapAroundMatch[];
}

/**
 * Reverse-identifies bare pipe NPS, ASTM C585 stepped OD, and Jacket Size #
 * from a wrap-around tape circumference measurement.
 */
export function lookupPipeByCircumference(
  circInches: number,
  insulationThickness = 0,
  material: 'IPS' | 'Copper' = 'IPS'
): WrapAroundLookupResult | null {
  if (!Number.isFinite(circInches) || circInches <= 0.5) return null;
  const insul = Math.max(0, Number.isFinite(insulationThickness) ? insulationThickness : 0);
  const measuredOD = circInches / Math.PI;

  const matches: WrapAroundMatch[] = [];
  for (const size of PIPE_SIZES) {
    const bareOD = material === 'Copper' ? (size.cts > 0 ? size.cts : size.ips) : size.ips;
    if (!bareOD || bareOD <= 0) continue;

    const odInfo = insul > 0
      ? resolveInsulationOuterOD(size.nominal, bareOD, insul, 1, 'Mineral Wool', true)
      : { outerOD: bareOD, isAstmStepped: false };

    const expectedOD = odInfo.outerOD;
    const expectedCirc = expectedOD * Math.PI;
    const sizing = getTakeOffSizing(size.nominal, Math.max(0.5, insul), 1, 'Aluminum 0.016');

    matches.push({
      nominal: size.nominal,
      bareOD,
      expectedOD,
      expectedCirc,
      deltaCircIn: circInches - expectedCirc,
      deltaODIn: measuredOD - expectedOD,
      jacketSize: insul > 0 ? sizing.jacketSize : `${size.nominal}" Bare`,
      jacketStandard: insul > 0 ? sizing.jacketStandard : material,
      isAstmStepped: odInfo.isAstmStepped,
    });
  }

  matches.sort((a, b) => Math.abs(a.deltaODIn) - Math.abs(b.deltaODIn));

  return {
    measuredCirc: circInches,
    measuredOD,
    insulationThickness: insul,
    material,
    matches: matches.slice(0, 4),
  };
}
