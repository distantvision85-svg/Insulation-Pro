import { InsulationData, LayoutParams, Project } from '../types';
import { getTakeOffSizing } from './fittingSizing';

export interface BomJacketLine {
  key: string;
  jacketSize: string;
  jacketStandard: string;
  jacketType: string;
  rollWidth: number;
  pipeFt: number;
  rollLinFt: number;
  sheets: number;
  sqFt: number;
}

export interface BomFittingLine {
  key: string;
  fittingId: string;
  label: string;
  sizeNumber: string;
  standard: string;
  qty: number;
}

export interface ProjectBomSummary {
  totalSqFt: number;
  totalRollFt: number;
  totalSheets: number;
  totalPipeFt: number;
  totalFittings: number;
  totalBandFt: number;
  totalWingSeals: number;
  totalScrews: number;
  itemCount: number;
  jacketLines: BomJacketLine[];
  fittingLines: BomFittingLine[];
}

export function buildAutoTakeOffName(data: InsulationData, totalFittings: number): string {
  const thk = data.layerCount > 1 ? `${data.thickness}"×${data.layerCount}L` : `${data.thickness}"`;
  const parts = [`${data.nominalSize}" × ${thk}`];
  if (data.length > 0) parts.push(`${data.length} ft`);
  if (totalFittings > 0) parts.push(`${totalFittings} fit`);
  return parts.join(' • ');
}

export function buildAutoLayoutName(params: LayoutParams, moduleLabel?: string): string {
  const label = moduleLabel || params.type.toUpperCase();
  const nps = params.nominal || params.mainNominal;
  if (nps) return `${nps}" ${label}`;
  if (params.mainDiameter) return `${params.mainDiameter.toFixed(2)}" ${label}`;
  return label;
}

export function computeProjectBom(project: Project): ProjectBomSummary {
  let totalSqFt = 0;
  let totalRollFt = 0;
  let totalSheets = 0;
  let totalPipeFt = 0;
  let totalFittings = 0;
  let totalBandFt = 0;
  let totalWingSeals = 0;
  let totalScrews = 0;

  const jacketMap = new Map<string, BomJacketLine>();
  const fittingMap = new Map<string, BomFittingLine>();

  for (const item of project.items) {
    const areaRes = item.results.find(r => r.label === 'Net Surface Area' || r.label === 'Total Area');
    const rollRes = item.results.find(r => r.label === 'Roll Lin. Ft' || r.label.includes('Roll Lin'));
    const sheetsRes = item.results.find(r => r.label.includes('Sheets'));
    const bandRes = item.results.find(r => r.label === 'Banding Stock');
    const sealsRes = item.results.find(r => r.label === 'Wing Seals');
    const screwsRes = item.results.find(r => r.label === 'Sheet Metal Screws');
    if (bandRes) totalBandFt += parseFloat(String(bandRes.value)) || 0;
    if (sealsRes) totalWingSeals += parseFloat(String(sealsRes.value)) || 0;
    if (screwsRes) totalScrews += parseFloat(String(screwsRes.value)) || 0;

    const itemSqFt = areaRes ? parseFloat(String(areaRes.value)) || 0 : 0;
    const itemRollFt = rollRes ? parseFloat(String(rollRes.value)) || 0 : 0;
    const itemSheets = sheetsRes ? parseFloat(String(sheetsRes.value)) || 0 : 0;

    totalSqFt += itemSqFt;
    totalRollFt += itemRollFt;
    totalSheets += itemSheets;

    if (item.type === 'insulation' && item.parameters) {
      const p = item.parameters as Partial<InsulationData>;
      const nominal = p.nominalSize || '6';
      const thickness = p.thickness ?? 1.5;
      const layerCount = p.layerCount ?? 1;
      const jacketType = p.jacketType || 'Aluminum (Smooth)';
      const rollWidth = p.rollWidth || 36;
      const pipeFt = p.length ?? 0;
      totalPipeFt += pipeFt;

      const sizing = getTakeOffSizing(nominal, thickness, layerCount, jacketType);

      if (pipeFt > 0 || itemRollFt > 0 || itemSqFt > 0) {
        const jKey = `${sizing.jacketSize}|${sizing.jacketStandard}|${jacketType}|${rollWidth}`;
        const existing = jacketMap.get(jKey);
        if (existing) {
          existing.pipeFt += pipeFt;
          existing.rollLinFt += itemRollFt;
          existing.sheets += itemSheets;
          existing.sqFt += itemSqFt;
        } else {
          jacketMap.set(jKey, {
            key: jKey,
            jacketSize: sizing.jacketSize,
            jacketStandard: sizing.jacketStandard,
            jacketType,
            rollWidth,
            pipeFt,
            rollLinFt: itemRollFt,
            sheets: itemSheets,
            sqFt: itemSqFt,
          });
        }
      }

      const fittings = p.fittings || {};
      for (const fit of sizing.fittings) {
        const qty = fittings[fit.id] || 0;
        if (qty <= 0) continue;
        totalFittings += qty;
        const fKey = `${fit.id}|${fit.sizeNumber}|${fit.standard}`;
        const existingFit = fittingMap.get(fKey);
        if (existingFit) {
          existingFit.qty += qty;
        } else {
          fittingMap.set(fKey, {
            key: fKey,
            fittingId: fit.id,
            label: fit.label,
            sizeNumber: fit.sizeNumber,
            standard: fit.standard,
            qty,
          });
        }
      }
    }
  }

  const parseSizeNum = (s: string) => {
    const m = s.match(/\d+/);
    return m ? parseInt(m[0], 10) : 9999;
  };

  const jacketLines = Array.from(jacketMap.values()).sort(
    (a, b) => parseSizeNum(a.jacketSize) - parseSizeNum(b.jacketSize)
  );
  const fittingLines = Array.from(fittingMap.values()).sort((a, b) => {
    if (a.label !== b.label) return a.label.localeCompare(b.label);
    return parseSizeNum(a.sizeNumber) - parseSizeNum(b.sizeNumber);
  });

  return {
    totalSqFt,
    totalRollFt,
    totalSheets,
    totalPipeFt,
    totalFittings,
    totalBandFt,
    totalWingSeals,
    totalScrews,
    itemCount: project.items.length,
    jacketLines,
    fittingLines,
  };
}

