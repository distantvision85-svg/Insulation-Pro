import { InsulationData, LayoutParams, Project } from '../types';
import { reconcileManifestAgainstBom } from './materialManifest';
import { computeProjectCutNesting } from './sheetNesting';
import { getTakeOffSizing } from './fittingSizing';
import {
  calculateValveBoxSpec,
  CatalogComponentType,
  DataPlateRecord,
  PressureClass,
  resolveBodyMaterialRating,
} from './pipingCatalog';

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
  layerNote?: string;
}

export interface BomFittingLine {
  key: string;
  fittingId: string;
  label: string;
  sizeNumber: string;
  standard: string;
  qty: number;
}

export interface BlanketScheduleRow {
  itemId: string;
  tag: string;
  nominal: string;
  pressureClass: PressureClass;
  componentLabel: string;
  manufacturer: string;
  bodyMaterial: string;
  boxOD: number;
  boxLength: number;
  bonnetHeight: number;
  stemCutoutDiameter: number;
  blanketSqFt: number;
  dRingStraps: number;
  insulationThickness: number;
  recommendedInsulation: string;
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
  totalBlanketSqFt: number;
  totalBlanketStraps: number;
  itemCount: number;
  jacketLines: BomJacketLine[];
  fittingLines: BomFittingLine[];
  blanketSchedule: BlanketScheduleRow[];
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

  let totalBlanketSqFt = 0;
  let totalBlanketStraps = 0;
  const jacketMap = new Map<string, BomJacketLine>();
  const fittingMap = new Map<string, BomFittingLine>();
  const blanketSchedule: BlanketScheduleRow[] = [];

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
      const innerSizing = layerCount > 1 ? getTakeOffSizing(nominal, thickness, 1, jacketType) : null;

