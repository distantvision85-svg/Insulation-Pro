import {
  MaterialGuideEntry,
  MaterialLineItem,
  MaterialManifestEntry,
  Project,
} from '../types';

export const MATERIALS_GUIDE_STORAGE_KEY = 'insulation_pro_materials_guide_v1';

export const DEFAULT_MATERIALS_GUIDE: MaterialGuideEntry[] = [
  {
    id: 'oc-asj-2x15',
    manufacturer: 'Owens Corning',
    productName: 'Fiberglas Pipe Insulation ASJ-SSL II',
    category: 'pipe-covering',
    astmSpec: 'ASTM C547 Type I',
    maxTempF: 850,
    nominalSize: '2',
    thickness: 1.5,
    yieldPerUnit: 36,
    yieldUnit: 'lf',
    unit: 'cartons',
    notes: '12 pcs × 3 ft sections per carton',
    updatedAt: 1700000000000,
  },
  {
    id: 'oc-asj-6x2',
    manufacturer: 'Owens Corning',
    productName: 'Fiberglas Pipe Insulation ASJ-SSL II',
    category: 'pipe-covering',
    astmSpec: 'ASTM C547 Type I',
    maxTempF: 850,
    nominalSize: '6',
    thickness: 2.0,
    yieldPerUnit: 12,
    yieldUnit: 'lf',
    unit: 'cartons',
    notes: '4 pcs × 3 ft sections per carton',
    updatedAt: 1700000000000,
  },
  {
    id: 'roxul-ps960-4x2',
    manufacturer: 'Rockwool',
    productName: 'ProRox PS 960 Mineral Wool Pipe',
    category: 'pipe-covering',
    astmSpec: 'ASTM C547 Type IV',
    maxTempF: 1200,
    nominalSize: '4',
    thickness: 2.0,
    yieldPerUnit: 18,
    yieldUnit: 'lf',
    unit: 'cartons',
    notes: '6 pcs × 3 ft sections per carton • High-temp industrial',
    updatedAt: 1700000000000,
  },
  {
    id: 'pabco-calsil-6x2',
    manufacturer: 'ITW Pabco',
    productName: 'Super Caltemp Gold Calcium Silicate',
    category: 'pipe-covering',
    astmSpec: 'ASTM C533 Type I',
    maxTempF: 1200,
    nominalSize: '6',
    thickness: 2.0,
    yieldPerUnit: 12,
    yieldUnit: 'lf',
    unit: 'cartons',
    notes: '4 pcs × 3 ft half-sections • Rigid high-abuse',
    updatedAt: 1700000000000,
  },
  {
    id: 'childers-alum-016',
    manufacturer: 'ITW Childers',
    productName: '.016" Stucco Embossed Aluminum Jacket w/ Polykraft',
    category: 'jacketing',
    astmSpec: 'ASTM B209 3003-H14',
    maxTempF: 300,
    yieldPerUnit: 100,
    yieldUnit: 'lf',
    unit: 'rolls',
    notes: '36" × 100 LF roll (300 sq ft per roll)',
    updatedAt: 1700000000000,
  },
  {
    id: 'proto-pvc-90',
    manufacturer: 'Proto Corp',
    productName: 'LoSmoke 25/50 PVC 90° Fitting Covers',
    category: 'fitting-cover',
    astmSpec: 'ASTM D1784 / E84 25/50',
    maxTempF: 150,
    yieldPerUnit: 25,
    yieldUnit: 'pcs',
    unit: 'cartons',
    notes: '20 mil UV-resistant white PVC • Includes fiberglass inserts',
    updatedAt: 1700000000000,
  },
];

export function loadMaterialsGuide(): MaterialGuideEntry[] {
  if (typeof localStorage === 'undefined') return DEFAULT_MATERIALS_GUIDE;
  try {
    const raw = localStorage.getItem(MATERIALS_GUIDE_STORAGE_KEY);
    if (!raw) return DEFAULT_MATERIALS_GUIDE;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_MATERIALS_GUIDE;
    return parsed;
  } catch {
    return DEFAULT_MATERIALS_GUIDE;
  }
}

