import { CalculationResult, LayoutParams, Ordinate, Project } from '../types';
import { calculateValveBoxSpec, CatalogComponentType, PressureClass } from './pipingCatalog';
import { calculateRectDuctSpec, calculateTankHeadSpec, HeadProfileType } from './vesselCalc';

export interface CutPiece {
  id: string;
  label: string;
  sourceItem: string;
  width: number;  // inches (along sheet width)
  height: number; // inches (along sheet length)
  qty: number;
  category: 'valve-box' | 'end-disc' | 'tank-gore' | 'duct' | 'pipe-sheet';
  spliced?: boolean;
}

export interface PlacedPiece {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotated: boolean;
  category: CutPiece['category'];
  spliced?: boolean;
}

export interface NestedSheet {
  sheetIndex: number;
  sheetWidth: number;
  sheetHeight: number;
  placements: PlacedPiece[];
  usedAreaSqIn: number;
  scrapPercent: number;
  dropHeightIn: number; // Clean full-width leftover drop at end of sheet
}

export interface NestingResult {
  sheetWidth: number;
  sheetHeight: number;
  pieces: CutPiece[];
  totalPieceCount: number;
  splicedPieceCount: number;
  sheets: NestedSheet[];
  totalSheetCount: number;
  totalUsedSqFt: number;
  totalStockSqFt: number;
  overallScrapPercent: number;
}

/**
 * Splits any cut piece that exceeds the chosen stock sheet dimensions in both 0° and 90° orientations
 * into spliced sub-panels with a 1.5" lap allowance per interior seam.
 */
function normalizeAndSplicePiece(
  pc: CutPiece,
  sheetWidth: number,
  sheetHeight: number,
  spliceLap = 1.5
): CutPiece[] {
  const rawW = Math.max(1, pc.width);
  const rawH = Math.max(1, pc.height);

  // Fits directly without splicing
  if (rawW <= sheetWidth + 1e-6 && rawH <= sheetHeight + 1e-6) {
    return [{ ...pc, width: rawW, height: rawH, spliced: false }];
  }
  // Fits rotated 90° without splicing
  if (rawH <= sheetWidth + 1e-6 && rawW <= sheetHeight + 1e-6) {
    return [{ ...pc, width: rawH, height: rawW, spliced: false }];
  }

  // Pick the orientation that minimizes total splice seams
  const calcSplits = (w: number, h: number) => {
    const effW = Math.max(4, sheetWidth - spliceLap);
    const effH = Math.max(4, sheetHeight - spliceLap);
    const cols = w <= sheetWidth ? 1 : Math.ceil(w / effW);
    const rows = h <= sheetHeight ? 1 : Math.ceil(h / effH);
    return { cols, rows, total: cols * rows };
  };
  const direct = calcSplits(rawW, rawH);
  const rotated = calcSplits(rawH, rawW);
  const useW = rotated.total < direct.total ? rawH : rawW;
  const useH = rotated.total < direct.total ? rawW : rawH;
  const { cols, rows, total } = rotated.total < direct.total ? rotated : direct;

  const subW = Math.min(sheetWidth, useW / cols + (cols > 1 ? spliceLap * ((cols - 1) / cols) : 0));
  const subH = Math.min(sheetHeight, useH / rows + (rows > 1 ? spliceLap * ((rows - 1) / rows) : 0));

  const out: CutPiece[] = [];
  let idx = 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out.push({
        id: `${pc.id}_s${idx}`,
        label: `${pc.label} (${idx}/${total})`,
        sourceItem: pc.sourceItem,
        width: subW,
        height: subH,
        qty: pc.qty,
        category: pc.category,
        spliced: true,
      });
      idx++;
    }
  }
  return out;
}

/**
 * Extracts shearable flat sheet-metal cut pieces from a project's saved layouts & take-offs
 * and packs them onto standard flat sheets (default 48" × 96" = 4'×8') or roll stock (e.g. 36" × 120")
 * using FFDH shelf nesting with automatic oversize splicing.
 */
