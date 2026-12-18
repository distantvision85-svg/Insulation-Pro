/**
 * Zero-dependency ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level L, Versions 1–6).
 * Generates genuine, camera-scannable SVG QR codes for field equipment & blanket tags.
 */

export interface QrMatrix {
  version: number;
  size: number;
  modules: boolean[][];
}

// Capacity & Reed-Solomon block definitions for ECC Level L (Versions 1–6)
// [version, totalCodewords, ecCodewordsPerBlock, numBlocks, alignmentCenters]
const VERSION_SPECS: Array<{
  version: number;
  size: number;
  dataCodewords: number;
  ecPerBlock: number;
  blocks: number;
  align: number[];
}> = [
  { version: 1, size: 21, dataCodewords: 19, ecPerBlock: 7, blocks: 1, align: [] },
  { version: 2, size: 25, dataCodewords: 34, ecPerBlock: 10, blocks: 1, align: [6, 18] },
  { version: 3, size: 29, dataCodewords: 55, ecPerBlock: 15, blocks: 1, align: [6, 22] },
  { version: 4, size: 33, dataCodewords: 80, ecPerBlock: 20, blocks: 1, align: [6, 26] },
  { version: 5, size: 37, dataCodewords: 108, ecPerBlock: 26, blocks: 1, align: [6, 30] },
  { version: 6, size: 41, dataCodewords: 136, ecPerBlock: 18, blocks: 2, align: [6, 34] },
];

// GF(256) log/exp tables with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeRemainder(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGeneratorPoly(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecLen - 1; j++) {
      rem[j] = rem[j + 1];
    }
    rem[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

function encodeDataCodewords(payloadBytes: Uint8Array, dataCodewords: number): Uint8Array {
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Mode indicator: Byte mode (0100)
  pushBits(0b0100, 4);
  // Character count indicator (8 bits for Versions 1–9 in Byte mode)
  pushBits(payloadBytes.length, 8);
  for (let i = 0; i < payloadBytes.length; i++) {
    pushBits(payloadBytes[i], 8);
  }

  const maxBits = dataCodewords * 8;
  // Terminator (up to 4 zero bits)
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);
  // Pad to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  const out = new Uint8Array(dataCodewords);
  const byteCount = bits.length / 8;
  for (let i = 0; i < byteCount; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) {
      b = (b << 1) | bits[i * 8 + j];
    }
    out[i] = b;
  }

  // Alternating pad bytes 0xEC, 0x11
  let padToggle = 0;
  for (let i = byteCount; i < dataCodewords; i++) {
    out[i] = padToggle === 0 ? 0xec : 0x11;
    padToggle ^= 1;
  }
  return out;
}

function buildFinalCodewords(data: Uint8Array, blocks: number, ecPerBlock: number): Uint8Array {
  const blockDataLen = Math.floor(data.length / blocks);
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];

  for (let b = 0; b < blocks; b++) {
    const start = b * blockDataLen;
    const slice = data.subarray(start, start + blockDataLen);
    dataBlocks.push(slice);
    ecBlocks.push(rsComputeRemainder(slice, ecPerBlock));
  }

  const out = new Uint8Array(data.length + blocks * ecPerBlock);
  let pos = 0;
  for (let i = 0; i < blockDataLen; i++) {
    for (let b = 0; b < blocks; b++) {
      out[pos++] = dataBlocks[b][i];
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (let b = 0; b < blocks; b++) {
      out[pos++] = ecBlocks[b][i];
    }
  }
  return out;
}

