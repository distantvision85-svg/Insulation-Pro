import { DrawingPin, ItemWorkStatus } from '../types';

export function clampPct(val: number): number {
  if (!Number.isFinite(val)) return 50;
  return Math.max(2, Math.min(98, Number(val.toFixed(2))));
}

export function nextPinNumber(pins: DrawingPin[]): number {
  if (!pins.length) return 1;
  return Math.max(...pins.map((p) => p.number || 0)) + 1;
}

export function cyclePinStatus(status: ItemWorkStatus): ItemWorkStatus {
  if (status === 'measured') return 'fabricated';
  if (status === 'fabricated') return 'installed';
  return 'measured';
}

export function summarizePinStatuses(pins: DrawingPin[]): {
  total: number;
  measured: number;
  fabricated: number;
  installed: number;
} {
  let measured = 0;
  let fabricated = 0;
  let installed = 0;
  for (const pin of pins) {
    if (pin.status === 'installed') installed += 1;
    else if (pin.status === 'fabricated') fabricated += 1;
    else measured += 1;
  }
  return { total: pins.length, measured, fabricated, installed };
}

export function buildSampleIsometricDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" width="960" height="600">
    <rect width="960" height="600" fill="#ffffff"/>
    <defs>
      <pattern id="isoGrid" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e2e8f0" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="960" height="600" fill="url(#isoGrid)"/>
    <rect x="20" y="20" width="920" height="560" fill="none" stroke="#0f172a" stroke-width="3"/>
    <rect x="640" y="495" width="300" height="85" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
    <text x="655" y="520" font-family="monospace" font-size="14" font-weight="bold" fill="#0f172a">ISO-600-STM-01 • REV B</text>
    <text x="655" y="542" font-family="monospace" font-size="12" fill="#334155">6" HP STEAM HEADER / 4" BRANCH</text>
    <text x="655" y="564" font-family="monospace" font-size="11" fill="#64748b">SPEC: 2" CAL-SIL • .016 ALUM JACKET</text>
    <!-- North Arrow -->
    <g transform="translate(860,75)">
      <line x1="0" y1="30" x2="26" y2="-15" stroke="#0f172a" stroke-width="2.5"/>
      <polygon points="26,-15 15,-8 22,0" fill="#0f172a"/>
      <text x="28" y="-12" font-family="sans-serif" font-size="14" font-weight="bold" fill="#0f172a">N</text>
    </g>
    <!-- Main 6" Steam Header (Isometric 30-deg run) -->
    <polyline points="110,410 340,280 650,280 800,195" fill="none" stroke="#0f172a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- 90-deg Riser & Elbow at Left -->
    <polyline points="110,410 110,515" fill="none" stroke="#0f172a" stroke-width="6" stroke-linecap="round"/>
    <circle cx="110" cy="410" r="10" fill="#ffffff" stroke="#b43200" stroke-width="3"/>
    <text x="58" y="395" font-family="monospace" font-size="13" font-weight="bold" fill="#b43200">90° LR ELL</text>
    <!-- 4" Branch Tee going up -->
    <polyline points="460,280 460,130 620,130" fill="none" stroke="#0369a1" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="460" cy="280" r="9" fill="#ffffff" stroke="#0369a1" stroke-width="3"/>
    <text x="385" y="315" font-family="monospace" font-size="13" font-weight="bold" fill="#0369a1">6"x4" TEE</text>
    <!-- Control Valve FV-201 symbol on Main Header -->
    <polygon points="560,264 590,280 560,296" fill="#f8fafc" stroke="#0f172a" stroke-width="2.5"/>
    <polygon points="620,264 590,280 620,296" fill="#f8fafc" stroke="#0f172a" stroke-width="2.5"/>
    <line x1="590" y1="280" x2="590" y2="238" stroke="#0f172a" stroke-width="2.5"/>
    <rect x="572" y="218" width="36" height="20" rx="4" fill="#fef3c7" stroke="#0f172a" stroke-width="2"/>
    <text x="556" y="208" font-family="monospace" font-size="13" font-weight="bold" fill="#0f172a">FV-201</text>
    <!-- Flange pair on 4" branch -->
    <line x1="525" y1="115" x2="525" y2="145" stroke="#0f172a" stroke-width="3"/>
    <line x1="534" y1="115" x2="534" y2="145" stroke="#0f172a" stroke-width="3"/>
    <text x="495" y="102" font-family="monospace" font-size="12" font-weight="bold" fill="#334155">4" 300# FLG</text>
    <!-- Dimension callouts -->
    <text x="195" y="325" font-family="monospace" font-size="13" font-weight="bold" fill="#0f172a" transform="rotate(-29 195 325)">6" STEAM • 42'-6"</text>
    <text x="475" y="205" font-family="monospace" font-size="12" font-weight="bold" fill="#0369a1">EL +114'-0"</text>
    <text x="705" y="220" font-family="monospace" font-size="12" font-weight="bold" fill="#0f172a">TO TURBINE B-2 →</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