export function computeProjectCutNesting(
  project: Project,
  sheetWidth = 48,
  sheetHeight = 96
): NestingResult {
  const rawPieces: CutPiece[] = [];

  for (const item of project.items) {
    if (item.type === 'layout' && item.parameters?.type === 'valve-box') {
      const p = item.parameters as any;
      const spec = calculateValveBoxSpec({
        nominal: p.nominal || p.plateRecord?.nominal || '6',
        pressureClass: (p.pressureClass === 300 || p.pressureClass === 600 ? p.pressureClass : 150) as PressureClass,
        componentType: (p.componentType || p.plateRecord?.componentType || 'gate') as CatalogComponentType,
        insulationThickness: Math.max(0.5, Number(p.insulationThickness ?? p.thickness ?? 1.5)),
        boltPullClearance: p.boltPullClearance,
        manufacturer: p.manufacturer || p.plateRecord?.manufacturer,
        bonnetHeightOverride: p.bonnetHeight,
      });
      const tag = p.plateRecord?.tag || item.name.split('•')[0].trim() || `${spec.nominal}" Box`;
      rawPieces.push({
        id: `${item.id}_wrap`,
        label: `${tag} Wrapper`,
        sourceItem: item.name,
        width: spec.wrapperStretchout,
        height: spec.boxLength,
        qty: 1,
        category: 'valve-box',
      });
      // 4× 2-PC split end-disc halves
      const halfW = spec.endDiscCutOD / 2 + 1.0;
      const halfH = spec.endDiscCutOD;
      rawPieces.push({
        id: `${item.id}_discs`,
        label: `${tag} End-Disc Half`,
        sourceItem: item.name,
        width: halfW,
        height: halfH,
        qty: 4,
        category: 'end-disc',
      });
    } else if (item.type === 'layout' && item.parameters?.type === 'vessel-head') {
      const p = item.parameters as any;
      if (p.vesselMode === 'rect-duct') {
        const duct = calculateRectDuctSpec({
          width: Number(p.sideWidth ?? 24),
          height: Number(p.sideLength ?? 18),
          lengthFt: Number(p.height ?? 10),
          insulationThickness: Number(p.insulationThickness ?? p.thickness ?? 2.0),
          cornerAllowance: Number(p.lap ?? 1.0),
        });
        const sections = Math.max(1, Math.ceil((duct.lengthFt * 12) / 36));
        rawPieces.push({
          id: `${item.id}_duct`,
          label: `${item.name.slice(0, 18)} Panel`,
          sourceItem: item.name,
          width: duct.insulatedWidth + duct.cornerAllowance,
          height: 36,
          qty: Math.min(24, sections * 2),
          category: 'duct',
        });
      } else {
        const head = calculateTankHeadSpec({
          bareDiameter: Number(p.mainDiameter ?? 48),
          insulationThickness: Number(p.insulationThickness ?? p.thickness ?? 2.0),
          headProfile: (p.headProfile as HeadProfileType) || '2to1-ellipsoidal',
          shellLengthFt: Number(p.height ?? 10),
          numGores: Number(p.numPieces ?? 12),
          lapAllowance: Number(p.lap ?? 1.5),
        });
        rawPieces.push({
          id: `${item.id}_gore`,
          label: `${item.name.slice(0, 16)} Gore`,
          sourceItem: item.name,
          width: head.baseGoreWidth,
          height: head.meridianLength,
          qty: head.numGores,
          category: 'tank-gore',
        });
      }
    } else if (item.type === 'insulation') {
      const p = item.parameters as any;
      const stretchoutResult = item.results.find((r) => r.label.includes('Cut Length'));
      const sheetsResult = item.results.find((r) => r.label.includes('Sheets Req'));
      const stretchout = stretchoutResult ? parseFloat(String(stretchoutResult.value)) : 0;
      const sheetQty = sheetsResult ? Math.min(40, Math.round(parseFloat(String(sheetsResult.value)) || 0)) : 0;
      const rollW = Number(p?.rollWidth || 36);
      if (stretchout > 2 && sheetQty > 0) {
        rawPieces.push({
          id: `${item.id}_pipe`,
          label: `${p?.nominalSize || ''}" Jacket`,
          sourceItem: item.name,
          width: stretchout,
          height: rollW,
          qty: sheetQty,
          category: 'pipe-sheet',
        });
      }
    }
  }

  // Auto-splice any piece exceeding chosen stock dimensions
  const pieces: CutPiece[] = [];
  for (const raw of rawPieces) {
    pieces.push(...normalizeAndSplicePiece(raw, sheetWidth, sheetHeight));
  }

  // Expand quantities into individual rectangles for FFDH shelf packing
  const expanded: Array<{ label: string; w: number; h: number; category: CutPiece['category']; spliced?: boolean }> = [];
  let splicedPieceCount = 0;
  for (const pc of pieces) {
    const count = Math.max(1, Math.min(60, pc.qty));
    if (pc.spliced) splicedPieceCount += count;
    for (let i = 0; i < count; i++) {
      let w = Math.max(1, Math.min(sheetWidth, pc.width));
      let h = Math.max(1, Math.min(sheetHeight, pc.height));
      if (h <= sheetWidth && w <= sheetHeight && h < w) {
        const tmp = w;
        w = h;
        h = tmp;
      }
      expanded.push({ label: pc.label, w, h, category: pc.category, spliced: pc.spliced });
    }
  }

  // Sort by height descending (FFDH)
  expanded.sort((a, b) => b.h - a.h || b.w - a.w);

  interface Shelf {
    y: number;
    height: number;
    usedX: number;
  }
  interface WorkingSheet {
    shelves: Shelf[];
    placements: PlacedPiece[];
    usedArea: number;
  }

  const workingSheets: WorkingSheet[] = [];

  for (const rect of expanded) {
    let placed = false;

    for (const sh of workingSheets) {
      for (const shelf of sh.shelves) {
        if (rect.h <= shelf.height && shelf.usedX + rect.w <= sheetWidth + 1e-6) {
          sh.placements.push({
            label: rect.label,
            x: shelf.usedX,
            y: shelf.y,
            width: rect.w,
            height: rect.h,
            rotated: false,
            category: rect.category,
            spliced: rect.spliced,
          });
          shelf.usedX += rect.w;
          sh.usedArea += rect.w * rect.h;
          placed = true;
          break;
        }
        if (rect.w <= shelf.height && shelf.usedX + rect.h <= sheetWidth + 1e-6) {
          sh.placements.push({
            label: rect.label,
            x: shelf.usedX,
            y: shelf.y,
            width: rect.h,
            height: rect.w,
            rotated: true,
            category: rect.category,
            spliced: rect.spliced,
          });
          shelf.usedX += rect.h;
          sh.usedArea += rect.w * rect.h;
          placed = true;
          break;
        }
      }
      if (placed) break;

      const topY = sh.shelves.reduce((acc, s) => acc + s.height, 0);
      if (topY + rect.h <= sheetHeight + 1e-6) {
        sh.shelves.push({ y: topY, height: rect.h, usedX: rect.w });
        sh.placements.push({
          label: rect.label,
          x: 0,
          y: topY,
          width: rect.w,
          height: rect.h,
          rotated: false,
          category: rect.category,
          spliced: rect.spliced,
        });
        sh.usedArea += rect.w * rect.h;
        placed = true;
        break;
      }
    }

    if (!placed) {
      const sh: WorkingSheet = {
        shelves: [{ y: 0, height: rect.h, usedX: rect.w }],
        placements: [
          {
            label: rect.label,
            x: 0,
            y: 0,
            width: rect.w,
            height: rect.h,
            rotated: false,
            category: rect.category,
            spliced: rect.spliced,
          },
        ],
        usedArea: rect.w * rect.h,
      };
      workingSheets.push(sh);
    }
  }

  const sheetArea = sheetWidth * sheetHeight;
  const sheets: NestedSheet[] = workingSheets.map((ws, idx) => {
    const usedY = ws.shelves.reduce((acc, s) => acc + s.height, 0);
    const scrapPercent = Math.max(0, ((sheetArea - ws.usedArea) / sheetArea) * 100);
    return {
      sheetIndex: idx + 1,
      sheetWidth,
      sheetHeight,
      placements: ws.placements,
      usedAreaSqIn: ws.usedArea,
      scrapPercent,
      dropHeightIn: Math.max(0, sheetHeight - usedY),
    };
  });

  const totalUsedSqIn = sheets.reduce((acc, s) => acc + s.usedAreaSqIn, 0);
  const totalStockSqIn = sheets.length * sheetArea;
  const overallScrapPercent =
    totalStockSqIn > 0 ? Math.max(0, ((totalStockSqIn - totalUsedSqIn) / totalStockSqIn) * 100) : 0;

  return {
    sheetWidth,
    sheetHeight,
    pieces,
    totalPieceCount: expanded.length,
    splicedPieceCount,
    sheets,
    totalSheetCount: sheets.length,
    totalUsedSqFt: totalUsedSqIn / 144,
    totalStockSqFt: totalStockSqIn / 144,
    overallScrapPercent,
  };
}