function computeFormatBits(eccLevelBits: number, maskPattern: number): number {
  const data = (eccLevelBits << 3) | maskPattern;
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= poly << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function maskCondition(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function evaluatePenalty(modules: boolean[][]): number {
  const n = modules.length;
  let penalty = 0;

  // Rule 1: adjacent runs >= 5
  for (let r = 0; r < n; r++) {
    let runColor = modules[r][0];
    let runLen = 1;
    for (let c = 1; c < n; c++) {
      if (modules[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < n; c++) {
    let runColor = modules[0][c];
    let runLen = 1;
    for (let r = 1; r < n; r++) {
      if (modules[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const color = modules[r][c];
      if (
        color === modules[r][c + 1] &&
        color === modules[r + 1][c] &&
        color === modules[r + 1][c + 1]
      ) {
        penalty += 3;
      }
    }
  }

  // Rule 4: dark/light balance
  let dark = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (modules[r][c]) dark++;
    }
  }
  const pct = (dark * 100) / (n * n);
  penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;

  return penalty;
}

export function encodeQrMatrix(text: string): QrMatrix {
  const encoder = new TextEncoder();
  let bytes = encoder.encode(text || 'TAG');
  // Max byte capacity for Version 6-L is 134 bytes (136 codewords minus 2 bytes header)
  if (bytes.length > 134) {
    bytes = bytes.subarray(0, 134);
  }

  const spec =
    VERSION_SPECS.find((v) => bytes.length + 2 <= v.dataCodewords) ||
    VERSION_SPECS[VERSION_SPECS.length - 1];
  const n = spec.size;

  const baseModules: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));
  const isFunc: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));

  const setFunc = (r: number, c: number, val: boolean) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      baseModules[r][c] = val;
      isFunc[r][c] = true;
    }
  };

  // Finder patterns + 1-module white separators
  const drawFinder = (topR: number, leftC: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = topR + dr;
        const c = leftC + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const isCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (isBorder || isCenter));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns (Versions 2–6)
  for (const ar of spec.align) {
    for (const ac of spec.align) {
      if (isFunc[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(ar + dr, ac + dc, dist !== 1);
        }
      }
    }
  }

  // Reserve format info areas & dark module
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      setFunc(8, i, false);
      setFunc(i, 8, false);
    }
  }
  for (let i = n - 8; i < n; i++) {
    setFunc(8, i, false);
    setFunc(i, 8, false);
  }
  setFunc(n - 8, 8, true); // Dark module

  // Encode data + Reed-Solomon ECC
  const dataCodewords = encodeDataCodewords(bytes, spec.dataCodewords);
  const allCodewords = buildFinalCodewords(dataCodewords, spec.blocks, spec.ecPerBlock);

  // Place data bits in upward/downward zigzag
  let bitIdx = 0;
  const totalBits = allCodewords.length * 8;
  let upward = true;
  for (let col = n - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5; // Skip vertical timing column
    for (let step = 0; step < n; step++) {
      const r = upward ? n - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (isFunc[r][c]) continue;
        let bit = false;
        if (bitIdx < totalBits) {
          bit = ((allCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx++;
        }
        baseModules[r][c] = bit;
      }
    }
    upward = !upward;
  }

  const writeFormat = (grid: boolean[][], mask: number) => {
    // ECC Level L = 0b01; ISO/IEC 18004 Fig. 25 places MSB (bit 14) at (8,0) & (n-1,8)
    const fmt = computeFormatBits(0b01, mask);
    const bit = (b: number) => ((fmt >>> b) & 1) === 1;
    // Top-left around finder: row 8 left-to-right (bits 14..7), col 8 bottom-to-top (bits 6..0)
    for (let i = 0; i <= 5; i++) grid[8][i] = bit(14 - i);
    grid[8][7] = bit(8);
    grid[8][8] = bit(7);
    grid[7][8] = bit(6);
    for (let i = 0; i <= 5; i++) grid[5 - i][8] = bit(5 - i);

    // Bottom-left col 8 (bits 14..8) & Top-right row 8 (bits 7..0)
    for (let i = 0; i < 7; i++) grid[n - 1 - i][8] = bit(14 - i);
    for (let i = 0; i < 8; i++) grid[8][n - 8 + i] = bit(7 - i);
    grid[n - 8][8] = true;
  };

  // Pick the lowest-penalty mask (0..7)
  let bestModules: boolean[][] | null = null;
  let bestPenalty = Infinity;

  for (let mask = 0; mask < 8; mask++) {
    const trial = baseModules.map((row, r) =>
      row.map((val, c) => (isFunc[r][c] ? val : maskCondition(mask, r, c) ? !val : val))
    );
    writeFormat(trial, mask);
    const penalty = evaluatePenalty(trial);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestModules = trial;
    }
  }

  return {
    version: spec.version,
    size: n,
    modules: bestModules || baseModules,
  };
}

export function buildQrCodeSvg(payload: string, pixelSize = 72, quietZone = 4): string {
  const { size, modules } = encodeQrMatrix(payload);
  const total = size + quietZone * 2;
  const rects: string[] = [];
  for (let r = 0; r < size; r++) {
    let runStart = -1;
    for (let c = 0; c <= size; c++) {
      const dark = c < size && modules[r][c];
      if (dark && runStart < 0) {
        runStart = c;
      } else if (!dark && runStart >= 0) {
        rects.push(
          `<rect x="${runStart + quietZone}" y="${r + quietZone}" width="${c - runStart}" height="1" fill="#0f172a"/>`
        );
        runStart = -1;
      }
    }
  }
  return `<svg width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect width="${total}" height="${total}" fill="#ffffff"/>${rects.join('')}</svg>`;
}
