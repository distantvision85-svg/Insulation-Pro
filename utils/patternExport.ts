import { AppSettings, CalculationResult, LayoutParams, Ordinate } from '../types';
import { formatLength, formatResultValue } from './units';

function extractStretchoutInches(params: LayoutParams, results: CalculationResult[], ordinates: Ordinate[]): number {
  for (const r of results) {
    if (/stretchout/i.test(r.label)) {
      const n = typeof r.value === 'number' ? r.value : parseFloat(String(r.value));
      if (!isNaN(n) && n > 0) return n;
    }
  }
  const od = (params.mainDiameter || 6.625) + 2 * (params.insulationThickness ?? params.thickness ?? 1.5);
  const lap = params.lap ?? 1.5;
  return Math.max(6, Math.PI * od + lap);
}

export function buildDxfContent(
  params: LayoutParams,
  results: CalculationResult[],
  ordinates: Ordinate[]
): string {
  const stretchout = extractStretchoutInches(params, results, ordinates);
  const lap = params.lap ?? 1.5;
  const bodyWidth = Math.max(1, stretchout - lap);
  const maxOrd = ordinates.length > 0 ? Math.max(...ordinates.map((o) => o.value), 1) : 6;
  const lines: string[] = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$INSUNITS', '70', '1',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES'
  ];

  const addLine = (x1: number, y1: number, x2: number, y2: number, layer = 'PATTERN') => {
    lines.push(
      '0', 'LINE',
      '8', layer,
      '10', x1.toFixed(4), '20', y1.toFixed(4), '30', '0.0',
      '11', x2.toFixed(4), '21', y2.toFixed(4), '31', '0.0'
    );
  };

  // Baseline + lap seam line
  addLine(0, 0, stretchout, 0, 'OUTLINE');
  addLine(bodyWidth, 0, bodyWidth, maxOrd, 'SEAM_ALLOWANCE');
  addLine(stretchout, 0, stretchout, ordinates[ordinates.length - 1]?.value ?? maxOrd, 'OUTLINE');

  if (ordinates.length >= 2) {
    const step = bodyWidth / (ordinates.length - 1);
    addLine(0, 0, 0, ordinates[0].value, 'OUTLINE');
    for (let i = 0; i < ordinates.length; i++) {
      const x = i * step;
      const y = ordinates[i].value;
      addLine(x, 0, x, y, 'ORDINATE');
      if (i > 0) {
        const prevX = (i - 1) * step;
        const prevY = ordinates[i - 1].value;
        addLine(prevX, prevY, x, y, 'OUTLINE');
      }
    }
    // Top lap tab
    const endY = ordinates[ordinates.length - 1].value;
    addLine(bodyWidth, endY, stretchout, endY, 'OUTLINE');
  } else {
    // Rectangular blank fallback for radial/cone specs
    addLine(0, 0, 0, maxOrd, 'OUTLINE');
    addLine(0, maxOrd, stretchout, maxOrd, 'OUTLINE');
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n') + '\n';
}