export function buildCutListCsv(project: Project, sheetWidth = 48, sheetHeight = 96): string {
  const nest = computeProjectCutNesting(project, sheetWidth, sheetHeight);
  const rows: string[][] = [
    ['SHOP SHEET-METAL CUT LIST & NESTING SCHEDULE'],
    ['Project', project.name],
    ['Stock Size', `${nest.sheetWidth}" × ${nest.sheetHeight}"`],
    ['Total Stock Sheets/Cuts Required', String(nest.totalSheetCount)],
    ['Used Metal Area (sq ft)', nest.totalUsedSqFt.toFixed(1)],
    ['Overall Scrap %', `${nest.overallScrapPercent.toFixed(1)}%`],
    ['Auto-Spliced Sub-Panels', String(nest.splicedPieceCount)],
    [],
    ['Cut Piece', 'Category', 'Width (in)', 'Length (in)', 'Qty', 'Spliced', 'Source Item'],
    ...nest.pieces.map((p) => [
      p.label,
      p.category,
      p.width.toFixed(2),
      p.height.toFixed(2),
      String(p.qty),
      p.spliced ? 'YES (+1.5" lap)' : 'NO',
      p.sourceItem,
    ]),
  ];
  return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
}

export type SingleNestStockId = '36x120' | '48x96';

