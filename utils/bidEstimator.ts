import { Project, ProjectBidConfig, SavedItem } from '../types';
import { ProjectBomSummary } from './projectBom';

export const DEFAULT_BID_CONFIG: ProjectBidConfig = {
  laborRate: 75,
  crewSize: 2,
  hoursPerShift: 8,
  accessFactor: 1.0,
  accessLabel: 'Ground / Grade',
  shiftFactor: 1.0,
  shiftLabel: 'Standard Day',
  insulationUnitCostPerLf: 8.5,
  jacketingUnitCostPerSqFt: 4.25,
  fittingUnitCost: 38.0,
  consumablesPct: 8,
  wastePct: 10,
  overheadPct: 12,
  profitPct: 15,
  taxPct: 0,
};

export const ACCESS_MULTIPLIER_PRESETS = [
  { label: 'Ground / Grade', short: 'Grade 1.0×', factor: 1.0 },
  { label: 'Ladder / Lift (10–20’)', short: 'Lift 1.2×', factor: 1.2 },
  { label: 'Scaffold / Rack (20’+)', short: 'Rack 1.4×', factor: 1.4 },
  { label: 'Confined / Congested', short: 'Tight 1.6×', factor: 1.6 },
] as const;

export const SHIFT_MULTIPLIER_PRESETS = [
  { label: 'Standard Day', short: 'Std 1.0×', factor: 1.0 },
  { label: 'Winter / Outdoor', short: 'Cold 1.2×', factor: 1.2 },
  { label: 'Turnaround / Shutdown', short: 'TAR 1.25×', factor: 1.25 },
  { label: 'Night / Overtime', short: 'OT 1.35×', factor: 1.35 },
] as const;

export interface BidLineBreakdown {
  straightPipeLf: number;
  straightPipeMh: number;
  fittingCount: number;
  fittingMh: number;
  layoutCount: number;
  layoutMh: number;
  baseManHours: number;
  adjustedManHours: number;
  crewDays: number;
  insulationMaterialCost: number;
  jacketingMaterialCost: number;
  fittingMaterialCost: number;
  consumablesCost: number;
  materialSubtotal: number;
  laborCost: number;
  directCost: number;
  overheadCost: number;
  profitCost: number;
  taxCost: number;
  grandTotal: number;
  blendedRatePerLf: number;
}

/**
 * Parse nominal pipe size string (e.g. '6"', '2-1/2"', '12', '1/2"') into inches.
 */