export function buildProjectBomCsv(project: Project): string {
  const bom = computeProjectBom(project);
  const rows: string[][] = [
    ['Project', project.name],
    ['Client', project.client],
    ['Exported', new Date().toISOString()],
    ['Total Surface Area (sq ft)', bom.totalSqFt.toFixed(2)],
    ['Total Roll Stock (lin ft)', bom.totalRollFt.toFixed(1)],
    ['Total Counted Fittings (pcs)', String(bom.totalFittings)],
    ['Total Banding Stock (ft)', bom.totalBandFt.toFixed(1)],
    ['Total Wing Seals (pcs)', String(Math.round(bom.totalWingSeals))],
    ['Total #8x1/2 Screws (pcs)', String(Math.round(bom.totalScrews))],
    [],
    ['CONSOLIDATED JACKET ORDER BY SIZE #'],
    ['Jacket Size #', 'Standard', 'Jacket Material', 'Roll Width (in)', 'Pipe Run (ft)', 'Roll Lin Ft', '3-ft Sheets', 'Surface Area (sq ft)'],
    ...bom.jacketLines.map(j => [
      j.jacketSize,
      j.jacketStandard,
      j.jacketType,
      String(j.rollWidth),
      j.pipeFt.toFixed(1),
      j.rollLinFt.toFixed(1),
      String(Math.round(j.sheets)),
      j.sqFt.toFixed(2),
    ]),
    [],
    ['CONSOLIDATED FITTING ORDER BY SIZE #'],
    ['Fitting', 'Size #', 'Chart / Standard', 'Qty (pcs)'],
    ...bom.fittingLines.map(f => [f.label, f.sizeNumber, f.standard, String(f.qty)]),
    [],
    ['INDIVIDUAL SAVED ITEMS'],
    ['Item Name', 'Type', 'Date', 'Primary Metric', 'All Results'],
  ];

  for (const item of project.items) {
    const primary = item.results.find(
      r => r.label === 'Net Surface Area' || r.label === 'Total Area' || r.label.includes('Stretchout')
    )?.value ?? '';
    const summary = item.results.map(r => `${r.label}: ${r.value} ${r.unit}`).join(' | ');
    rows.push([
      item.name,
      item.type,
      new Date(item.timestamp).toLocaleDateString(),
      String(primary),
      summary,
    ]);
  }

  return rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
}
