import { PIPE_SIZES } from '../constants';

export interface ParsedVoiceTakeOff {
  nominalSize?: string;
  thickness?: number;
  length?: number;
  fittings: Record<string, number>;
  summaryParts: string[];
}

const WORD_NUMS: Record<string, number> = {
  zero: 0, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100,
};

function normalizeSpokenNumbers(raw: string): string {
  let s = raw.toLowerCase().replace(/,/g, ' ');
  // Normalize common spoken fractions
  s = s.replace(/\b(\d+|one|two|three)\s+and\s+a\s+half\b/g, (_, w) => {
    const n = WORD_NUMS[w] ?? parseFloat(w);
    return `${n}.5`;
  });
  s = s.replace(/\b(\d+|one|two|three)\s+and\s+a\s+quarter\b/g, (_, w) => {
    const n = WORD_NUMS[w] ?? parseFloat(w);
    return `${n}.25`;
  });
  s = s.replace(/\bhalf\s+inch\b/g, '0.5 inch');
  s = s.replace(/\bthree\s+quarter(?:s)?\s+inch\b/g, '0.75 inch');
  s = s.replace(/\b1-1\/2\b/g, '1.5');
  s = s.replace(/\b2-1\/2\b/g, '2.5');
  s = s.replace(/\b3-1\/2\b/g, '3.5');
  s = s.replace(/\b1-1\/4\b/g, '1.25');
  s = s.replace(/\b3\/4\b/g, '0.75');
  s = s.replace(/\b1\/2\b/g, '0.5');

  // Replace standalone word numbers (0..20)
  for (const [word, num] of Object.entries(WORD_NUMS)) {
    if (word === 'a' || word === 'an') continue;
    s = s.replace(new RegExp(`\\b${word}\\b`, 'g'), String(num));
  }
  return s;
}

function decimalToNominal(val: number): string | undefined {
  const map: Record<string, string> = {
    '0.5': '1/2',
    '0.75': '3/4',
    '1': '1',
    '1.25': '1-1/4',
    '1.5': '1-1/2',
    '2': '2',
    '2.5': '2-1/2',
    '3': '3',
    '3.5': '3-1/2',
    '4': '4',
    '5': '5',
    '6': '6',
    '8': '8',
    '10': '10',
    '12': '12',
    '14': '14',
    '16': '16',
    '18': '18',
    '20': '20',
    '24': '24',
  };
  const key = String(Number(val.toFixed(2)));
  if (map[key]) return map[key];
  const exact = PIPE_SIZES.find((p) => p.nominal === key);
  return exact?.nominal;
}

/**
 * Parses spoken field take-off dictation into structured pipe size, thickness, length, and fittings.
 * Example: "6 inch, 1.5 thick, 45 feet, four 90s, two tees, one flange pair"
 */
export function parseVoiceTakeOff(transcript: string): ParsedVoiceTakeOff {
  const s = normalizeSpokenNumbers(transcript);
  const fittings: Record<string, number> = {};
  const summaryParts: string[] = [];

  let nominalSize: string | undefined;
  let thickness: number | undefined;
  let length: number | undefined;

  // 1. Thickness: "1.5 thick", "2 inch thick", "thickness 2"
  const thkMatch =
    s.match(/(\d+(?:\.\d+)?)\s*(?:inch|in|")?\s*(?:thick|thickness|wall|insul(?:ation)?)\b/) ||
    s.match(/\b(?:thick|thickness)\s*(?:of|is)?\s*(\d+(?:\.\d+)?)\b/);
  if (thkMatch) {
    const tVal = parseFloat(thkMatch[1]);
    if (tVal >= 0.5 && tVal <= 6) {
      thickness = Math.round(tVal * 2) / 2;
      summaryParts.push(`${thickness}" thick`);
    }
  }

  // 2. Nominal pipe size: first "<num> inch" (excluding the thickness phrase) or "nps <num>"
  const withoutThk = thkMatch ? s.replace(thkMatch[0], ' ') : s;
  const pipeMatch =
    withoutThk.match(/\b(?:nps|pipe|line)?\s*(\d+(?:\.\d+)?)\s*(?:inch|in|")\s*(?:pipe|line|nps)?\b/) ||
    withoutThk.match(/\bnps\s*(\d+(?:\.\d+)?)\b/);
  if (pipeMatch) {
    const nom = decimalToNominal(parseFloat(pipeMatch[1]));
    if (nom) {
      nominalSize = nom;
      summaryParts.push(`${nom}" NPS`);
    }
  }

  // 3. Pipe run length: "45 feet", "120 ft", "length 60"
  const lenMatch =
    s.match(/(\d+(?:\.\d+)?)\s*(?:feet|foot|ft|linear feet|lin ft)\b/) ||
    s.match(/\b(?:length|run)\s*(?:of|is)?\s*(\d+(?:\.\d+)?)\b/);
  if (lenMatch) {
    const lVal = parseFloat(lenMatch[1]);
    if (lVal > 0 && lVal < 50000) {
      length = lVal;
      summaryParts.push(`${lVal} ft`);
    }
  }

  // 4. Fittings counts
  const fittingPatterns: Array<{ id: string; label: string; regex: RegExp }> = [
    { id: '90sr', label: '90° SR', regex: /(\d+)\s*(?:short radius|sr)\s*(?:90s?|elbows?|ells?)\b/g },
    { id: '90lr', label: '90° LR', regex: /(\d+)\s*(?:long radius|lr)?\s*(?:90s?|90 degree|elbows?|ells?)\b/g },
    { id: '45elbow', label: '45° Ell', regex: /(\d+)\s*(?:45s?|45 degree|forty fives?)\b/g },
    { id: 'tee', label: 'Tee', regex: /(\d+)\s*(?:tees?|t fittings?)\b/g },
    { id: 'valve', label: 'Valve', regex: /(\d+)\s*(?:valves?|gates?|globes?)\b/g },
    { id: 'flange', label: 'Flange Pair', regex: /(\d+)\s*(?:flange pairs?|flanges?)\b/g },
    { id: 'endcap2pc', label: '2-PC Cap', regex: /(\d+)\s*(?:2 piece|two piece|split)?\s*(?:end caps?|caps?)\b/g },
    { id: 'endcap1pc', label: '1-PC Cap', regex: /(\d+)\s*(?:1 piece|one piece|blind)\s*(?:end caps?|caps?)\b/g },
  ];

  // Track matched spans so "short radius 90" doesn't also match generic "90"
  let workStr = s;
  for (const fp of fittingPatterns) {
    let total = 0;
    workStr = workStr.replace(fp.regex, (full, qtyStr) => {
      const q = parseInt(qtyStr, 10);
      if (q > 0 && q < 1000) total += q;
      return ' ';
    });
    if (total > 0) {
      fittings[fp.id] = (fittings[fp.id] || 0) + total;
      summaryParts.push(`${total}× ${fp.label}`);
    }
  }

  return { nominalSize, thickness, length, fittings, summaryParts };
}