export interface SingleNestVisualPiece {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  flipped?: boolean;
}

export interface SingleLayoutNesting {
  stockId: SingleNestStockId;
  stockLabel: string;
  sheetWidth: number;
  sheetHeight: number;
  pieceCount: number;
  stripWidthIn: number;
  rawLinearIn: number;
  nestedLinearIn: number;
  interlocked: boolean;
  savedPercent: number;
  sheetsNeeded: number;
  sheetFraction: number;
  metalAreaSqFt: number;
  note: string;
  pieces: SingleNestVisualPiece[];
}

export function computeSingleLayoutNesting(
  params: LayoutParams,
  results: CalculationResult[],
  ordinates: Ordinate[],
  stockId: SingleNestStockId = '36x120'
): SingleLayoutNesting {
  const sheetWidth = stockId === '36x120' ? 36 : 48;
  const sheetHeight = stockId === '36x120' ? 120 : 96;
  const stockLabel = stockId === '36x120' ? '36"×120" Roll Strip' : '48"×96" Flat Sheet';

  const findRes = (re: RegExp, fallback: number) => {
    for (const r of results) {
      if (re.test(r.label)) {
        const n = typeof r.value === 'number' ? r.value : parseFloat(String(r.value));
        if (Number.isFinite(n) && n > 0) return n;
      }
    }
    return fallback;
  };

  const lap = Math.max(0, params.lap ?? 1.5);
  const od = (params.mainDiameter || 6.625) + 2 * (params.insulationThickness ?? params.thickness ?? 1.5);
  const stretchout = findRes(/stretchout|circumference|wrapper/i, Math.PI * od + lap);
  const ordVals = ordinates.map(o => o.value).filter(v => Number.isFinite(v) && v >= 0);
  const maxOrd = ordVals.length > 0 ? Math.max(...ordVals, 1) : 6;
  const minOrd = ordVals.length > 0 ? Math.min(...ordVals) : maxOrd * 0.4;

  const pieces: SingleNestVisualPiece[] = [];
  let pieceCount = 1;
  let stripWidthIn = stretchout;
  let rawLinearIn = maxOrd;
  let nestedLinearIn = maxOrd;
  let interlocked = false;
  let note = 'Single flat blank cut directly from stock.';

  if (params.type === 'gored-elbow') {
    const nGores = Math.max(2, Math.round(params.numPieces ?? 4));
    pieceCount = nGores;
    const endH = Math.max(1, maxOrd);
    const centerH = endH * 2;
    const minEndH = Math.max(0.5, minOrd);
    rawLinearIn = 2 * endH + Math.max(0, nGores - 2) * centerH;
    nestedLinearIn = Math.max(endH, (nGores - 1) * (endH + minEndH) + 0.5);
    interlocked = nGores >= 3 && nestedLinearIn < rawLinearIn - 0.25;
    note = interlocked
      ? `${nGores}-pc elbow gores alternated 180° heel-to-throat to eliminate miter scrap.`
      : `${nGores}-pc gored elbow strip layout.`;

    let cursorY = 0;
    const avgBand = nestedLinearIn / nGores;
    for (let i = 0; i < nGores; i++) {
      const isEnd = i === 0 || i === nGores - 1;
      const bandH = isEnd ? avgBand * 0.72 : avgBand * 1.14;
      pieces.push({
        label: isEnd ? `End ${i === 0 ? 'A' : 'B'}` : `Gore ${i + 1}`,
        x: 0,
        y: cursorY,
        width: Math.min(sheetWidth, stripWidthIn),
        height: Math.max(1, bandH),
        flipped: i % 2 === 1,
      });
      cursorY += Math.max(1, bandH);
    }
  } else if (params.type === 'vessel-head' && params.vesselMode !== 'rect-duct') {
    const head = calculateTankHeadSpec({
      bareDiameter: Number(params.mainDiameter ?? 48),
      insulationThickness: Number(params.insulationThickness ?? params.thickness ?? 2.0),
      headProfile: (params.headProfile as HeadProfileType) || '2to1-ellipsoidal',
      shellLengthFt: Number(params.height ?? 10),
      numGores: Number(params.numPieces ?? 12),
      lapAllowance: lap,
      stationCount: 12,
    });
    pieceCount = head.numGores;
    stripWidthIn = head.meridianLength;
    rawLinearIn = head.numGores * head.baseGoreWidth;
    nestedLinearIn = head.baseGoreWidth + Math.max(0, head.numGores - 1) * (head.baseGoreWidth * 0.62);
    interlocked = head.numGores >= 2;
    note = `${head.numGores} tapered head gores nested tip-to-base across stock width.`;
    const stepY = nestedLinearIn / head.numGores;
    for (let i = 0; i < Math.min(head.numGores, 12); i++) {
      pieces.push({
        label: `G${i + 1}`,
        x: 0,
        y: i * stepY,
        width: Math.min(sheetWidth, head.meridianLength),
        height: Math.max(1, stepY),
        flipped: i % 2 === 1,
      });
    }
  } else if (params.type === 'endcap-2pc') {
    const cutOD = findRes(/cut.*od|blank.*od/i, od + 1.5);
    pieceCount = 2;
    stripWidthIn = cutOD / 2 + lap;
    rawLinearIn = cutOD * 2;
    nestedLinearIn = cutOD * 1.85;
    interlocked = true;
    note = '2× split half-blanks nested with opposite arcs.';
    pieces.push(
      { label: 'Half 1', x: 0, y: 0, width: Math.min(sheetWidth, stripWidthIn), height: cutOD, flipped: false },
      { label: 'Half 2', x: 0, y: cutOD * 0.85, width: Math.min(sheetWidth, stripWidthIn), height: cutOD, flipped: true }
    );
  } else if (params.type === 'valve-box') {
    const spec = calculateValveBoxSpec({
      nominal: params.nominal || params.mainNominal || '6',
      pressureClass: (params.pressureClass === 300 || params.pressureClass === 600 ? params.pressureClass : 150) as PressureClass,
      componentType: (params.componentType as CatalogComponentType) || 'gate',
      insulationThickness: Math.max(0.5, params.insulationThickness ?? params.thickness ?? 1.5),
      boltPullClearance: params.boltPullClearance,
      lap,
    });
    pieceCount = 5;
    stripWidthIn = spec.wrapperStretchout;
    rawLinearIn = spec.boxLength + spec.endDiscCutOD * 1.1;
    nestedLinearIn = rawLinearIn;
    note = `1 wrapper (${spec.wrapperStretchout.toFixed(1)}"×${spec.boxLength.toFixed(1)}") + 2 split end-disc pairs.`;
    pieces.push(
      { label: 'Wrapper', x: 0, y: 0, width: Math.min(sheetWidth, spec.wrapperStretchout), height: spec.boxLength },
      { label: 'Ends (4×½)', x: 0, y: spec.boxLength + 0.5, width: Math.min(sheetWidth, spec.endDiscCutOD), height: spec.endDiscCutOD }
    );
  } else {
    const blankH = params.type === 'cone' ? findRes(/pattern radius \(R\)/i, maxOrd) : maxOrd;
    stripWidthIn = stretchout;
    rawLinearIn = blankH;
    nestedLinearIn = blankH;
    pieces.push({ label: params.type.toUpperCase(), x: 0, y: 0, width: Math.min(sheetWidth, stripWidthIn), height: Math.max(1, blankH) });
  }

  const widthStrips = Math.max(1, Math.ceil(stripWidthIn / sheetWidth));
  const totalRunIn = nestedLinearIn * widthStrips;
  const sheetFraction = totalRunIn / sheetHeight;
  const sheetsNeeded = Math.max(1, Math.ceil(sheetFraction));
  const metalAreaSqFt = (stripWidthIn * nestedLinearIn) / 144;
  const savedPercent = rawLinearIn > 0 ? Math.max(0, Math.round(((rawLinearIn - nestedLinearIn) / rawLinearIn) * 100)) : 0;

  return {
    stockId,
    stockLabel,
    sheetWidth,
    sheetHeight,
    pieceCount,
    stripWidthIn,
    rawLinearIn,
    nestedLinearIn,
    interlocked,
    savedPercent,
    sheetsNeeded,
    sheetFraction,
    metalAreaSqFt,
    note,
    pieces,
  };
}