      if (pipeFt > 0 || itemRollFt > 0 || itemSqFt > 0) {
        if (innerSizing && layerCount > 1) {
          // Record Inner Layer insulation sizing line (0 jacket sheets, pipeFt for inner shell order)
          const innerKey = `${innerSizing.jacketSize}|${innerSizing.jacketStandard}|Inner Layer|${rollWidth}`;
          const exInner = jacketMap.get(innerKey);
          if (exInner) {
            exInner.pipeFt += pipeFt;
          } else {
            jacketMap.set(innerKey, {
              key: innerKey,
              jacketSize: innerSizing.jacketSize,
              jacketStandard: `${innerSizing.jacketStandard} (Inner)`,
              jacketType: `${jacketType} — Layer 1`,
              rollWidth,
              pipeFt,
              rollLinFt: 0,
              sheets: 0,
              sqFt: 0,
              layerNote: `Inner Layer (${thickness}" on ${nominal}")`,
            });
          }
        }
        const jKey = `${sizing.jacketSize}|${sizing.jacketStandard}|${jacketType}|${rollWidth}|${layerCount > 1 ? 'outer' : 'single'}`;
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
            jacketStandard: layerCount > 1 ? `${sizing.jacketStandard} (Outer Stepped)` : sizing.jacketStandard,
            jacketType,
            rollWidth,
            pipeFt,
            rollLinFt: itemRollFt,
            sheets: itemSheets,
            sqFt: itemSqFt,
            layerNote: layerCount > 1 ? `Outer Stepped (${thickness * layerCount}" total)` : undefined,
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
    } else if (item.type === 'layout' && item.parameters?.type === 'valve-box') {
      const p = item.parameters as any;
      const plate: Partial<DataPlateRecord> = p.plateRecord || {};
      const nominal = p.nominal || plate.nominal || '6';
      const pressureClass: PressureClass =
        p.pressureClass === 300 || p.pressureClass === 600 ? p.pressureClass : 150;
      const componentType: CatalogComponentType = p.componentType || plate.componentType || 'gate';
      const insul = Math.max(0.5, Number(p.insulationThickness ?? p.thickness ?? 1.5));
      const spec = calculateValveBoxSpec({
        nominal,
        pressureClass,
        componentType,
        insulationThickness: insul,
        boltPullClearance: p.boltPullClearance,
        manufacturer: p.manufacturer || plate.manufacturer,
        bonnetHeightOverride: p.bonnetHeight,
      });
      const matRating = resolveBodyMaterialRating(plate.bodyMaterial, pressureClass);
      const tag = plate.tag || item.name.split('•')[0].trim() || `TAG-${blanketSchedule.length + 1}`;
      totalBlanketSqFt += spec.totalBlanketAreaSqFt;
      totalBlanketStraps += spec.dRingStraps;
      blanketSchedule.push({
        itemId: item.id,
        tag,
        nominal: spec.nominal,
        pressureClass: spec.pressureClass,
        componentLabel: spec.componentLabel,
        manufacturer: plate.manufacturer || p.manufacturer || 'ASME Standard',
        bodyMaterial: matRating.code,
        boxOD: spec.boxOD,
        boxLength: spec.boxLength,
        bonnetHeight: spec.bonnetHeight,
        stemCutoutDiameter: spec.stemCutoutDiameter,
        blanketSqFt: spec.totalBlanketAreaSqFt,
        dRingStraps: spec.dRingStraps,
        insulationThickness: insul,
        recommendedInsulation: matRating.recommendedInsulation,
      });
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
    totalBlanketSqFt,
    totalBlanketStraps,
    itemCount: project.items.length,
    jacketLines,
    fittingLines,
    blanketSchedule,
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
    ...(bom.blanketSchedule.length > 0
      ? [
          ['REMOVABLE BLANKET TAG SCHEDULE'],
          ['Tag #', 'NPS', 'Class', 'Component', 'Manufacturer', 'Body Mat', 'Insul (in)', 'Box OD (in)', 'Box Length (in)', 'Bonnet H (in)', 'Stem Cutout Ø (in)', 'Blanket Area (sq ft)', 'D-Ring Straps', 'Rec. Insulation'],
          ...bom.blanketSchedule.map(b => [
            b.tag,
            `${b.nominal}"`,
            `${b.pressureClass}#`,
            b.componentLabel,
            b.manufacturer,
            b.bodyMaterial,
            b.insulationThickness.toFixed(1),
            b.boxOD.toFixed(2),
            b.boxLength.toFixed(2),
            b.bonnetHeight > 0 ? b.bonnetHeight.toFixed(2) : 'N/A',
            b.stemCutoutDiameter > 0 ? b.stemCutoutDiameter.toFixed(2) : 'None',
            b.blanketSqFt.toFixed(2),
            String(b.dRingStraps),
            b.recommendedInsulation,
          ]),
          [],
        ]
      : []),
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

export function buildBlanketScheduleCsv(project: Project): string {
  const bom = computeProjectBom(project);
  const rows: string[][] = [
    ['BLANKET FABRICATION & SEWING TAG SCHEDULE'],
    ['Project', project.name],
    ['Client', project.client],
    ['Exported', new Date().toISOString()],
    ['Total Blankets', String(bom.blanketSchedule.length)],
    ['Total Blanket Area (sq ft)', bom.totalBlanketSqFt.toFixed(2)],
    ['Total D-Ring / Lace Straps', String(bom.totalBlanketStraps)],
    [],
    ['Tag #', 'NPS', 'Class', 'Component', 'Manufacturer', 'Body Material', 'Insul (in)', 'Box OD (in)', 'Box Length (in)', 'Bonnet H (in)', 'Stem Cutout Ø (in)', 'Blanket Area (sq ft)', 'D-Ring Straps', 'Rec. Insulation'],
    ...bom.blanketSchedule.map(b => [
      b.tag,
      `${b.nominal}"`,
      `${b.pressureClass}#`,
      b.componentLabel,
      b.manufacturer,
      b.bodyMaterial,
      b.insulationThickness.toFixed(1),
      b.boxOD.toFixed(2),
      b.boxLength.toFixed(2),
      b.bonnetHeight > 0 ? b.bonnetHeight.toFixed(2) : 'N/A',
      b.stemCutoutDiameter > 0 ? b.stemCutoutDiameter.toFixed(2) : 'None',
      b.blanketSqFt.toFixed(2),
      String(b.dRingStraps),
      b.recommendedInsulation,
    ]),
  ];
  return rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
}

export function buildSupplyHouseOrderText(project: Project, summary?: ProjectBomSummary): string {
  const bom = summary || computeProjectBom(project);
  const lines: string[] = [
    `INSULATION PRO — SUPPLY-HOUSE MATERIAL ORDER`,
    `Project: ${project.name}`,
  ];
  if (project.client || project.location) {
    lines.push(`Client / Site: ${[project.client, project.location].filter(Boolean).join(' • ')}`);
  }
  lines.push(`Total Logged Items: ${bom.itemCount} | Net Area: ${bom.totalSqFt.toFixed(1)} sq ft`);

  if (bom.jacketLines.length > 0) {
    lines.push('', 'STRAIGHT PIPE JACKETING:');
    for (const j of bom.jacketLines) {
      const rolls = (j.rollLinFt / 100).toFixed(2);
      lines.push(`• Size ${j.jacketSize} (${j.jacketType}, ${j.rollWidth}" roll): ${j.rollLinFt.toFixed(1)} lin ft (${rolls} rolls / ${j.sheets} sheets)`);
    }
  }

  if (bom.fittingLines.length > 0) {
    lines.push('', 'PREFAB FITTING COVERS:');
    for (const f of bom.fittingLines) {
      lines.push(`• ${f.qty}× ${f.label} — Size ${f.sizeNumber} (${f.standard})`);
    }
  }

  if (bom.totalBandFt > 0 || bom.totalWingSeals > 0 || bom.totalScrews > 0) {
    lines.push('', 'FASTENING & BANDING HARDWARE:');
    if (bom.totalBandFt > 0) lines.push(`• SS Banding Stock: ${bom.totalBandFt.toFixed(0)} lin ft`);
    if (bom.totalWingSeals > 0) lines.push(`• Wing Seals: ${bom.totalWingSeals} pcs`);
    if (bom.totalScrews > 0) lines.push(`• Sheet Metal Screws: ${bom.totalScrews} pcs`);
  }

  if (bom.blanketSchedule.length > 0) {
    lines.push('', `REMOVABLE INSULATION BLANKETS (${bom.blanketSchedule.length} pcs — ${bom.totalBlanketSqFt.toFixed(1)} sq ft total):`);
    for (const b of bom.blanketSchedule) {
      lines.push(`• ${b.tag}: ${b.nominal}" ${b.pressureClass}# ${b.componentLabel} (${b.insulationThickness}" ${b.recommendedInsulation})`);
    }
  }

  return lines.join('\n');
}

export interface ProjectManagementRollup {
  estimatedPipeLf: number;
  receivedPipeLf: number;
  receivingCoveragePct: number;
  shortageLineCount: number;
  sheetCount: number;
  sheetScrapPct: number;
  estimatedCrewHours: number;
  estimatedLaborCost: number;
  materialBudgetEst: number;
  totalEstimatedCost: number;
}

/**
 * Real-time management rollup combining Take-Off BOM, Material Receiving Manifest,
 * Sheet-Metal Cut Nesting scrap %, and crew labor/cost estimation.
 */
export function computeProjectManagementRollup(
  project: Project,
  laborRatePerHr = 65,
  complexityFactor = 1.2
): ProjectManagementRollup {
  const bom = computeProjectBom(project);
  const manifestSummary = reconcileManifestAgainstBom(project);
  const nesting = computeProjectCutNesting(project, 48, 96);

  const estimatedPipeLf = bom.totalPipeFt;
  const receivedPipeLf = manifestSummary.reconciliation.reduce((acc, r) => acc + (r.receivedLf || 0), 0);
  const receivingCoveragePct =
    estimatedPipeLf > 0
      ? Math.min(100, Math.round((receivedPipeLf / estimatedPipeLf) * 100))
      : receivedPipeLf > 0
        ? 100
        : 0;
  const shortageLineCount = manifestSummary.reconciliation.filter((r) => r.status === 'short').length;

  // Industry-aligned shop + field hours: straight jacket sqft + fittings + removable blankets
  const baseHours =
    bom.totalSqFt * 0.15 +
    bom.totalFittings * 0.35 +
    bom.blanketSchedule.length * 1.25;
  const estimatedCrewHours = Number((baseHours * Math.max(0.5, complexityFactor)).toFixed(1));
  const estimatedLaborCost = Math.round(estimatedCrewHours * Math.max(1, laborRatePerHr));
  const materialBudgetEst = Math.round(bom.totalSqFt * 4.5 + bom.totalFittings * 18 + bom.totalBlanketSqFt * 14);
  const totalEstimatedCost = estimatedLaborCost + materialBudgetEst;

  return {
    estimatedPipeLf: Number(estimatedPipeLf.toFixed(1)),
    receivedPipeLf: Number(receivedPipeLf.toFixed(1)),
    receivingCoveragePct,
    shortageLineCount,
    sheetCount: nesting.totalSheetCount,
    sheetScrapPct: Number((nesting.overallScrapPercent || 0).toFixed(1)),
    estimatedCrewHours,
    estimatedLaborCost,
    materialBudgetEst,
    totalEstimatedCost,
  };
}