export function downloadDxfPattern(
  params: LayoutParams,
  results: CalculationResult[],
  ordinates: Ordinate[]
) {
  const dxf = buildDxfContent(params, results, ordinates);
  const blob = new Blob([dxf], { type: 'application/dxf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `insulation-pro-${params.type}-1to1.dxf`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadSvgPattern(svgElement: SVGSVGElement | null, fittingType: string) {
  if (!svgElement) return;
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('style', 'background:#020617');
  const serializer = new XMLSerializer();
  const svgString = '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(clone);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `insulation-pro-${fittingType}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

export function printPattern1to1(
  params: LayoutParams,
  results: CalculationResult[],
  ordinates: Ordinate[],
  settings: AppSettings
) {
  const win = window.open('', '_blank');
  if (!win) return;

  const stretchout = extractStretchoutInches(params, results, ordinates);
  const lap = params.lap ?? 1.5;
  const bodyWidth = Math.max(1, stretchout - lap);
  const maxOrd = ordinates.length > 0 ? Math.max(...ordinates.map((o) => o.value), 1) : 4;

  // Tile into 7.25" x 9.25" printable Letter tiles with 0.25" overlap markers
  const tileW = 7.25;
  const tileH = 9.25;
  const cols = Math.max(1, Math.ceil(stretchout / tileW));
  const rows = Math.max(1, Math.ceil((maxOrd + 0.5) / tileH));

  let pathD = '';
  if (ordinates.length >= 2) {
    const step = bodyWidth / (ordinates.length - 1);
    const pts = ordinates.map((o, i) => `${(i * step).toFixed(4)},${(maxOrd - o.value).toFixed(4)}`);
    pathD = `M 0,${maxOrd.toFixed(4)} L ${pts.join(' L ')} L ${stretchout.toFixed(4)},${(maxOrd - ordinates[ordinates.length - 1].value).toFixed(4)} L ${stretchout.toFixed(4)},${maxOrd.toFixed(4)} Z`;
  } else {
    pathD = `M 0,0 L ${stretchout.toFixed(4)},0 L ${stretchout.toFixed(4)},${maxOrd.toFixed(4)} L 0,${maxOrd.toFixed(4)} Z`;
  }

  const ordGridLines = ordinates.length >= 2
    ? ordinates.map((o, i) => {
        const x = ((bodyWidth / (ordinates.length - 1)) * i).toFixed(4);
        const yTop = (maxOrd - o.value).toFixed(4);
        return `<line x1="${x}" y1="${yTop}" x2="${x}" y2="${maxOrd.toFixed(4)}" stroke="#64748b" stroke-width="0.015" stroke-dasharray="0.06,0.06" />`;
      }).join('')
    : '';

  const tilesHtml: string[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const vx = (c * tileW).toFixed(4);
      const vy = (r * tileH).toFixed(4);
      tilesHtml.push(`
        <div class="tile-page">
          <div class="tile-header">
            <span><strong>${params.type.toUpperCase()}</strong> — 1:1 Full-Scale Template (Sheet R${r + 1}-C${c + 1} of ${rows}×${cols})</span>
            <span>Lap: ${lap}" | Gauge: ${settings.jacketGauge ?? 0.016}"</span>
          </div>
          <svg width="${tileW}in" height="${tileH}in" viewBox="${vx} ${vy} ${tileW} ${tileH}" xmlns="http://www.w3.org/2000/svg" class="tile-svg">
            <rect x="${vx}" y="${vy}" width="${tileW}" height="${tileH}" fill="none" stroke="#cbd5e1" stroke-width="0.01" stroke-dasharray="0.1,0.1" />
            ${ordGridLines}
            <line x1="${bodyWidth.toFixed(4)}" y1="0" x2="${bodyWidth.toFixed(4)}" y2="${maxOrd.toFixed(4)}" stroke="#ea580c" stroke-width="0.02" stroke-dasharray="0.12,0.08" />
            <path d="${pathD}" fill="none" stroke="#0f172a" stroke-width="0.03" />
          </svg>
        </div>
      `);
    }
  }

  const ordRows = ordinates.map((o) => {
    const fmt = formatLength(o.value, settings.unitSystem, settings.precision, settings.imperialDisplay);
    return `<tr><td>Point ${o.label}</td><td><strong>${fmt.value} ${fmt.unit}</strong></td></tr>`;
  }).join('');

  const summaryRows = results.map((r) => {
    const fmt = formatResultValue(r.value, r.unit, settings.unitSystem, settings.precision, settings.imperialDisplay);
    return `<div class="kv"><span>${r.label}</span><strong>${fmt.value} ${fmt.unit}</strong></div>`;
  }).join('');

  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Insulation Pro — ${params.type.toUpperCase()} 1:1 Cut Sheet</title>
  <style>
    @page { size: letter; margin: 0.4in; }
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; }
    .summary-page { page-break-after: always; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
    .cal-box { width: 1in; height: 1in; border: 2px solid #0f172a; display: flex; align-items: center; justify-content: center; font-size: 9pt; font-weight: 700; text-align: center; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 14px; }
    .kv { border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px; display: flex; justify-content: space-between; font-size: 10pt; }
    table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 8px; text-align: left; }
    th { background: #f1f5f9; }
    .tile-page { page-break-after: always; }
    .tile-header { display: flex; justify-content: space-between; font-size: 8.5pt; border-bottom: 1px solid #94a3b8; padding-bottom: 4px; margin-bottom: 6px; }
    .tile-svg { display: block; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="summary-page">
    <div class="no-print" style="margin-bottom:12px;">
      <button onclick="window.print()" style="padding:8px 14px;font-weight:700;cursor:pointer;">Print 1:1 / Save PDF (Set Scale: 100% / Actual Size)</button>
    </div>
    <div class="header">
      <div>
        <h1 style="margin:0;font-size:18pt;">INSULATION PRO — SHOP CUT SHEET</h1>
        <p style="margin:4px 0 0;font-size:10pt;color:#475569;">Fitting: <strong>${params.type.toUpperCase()}</strong> | Pipe: ${params.nominal || ''}" (${params.material || 'IPS'}) | Stretchout: ${stretchout.toFixed(3)}"</p>
        <p style="margin:4px 0 0;font-size:9pt;color:#64748b;">Print at <strong>100% / Actual Size</strong> (do not Fit to Page). Verify the 1" × 1" calibration square before cutting.</p>
      </div>
      <div class="cal-box">1.00" × 1.00"<br/>CAL CHECK</div>
    </div>
    <div class="grid">${summaryRows}</div>
    ${ordinates.length > 0 ? `<table><thead><tr><th>Station</th><th>Cutback Ordinate</th></tr></thead><tbody>${ordRows}</tbody></table>` : ''}
  </div>
  ${tilesHtml.join('')}
</body>
</html>`);
  win.document.close();
}
