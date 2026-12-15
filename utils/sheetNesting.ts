import { Project } from '../types';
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
}

export interface PlacedPiece {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotated: boolean;
  category: CutPiece['category'];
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
  sheets: NestedSheet[];
  totalSheetCount: number;
  totalUsedSqFt: number;
  totalStockSqFt: number;
  overallScrapPercent: number;
}

/**
 * Extracts shearable flat sheet-metal cut pieces from a project's saved layouts & take-offs
 * and packs them onto standard flat sheets (default 48" × 96" = 4'×8') using FFDH shelf nesting.
 */
export function computeProjectCutNesting(
  project: Project,
  sheetWidth = 48,
  sheetHeight = 96
): NestingResult {
  const pieces: CutPiece[] = [];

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
      pieces.push({
        id: `${item.id}_wrap`,
        label: `${tag} Wrapper`,
        sourceItem: item.name,
        width: Math.min(sheetWidth, spec.wrapperStretchout),
        height: Math.min(sheetHeight, spec.boxLength),
        qty: 1,
        category: 'valve-box',
      });
      // 4× 2-PC split end-disc halves
      const halfW = spec.endDiscCutOD / 2 + 1.0;
      const halfH = spec.endDiscCutOD;
      pieces.push({
        id: `${item.id}_discs`,
        label: `${tag} End-Disc Half`,
        sourceItem: item.name,
        width: Math.min(sheetWidth, halfW),
        height: Math.min(sheetHeight, halfH),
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
        pieces.push({
          id: `${item.id}_duct`,
          label: `${item.name.slice(0, 18)} Panel`,
          sourceItem: item.name,
          width: Math.min(sheetWidth, duct.insulatedWidth + duct.cornerAllowance),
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
        pieces.push({
          id: `${item.id}_gore`,
          label: `${item.name.slice(0, 16)} Gore`,
          sourceItem: item.name,
          width: Math.min(sheetWidth, head.baseGoreWidth),
          height: Math.min(sheetHeight, head.meridianLength),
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
        pieces.push({
          id: `${item.id}_pipe`,
          label: `${p?.nominalSize || ''}" Jacket`,
          sourceItem: item.name,
          width: Math.min(sheetWidth, stretchout),
          height: Math.min(sheetHeight, rollW),
          qty: sheetQty,
          category: 'pipe-sheet',
        });
      }
    }
  }

  // Expand quantities into individual rectangles for FFDH shelf packing
  const expanded: Array<{ label: string; w: number; h: number; category: CutPiece['category'] }> = [];
  for (const pc of pieces) {
    const count = Math.max(1, Math.min(60, pc.qty));
    for (let i = 0; i < count; i++) {
      // Orient so the shorter dimension is height if it fits better, or keep within sheetWidth
      let w = Math.max(1, Math.min(sheetWidth, pc.width));
      let h = Math.max(1, Math.min(sheetHeight, pc.height));
      if (h <= sheetWidth && w <= sheetHeight && h < w) {
        // Prefer lower shelf height for tighter packing
        const tmp = w;
        w = h;
        h = tmp;
      }
      expanded.push({ label: pc.label, w, h, category: pc.category });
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
      // Try existing shelves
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
          });
          shelf.usedX += rect.w;
          sh.usedArea += rect.w * rect.h;
          placed = true;
          break;
        }
        // Try rotated 90° on same shelf
        if (rect.w <= shelf.height && shelf.usedX + rect.h <= sheetWidth + 1e-6) {
          sh.placements.push({
            label: rect.label,
            x: shelf.usedX,
            y: shelf.y,
            width: rect.h,
            height: rect.w,
            rotated: true,
            category: rect.category,
          });
          shelf.usedX += rect.h;
          sh.usedArea += rect.w * rect.h;
          placed = true;
          break;
        }
      }
      if (placed) break;

      // Try new shelf on this sheet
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
    sheets,
    totalSheetCount: sheets.length,
    totalUsedSqFt: totalUsedSqIn / 144,
    totalStockSqFt: totalStockSqIn / 144,
    overallScrapPercent,
  };
}

export function buildCutListCsv(project: Project): string {
  const nest = computeProjectCutNesting(project);
  const rows: string[][] = [
    ['SHOP SHEET-METAL CUT LIST & NESTING SCHEDULE'],
    ['Project', project.name],
    ['Stock Sheet Size', `${nest.sheetWidth}" × ${nest.sheetHeight}"`],
    ['Total 4x8 Sheets Required', String(nest.totalSheetCount)],
    ['Used Metal Area (sq ft)', nest.totalUsedSqFt.toFixed(1)],
    ['Overall Scrap %', `${nest.overallScrapPercent.toFixed(1)}%`],
    [],
    ['Cut Piece', 'Category', 'Width (in)', 'Length (in)', 'Qty', 'Source Item'],
    ...nest.pieces.map((p) => [
      p.label,
      p.category,
      p.width.toFixed(2),
      p.height.toFixed(2),
      String(p.qty),
      p.sourceItem,
    ]),
  ];
  return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
}