export function saveMaterialsGuide(entries: MaterialGuideEntry[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(MATERIALS_GUIDE_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // ignore quota errors
  }
}

export function mergeIntoMaterialsGuide(
  existing: MaterialGuideEntry[],
  entry: MaterialManifestEntry
): MaterialGuideEntry[] {
  const next = [...existing];
  for (const line of entry.lines) {
    if (!line.productName.trim()) continue;
    const key = [
      line.manufacturer.trim().toLowerCase(),
      line.productName.trim().toLowerCase(),
      line.nominalSize || '',
      line.thickness ?? '',
    ].join('|');

    const idx = next.findIndex((g) => {
      const gKey = [
        g.manufacturer.trim().toLowerCase(),
        g.productName.trim().toLowerCase(),
        g.nominalSize || '',
        g.thickness ?? '',
      ].join('|');
      return gKey === key;
    });

    const guideItem: MaterialGuideEntry = {
      id: idx >= 0 ? next[idx].id : `mg_${Math.random().toString(36).slice(2, 9)}`,
      manufacturer: line.manufacturer.trim() || 'General',
      productName: line.productName.trim(),
      category: line.category,
      astmSpec: line.astmSpec || (idx >= 0 ? next[idx].astmSpec : undefined),
      maxTempF: idx >= 0 ? next[idx].maxTempF : undefined,
      nominalSize: line.nominalSize || (idx >= 0 ? next[idx].nominalSize : undefined),
      thickness: line.thickness ?? (idx >= 0 ? next[idx].thickness : undefined),
      yieldPerUnit: line.yieldPerUnit ?? (idx >= 0 ? next[idx].yieldPerUnit : undefined),
      yieldUnit: line.yieldUnit || (idx >= 0 ? next[idx].yieldUnit : undefined),
      unit: line.unit,
      notes: line.notes || (idx >= 0 ? next[idx].notes : undefined),
      updatedAt: Date.now(),
    };

    if (idx >= 0) {
      next[idx] = guideItem;
    } else {
      next.unshift(guideItem);
    }
  }
  return next;
}

/**
 * Offline regex parser for pasted or typed carton-label / packing-slip text.
 */
export function parseMaterialLabelText(rawText: string): {
  supplier?: string;
  poNumber?: string;
  line: Omit<MaterialLineItem, 'id'>;
} {
  const txt = rawText.trim();
  const poMatch = txt.match(/\bP\.?O\.?[\s#:-]*([A-Z0-9][A-Z0-9-]{2,19})/i);
  const lotMatch = txt.match(/\b(?:LOT|BATCH)[\s#:-]*([A-Z0-9][A-Z0-9-]{2,23})/i);
  const astmMatch = txt.match(/\bASTM\s+[A-Z]\d{2,4}(?:\s+Type\s+[IVX]+)?/i);

  // Match size x thickness e.g. 6" x 2", 4 x 1.5, 2-1/2" x 1-1/2"
  const sizeThkMatch = txt.match(/\b(\d+(?:-\d+\/\d+)?)\s*(?:"|in\.?|nps)?\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:"|in\.?)?/i);
  const yieldMatch = txt.match(/\b(\d+(?:\.\d+)?)\s*(?:LF|FT|lin\.?\s*ft)\s*(?:\/|per)\s*(?:box|ctn|carton|roll)/i);
  const qtyMatch = txt.match(/\b(\d+)\s*(cartons?|ctns?|boxes?|rolls?|sheets?|pcs?)\b/i);

  let manufacturer = '';
  const mfgHints = [
    'Owens Corning',
    'Rockwool',
    'Roxul',
    'Knauf',
    'Johns Manville',
    'ITW Pabco',
    'Pabco',
    'ITW Childers',
    'Childers',
    'Proto',
    'Armacell',
    'Pittsburgh Corning',
    'Foamglas',
    'Crossroads',
  ];
  for (const m of mfgHints) {
    if (new RegExp(m, 'i').test(txt)) {
      manufacturer = m;
      break;
    }
  }

  let category: MaterialLineItem['category'] = 'pipe-covering';
  if (/aluminum|stainless|jacket|roll|sheet|polykraft|b209/i.test(txt)) category = 'jacketing';
  else if (/pvc|fitting|elbow|tee|cover|proto/i.test(txt)) category = 'fitting-cover';
  else if (/board|blanket|wrap|mat/i.test(txt)) category = 'board-blanket';
  else if (/band|seal|screw|tape|mastic|adhesive/i.test(txt)) category = 'accessory';

  let unit: MaterialLineItem['unit'] = 'cartons';
  if (qtyMatch) {
    const u = qtyMatch[2].toLowerCase();
    if (u.startsWith('roll')) unit = 'rolls';
    else if (u.startsWith('sheet')) unit = 'sheets';
    else if (u.startsWith('pc')) unit = 'pcs';
  } else if (category === 'jacketing') {
    unit = 'rolls';
  }

  return {
    poNumber: poMatch?.[1],
    line: {
      manufacturer: manufacturer || 'Unknown',
      productName: txt.split('\n')[0].slice(0, 64) || 'Field Material',
      category,
      nominalSize: sizeThkMatch?.[1],
      thickness: sizeThkMatch ? parseFloat(sizeThkMatch[2]) : undefined,
      astmSpec: astmMatch?.[0].toUpperCase(),
      qtyReceived: qtyMatch ? parseInt(qtyMatch[1], 10) : 1,
      unit,
      yieldPerUnit: yieldMatch ? parseFloat(yieldMatch[1]) : undefined,
      yieldUnit: yieldMatch ? 'lf' : undefined,
      lotNumber: lotMatch?.[1],
    },
  };
}

export interface BomReconciliationRow {
  key: string;
  nominalSize: string;
  thickness: number;
  requiredLf: number;
  receivedLf: number;
  backorderedQty: number;
  deltaLf: number;
  status: 'complete' | 'short' | 'over' | 'unmatched';
}

export interface ManifestSummary {
  totalDeliveries: number;
  totalCartonsOrUnits: number;
  totalReceivedLf: number;
  backorderedLines: number;
  damagedLines: number;
  reconciliation: BomReconciliationRow[];
}

export function reconcileManifestAgainstBom(project: Project): ManifestSummary {
  const manifest = project.manifest || [];
  const requiredByKey = new Map<string, { nominalSize: string; thickness: number; lf: number }>();

  for (const item of project.items) {
    if (item.type !== 'insulation') continue;
    const p = item.parameters as any;
    const nom = String(p?.nominalSize || '').trim();
    const thk = Number(p?.thickness || 0);
    const lf = Number(p?.length || 0);
    if (!nom || lf <= 0) continue;
    const key = `${nom}|${thk}`;
    const prev = requiredByKey.get(key) || { nominalSize: nom, thickness: thk, lf: 0 };
    prev.lf += lf;
    requiredByKey.set(key, prev);
  }

  const receivedByKey = new Map<string, { nominalSize: string; thickness: number; lf: number; backordered: number }>();
  let totalCartonsOrUnits = 0;
  let totalReceivedLf = 0;
  let backorderedLines = 0;
  let damagedLines = 0;

  for (const entry of manifest) {
    for (const line of entry.lines) {
      totalCartonsOrUnits += line.qtyReceived || 0;
      if ((line.backordered || 0) > 0) backorderedLines++;
      if (line.damaged) damagedLines++;

      const lineLf =
        line.unit === 'lf'
          ? line.qtyReceived
          : line.yieldPerUnit && (line.yieldUnit || 'lf') === 'lf'
          ? line.qtyReceived * line.yieldPerUnit
          : 0;
      totalReceivedLf += lineLf;

      if (line.nominalSize) {
        const thk = Number(line.thickness || 0);
        const key = `${line.nominalSize}|${thk}`;
        const prev = receivedByKey.get(key) || {
          nominalSize: line.nominalSize,
          thickness: thk,
          lf: 0,
          backordered: 0,
        };
        prev.lf += lineLf;
        prev.backordered += line.backordered || 0;
        receivedByKey.set(key, prev);
      }
    }
  }

  const allKeys = new Set([...requiredByKey.keys(), ...receivedByKey.keys()]);
  const reconciliation: BomReconciliationRow[] = [];

  for (const key of allKeys) {
    const req = requiredByKey.get(key);
    const rec = receivedByKey.get(key);
    const requiredLf = req?.lf || 0;
    const receivedLf = rec?.lf || 0;
    const deltaLf = receivedLf - requiredLf;
    let status: BomReconciliationRow['status'] = 'short';
    if (requiredLf === 0) status = 'unmatched';
    else if (receivedLf >= requiredLf * 1.05) status = 'over';
    else if (receivedLf >= requiredLf) status = 'complete';
    else status = 'short';

    reconciliation.push({
      key,
      nominalSize: req?.nominalSize || rec?.nominalSize || '—',
      thickness: req?.thickness ?? rec?.thickness ?? 0,
      requiredLf,
      receivedLf,
      backorderedQty: rec?.backordered || 0,
      deltaLf,
      status,
    });
  }

  reconciliation.sort((a, b) => a.nominalSize.localeCompare(b.nominalSize, undefined, { numeric: true }));

  return {
    totalDeliveries: manifest.length,
    totalCartonsOrUnits,
    totalReceivedLf,
    backorderedLines,
    damagedLines,
    reconciliation,
  };
}

export function buildManifestCsv(project: Project): string {
  const manifest = project.manifest || [];
  const summary = reconcileManifestAgainstBom(project);
  const rows: string[][] = [
    ['PROJECT MATERIAL RECEIVING MANIFEST'],
    ['Project', project.name],
    ['Client', project.client],
    ['Deliveries Logged', String(summary.totalDeliveries)],
    ['Total Received LF', summary.totalReceivedLf.toFixed(1)],
    ['Backordered Lines', String(summary.backorderedLines)],
    ['Damaged Lines', String(summary.damagedLines)],
    [],
    [
      'Date',
      'Type',
      'Supplier',
      'PO #',
      'Manufacturer',
      'Product',
      'Size x Thk',
      'ASTM Spec',
      'Ordered',
      'Received',
      'Unit',
      'Yield/Unit',
      'Total LF/Pcs',
      'Backordered',
      'Damaged',
      'Lot #',
    ],
  ];

  for (const entry of manifest) {
    const dt = entry.deliveryDate || new Date(entry.timestamp).toISOString().slice(0, 10);
    for (const line of entry.lines) {
      const sizeStr = line.nominalSize
        ? `${line.nominalSize}"${line.thickness ? ` × ${line.thickness}"` : ''}`
        : '—';
      const totalYield =
        line.unit === 'lf'
          ? `${line.qtyReceived} LF`
          : line.yieldPerUnit
          ? `${(line.qtyReceived * line.yieldPerUnit).toFixed(1)} ${(line.yieldUnit || 'lf').toUpperCase()}`
          : `${line.qtyReceived} ${line.unit}`;
      rows.push([
        dt,
        entry.kind === 'packing-slip' ? 'Packing Slip' : 'Box Label',
        entry.supplier || '—',
        entry.poNumber || '—',
        line.manufacturer || '—',
        line.productName,
        sizeStr,
        line.astmSpec || '—',
        line.qtyOrdered != null ? String(line.qtyOrdered) : '—',
        String(line.qtyReceived),
        line.unit,
        line.yieldPerUnit ? `${line.yieldPerUnit} ${line.yieldUnit || 'lf'}` : '—',
        totalYield,
        String(line.backordered || 0),
        line.damaged ? 'YES' : 'NO',
        line.lotNumber || '—',
      ]);
    }
  }

  return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
}