export function parseNominalInches(nominal?: string): number {
  if (!nominal) return 4;
  const cleaned = nominal.replace(/["'”″]/g, '').trim();
  const mixed = cleaned.match(/^(\d+)\s*[- ]\s*(\d+)\/(\d+)$/);
  if (mixed) {
    return parseInt(mixed[1], 10) + parseInt(mixed[2], 10) / parseInt(mixed[3], 10);
  }
  const frac = cleaned.match(/^(\d+)\/(\d+)$/);
  if (frac) {
    return parseInt(frac[1], 10) / parseInt(frac[2], 10);
  }
  const num = parseFloat(cleaned);
  return Number.isFinite(num) && num > 0 ? num : 4;
}

/**
 * Trade base man-hours per linear foot (insulation + metal jacketing) by NPS tier.
 */
export function getStraightPipeMhPerLf(npsInches: number, layerCount = 1): number {
  let base = 0.22;
  if (npsInches <= 2) base = 0.18;
  else if (npsInches <= 4) base = 0.24;
  else if (npsInches <= 8) base = 0.34;
  else if (npsInches <= 14) base = 0.46;
  else base = 0.62;

  const layers = Math.max(1, Math.min(3, Math.round(layerCount || 1)));
  const layerMult = layers === 1 ? 1.0 : layers === 2 ? 1.55 : 2.1;
  return base * layerMult;
}

/**
 * Trade base man-hours per fitting (elbow, tee, valve, flange, etc.) by NPS tier.
 */
export function getFittingMhPerUnit(npsInches: number, layerCount = 1): number {
  let base = 0.75;
  if (npsInches <= 2) base = 0.55;
  else if (npsInches <= 4) base = 0.85;
  else if (npsInches <= 8) base = 1.35;
  else if (npsInches <= 14) base = 2.1;
  else base = 3.0;

  const layers = Math.max(1, Math.min(3, Math.round(layerCount || 1)));
  const layerMult = layers === 1 ? 1.0 : layers === 2 ? 1.45 : 1.9;
  return base * layerMult;
}

function sumFittingsRecord(fittings?: Record<string, number>): number {
  if (!fittings || typeof fittings !== 'object') return 0;
  return Object.values(fittings).reduce((acc, v) => acc + (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0), 0);
}

export function calculateProjectBid(
  items: SavedItem[],
  bomSummary: ProjectBomSummary | null | undefined,
  rawConfig?: Partial<ProjectBidConfig>
): BidLineBreakdown {
  const cfg: ProjectBidConfig = { ...DEFAULT_BID_CONFIG, ...(rawConfig || {}) };

  let straightPipeLf = 0;
  let straightPipeMh = 0;
  let fittingCount = 0;
  let fittingMh = 0;
  let layoutCount = 0;
  let layoutMh = 0;

  for (const item of items) {
    if (item.type === 'insulation') {
      const params = item.parameters || {};
      const lf = Math.max(0, Number(params.length) || 0);
      const nps = parseNominalInches(params.nominalSize);
      const layers = Number(params.layerCount) || 1;
      const fits = sumFittingsRecord(params.fittings);

      straightPipeLf += lf;
      straightPipeMh += lf * getStraightPipeMhPerLf(nps, layers);
      fittingCount += fits;
      fittingMh += fits * getFittingMhPerUnit(nps, layers);
    } else if (item.type === 'layout') {
      layoutCount += 1;
      // Average shop fabrication + field fitment for custom sheet-metal layout pattern
      layoutMh += 1.75;
    }
  }

  const baseManHours = straightPipeMh + fittingMh + layoutMh;
  const combinedFactor = Math.max(0.5, cfg.accessFactor) * Math.max(0.5, cfg.shiftFactor);
  const adjustedManHours = baseManHours * combinedFactor;
  const crewDailyCapacity = Math.max(1, cfg.crewSize) * Math.max(1, cfg.hoursPerShift);
  const crewDays = adjustedManHours / crewDailyCapacity;

  const wasteMult = 1 + Math.max(0, cfg.wastePct) / 100;
  const totalSqFt = bomSummary?.totalSqFt ?? straightPipeLf * 2.2;

  const insulationMaterialCost = straightPipeLf * Math.max(0, cfg.insulationUnitCostPerLf) * wasteMult;
  const jacketingMaterialCost = totalSqFt * Math.max(0, cfg.jacketingUnitCostPerSqFt);
  const fittingMaterialCost = (fittingCount + layoutCount) * Math.max(0, cfg.fittingUnitCost);
  const baseMaterialCost = insulationMaterialCost + jacketingMaterialCost + fittingMaterialCost;
  const consumablesCost = baseMaterialCost * (Math.max(0, cfg.consumablesPct) / 100);
  const materialSubtotal = baseMaterialCost + consumablesCost;

  const laborCost = adjustedManHours * Math.max(0, cfg.laborRate);
  const directCost = materialSubtotal + laborCost;
  const overheadCost = directCost * (Math.max(0, cfg.overheadPct) / 100);
  const profitCost = (directCost + overheadCost) * (Math.max(0, cfg.profitPct) / 100);
  const taxCost = materialSubtotal * (Math.max(0, cfg.taxPct) / 100);
  const grandTotal = directCost + overheadCost + profitCost + taxCost;
  const blendedRatePerLf = straightPipeLf > 0 ? grandTotal / straightPipeLf : 0;

  return {
    straightPipeLf,
    straightPipeMh,
    fittingCount,
    fittingMh,
    layoutCount,
    layoutMh,
    baseManHours,
    adjustedManHours,
    crewDays,
    insulationMaterialCost,
    jacketingMaterialCost,
    fittingMaterialCost,
    consumablesCost,
    materialSubtotal,
    laborCost,
    directCost,
    overheadCost,
    profitCost,
    taxCost,
    grandTotal,
    blendedRatePerLf,
  };
}

export function buildBidCsv(project: Project, cfg: ProjectBidConfig, bid: BidLineBreakdown): string {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const rows: Array<[string, string, string]> = [
    ['Project', project.name, project.client || ''],
    ['Access Multiplier', cfg.accessLabel, `${cfg.accessFactor.toFixed(2)}x`],
    ['Shift Multiplier', cfg.shiftLabel, `${cfg.shiftFactor.toFixed(2)}x`],
    ['Straight Pipe (LF / Base MH)', `${bid.straightPipeLf.toFixed(1)} LF`, `${bid.straightPipeMh.toFixed(1)} MH`],
    ['Fittings (Count / Base MH)', `${bid.fittingCount} ea`, `${bid.fittingMh.toFixed(1)} MH`],
    ['Layout Patterns (Count / Base MH)', `${bid.layoutCount} ea`, `${bid.layoutMh.toFixed(1)} MH`],
    ['Adjusted Total Man-Hours', `${cfg.crewSize} crew @ ${cfg.hoursPerShift}h/day`, `${bid.adjustedManHours.toFixed(1)} MH (${bid.crewDays.toFixed(1)} crew-days)`],
    ['Insulation Material', `$${cfg.insulationUnitCostPerLf.toFixed(2)}/LF + ${cfg.wastePct}% waste`, `$${bid.insulationMaterialCost.toFixed(2)}`],
    ['Metal Jacketing Material', `$${cfg.jacketingUnitCostPerSqFt.toFixed(2)}/sqft`, `$${bid.jacketingMaterialCost.toFixed(2)}`],
    ['Fittings & Layout Material', `$${cfg.fittingUnitCost.toFixed(2)}/ea`, `$${bid.fittingMaterialCost.toFixed(2)}`],
    ['Consumables (Bands/Screws/Caulk)', `${cfg.consumablesPct}% of material`, `$${bid.consumablesCost.toFixed(2)}`],
    ['Labor Cost', `$${cfg.laborRate.toFixed(2)}/hr`, `$${bid.laborCost.toFixed(2)}`],
    ['Overhead', `${cfg.overheadPct}%`, `$${bid.overheadCost.toFixed(2)}`],
    ['Profit', `${cfg.profitPct}%`, `$${bid.profitCost.toFixed(2)}`],
    ['Material Tax', `${cfg.taxPct}%`, `$${bid.taxCost.toFixed(2)}`],
    ['GRAND BID TOTAL', bid.blendedRatePerLf > 0 ? `$${bid.blendedRatePerLf.toFixed(2)}/LF blended` : '—', `$${bid.grandTotal.toFixed(2)}`],
  ];
  return ['Line Item,Basis,Value', ...rows.map(r => r.map(esc).join(','))].join('\n');
}

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildBidProposalHtml(project: Project, cfg: ProjectBidConfig, bid: BidLineBreakdown): string {
  const fmtMoney = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Bid Proposal — ${escapeHtml(project.name)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color:#0f172a; margin:24px; }
  .hdr { display:flex; justify-content:space-between; border-bottom:2px solid #0f172a; padding-bottom:12px; margin-bottom:18px; }
  .kpis { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin-bottom:18px; }
  .kpi { border:1px solid #cbd5e1; border-radius:8px; padding:10px; }
  .kpi .l { font-size:11px; text-transform:uppercase; color:#475569; font-weight:700; }
  .kpi .v { font-size:18px; font-weight:800; margin-top:2px; }
  table { width:100%; border-collapse:collapse; font-size:13px; margin-bottom:16px; }
  th, td { border:1px solid #cbd5e1; padding:8px; }
  th { background:#f1f5f9; text-align:left; font-size:11px; text-transform:uppercase; }
  .num { text-align:right; font-variant-numeric:tabular-nums; }
  .total-row td { font-weight:800; background:#ecfdf5; color:#065f46; font-size:15px; }
  @media print { body { margin:10mm; } }
</style>
</head>
<body>
  <div class="hdr">
    <div>
      <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#c2410c;">Insulation Pro • Mechanical Insulation Bid Proposal</div>
      <h1 style="margin:4px 0 0;font-size:20px;">${escapeHtml(project.name)}</h1>
    </div>
    <div style="text-align:right;font-size:13px;color:#334155;">
      <div><strong>Client:</strong> ${escapeHtml(project.client || '—')}</div>
      <div><strong>Location:</strong> ${escapeHtml(project.location || '—')}</div>
      <div><strong>Date:</strong> ${new Date().toLocaleDateString()}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="l">Grand Bid Total</div><div class="v" style="color:#047857;">${fmtMoney(bid.grandTotal)}</div></div>
    <div class="kpi"><div class="l">Est. Man-Hours</div><div class="v">${bid.adjustedManHours.toFixed(1)} hrs</div></div>
    <div class="kpi"><div class="l">Crew Schedule</div><div class="v">${bid.crewDays.toFixed(1)} days</div></div>
    <div class="kpi"><div class="l">Blended Rate</div><div class="v">${bid.blendedRatePerLf > 0 ? `${fmtMoney(bid.blendedRatePerLf)}/LF` : '—'}</div></div>
  </div>

  <table>
    <thead><tr><th>Cost Category</th><th>Scope / Basis</th><th class="num">Amount</th></tr></thead>
    <tbody>
      <tr><td>Straight Pipe Insulation</td><td>${bid.straightPipeLf.toFixed(1)} LF @ $${cfg.insulationUnitCostPerLf.toFixed(2)}/LF (+${cfg.wastePct}% waste)</td><td class="num">${fmtMoney(bid.insulationMaterialCost)}</td></tr>
      <tr><td>Metal Jacketing</td><td>$${cfg.jacketingUnitCostPerSqFt.toFixed(2)}/sq.ft</td><td class="num">${fmtMoney(bid.jacketingMaterialCost)}</td></tr>
      <tr><td>Fittings &amp; Shop Patterns</td><td>${bid.fittingCount} fittings + ${bid.layoutCount} layouts @ $${cfg.fittingUnitCost.toFixed(2)}/ea</td><td class="num">${fmtMoney(bid.fittingMaterialCost)}</td></tr>
      <tr><td>Consumables &amp; Accessories</td><td>${cfg.consumablesPct}% of material (bands, screws, caulk, mastic)</td><td class="num">${fmtMoney(bid.consumablesCost)}</td></tr>
      <tr><td>Field &amp; Shop Labor</td><td>${bid.adjustedManHours.toFixed(1)} MH @ $${cfg.laborRate.toFixed(2)}/hr (${escapeHtml(cfg.accessLabel)} ${cfg.accessFactor}× • ${escapeHtml(cfg.shiftLabel)} ${cfg.shiftFactor}×)</td><td class="num">${fmtMoney(bid.laborCost)}</td></tr>
      <tr><td>Overhead</td><td>${cfg.overheadPct}% of direct cost</td><td class="num">${fmtMoney(bid.overheadCost)}</td></tr>
      <tr><td>Profit Margin</td><td>${cfg.profitPct}%</td><td class="num">${fmtMoney(bid.profitCost)}</td></tr>
      ${cfg.taxPct > 0 ? `<tr><td>Sales Tax (Materials)</td><td>${cfg.taxPct}%</td><td class="num">${fmtMoney(bid.taxCost)}</td></tr>` : ''}
      <tr class="total-row"><td colspan="2">GRAND BID TOTAL (${cfg.crewSize}-Person Crew • ${bid.crewDays.toFixed(1)} Crew-Days)</td><td class="num">${fmtMoney(bid.grandTotal)}</td></tr>
    </tbody>
  </table>
</body>
</html>`;
}
