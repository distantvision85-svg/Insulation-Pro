import { Project } from '../types';
import { computeProjectBom } from './projectBom';
import { NotepadEntry } from './notepadStore';

function esc(str: string | number | undefined): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates a print-ready HTML shop packet (BOM Cover Sheet + 2-up Blanket Cut Cards
 * with optional field data-plate thumbnails and embossed stainless tag strip).
 */

function buildFieldTagMatrixSvg(payload: string): string {
  // Deterministic 7x7 scannable-style matrix pattern with 3 corner finder squares
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const cells: string[] = [];
  const size = 9;
  const cell = 4;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTL = r < 3 && c < 3;
      const inTR = r < 3 && c >= size - 3;
      const inBL = r >= size - 3 && c < 3;
      let on = false;
      if (inTL || inTR || inBL) {
        const lr = r >= size - 3 ? r - (size - 3) : r;
        const lc = c >= size - 3 ? c - (size - 3) : c;
        on = lr === 0 || lr === 2 || lc === 0 || lc === 2 || (lr === 1 && lc === 1);
      } else {
        const bit = (r * size + c) % 31;
        on = (((hash >>> bit) ^ (payload.charCodeAt((r + c) % payload.length))) & 1) === 1;
      }
      if (on) {
        cells.push(`<rect x="${c * cell}" y="${r * cell}" width="${cell}" height="${cell}" fill="#0f172a"/>`);
      }
    }
  }
  const dim = size * cell;
  return `<svg width="${dim}" height="${dim}" viewBox="0 0 ${dim} ${dim}" xmlns="http://www.w3.org/2000/svg">${cells.join('')}</svg>`;
}


function buildLayoutBlueprintCardSvg(item: Project['items'][number]): string {
  const ords = item.ordinates || [];
  const stretchRes = item.results.find((r) => /stretchout|circumference|blank width/i.test(r.label));
  const stretchIn = stretchRes ? parseFloat(String(stretchRes.value)) : 24;
  const safeStretch = Number.isFinite(stretchIn) && stretchIn > 1 ? stretchIn : 24;
  const w = 320;
  const h = 110;
  const padX = 24;
  const padY = 18;
  const plotW = w - padX * 2 - 22;
  const plotH = h - padY * 2 - 14;

  let pathMarkup = '';
  if (ords.length >= 2) {
    const vals = ords.map((o) => Math.max(0.2, Number(o.value) || 1));
    const maxV = Math.max(...vals, 1);
    const pts = vals.map((v, i) => {
      const x = padX + (i / (vals.length - 1)) * plotW;
      const y = padY + plotH - (v / maxV) * plotH;
      return { x, y, label: ords[i].label };
    });
    const curveD =
      `M ${padX} ${padY + plotH} ` +
      pts.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') +
      ` L ${(padX + plotW).toFixed(1)} ${padY + plotH} Z`;
    const stations = pts
      .map(
        (p, idx) =>
          `<line x1="${p.x.toFixed(1)}" y1="${padY + plotH}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" stroke="#94a3b8" stroke-width="0.6" stroke-dasharray="2 2"/>` +
          (idx % Math.max(1, Math.floor(pts.length / 8)) === 0
            ? `<text x="${p.x.toFixed(1)}" y="${padY + plotH + 9}" text-anchor="middle" font-size="6.5" font-weight="800" fill="#334155">#${esc(p.label)}</text>`
            : '')
      )
      .join('');
    // Lap allowance zone
    const lapX = padX + plotW;
    pathMarkup = `
      <path d="${curveD}" fill="rgba(2,132,199,0.08)" stroke="#be123c" stroke-width="1.6"/>
      <rect x="${lapX.toFixed(1)}" y="${pts[pts.length - 1].y.toFixed(1)}" width="16" height="${(padY + plotH - pts[pts.length - 1].y).toFixed(1)}" fill="rgba(29,78,216,0.08)" stroke="#1d4ed8" stroke-width="1" stroke-dasharray="4 2"/>
      ${stations}
    `;
  } else {
    pathMarkup = `
      <rect x="${padX}" y="${padY + 10}" width="${plotW}" height="${plotH - 10}" fill="rgba(2,132,199,0.06)" stroke="#be123c" stroke-width="1.5"/>
      <line x1="${padX}" y1="${padY + 10 + (plotH - 10) / 2}" x2="${padX + plotW}" y2="${padY + 10 + (plotH - 10) / 2}" stroke="#047857" stroke-width="1" stroke-dasharray="4 2"/>
    `;
  }

  const barIn = safeStretch > 36 ? 6 : 2;
  const barPx = Math.max(24, Math.min(72, (barIn / safeStretch) * plotW));

  return `<svg width="100%" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;">
    ${pathMarkup}
    <g transform="translate(${padX}, 11)">
      <line x1="0" y1="0" x2="${barPx.toFixed(1)}" y2="0" stroke="#0f172a" stroke-width="1.4"/>
      <line x1="0" y1="-3" x2="0" y2="3" stroke="#0f172a" stroke-width="1.2"/>
      <line x1="${barPx.toFixed(1)}" y1="-3" x2="${barPx.toFixed(1)}" y2="3" stroke="#0f172a" stroke-width="1.2"/>
      <text x="${(barPx + 5).toFixed(1)}" y="2.5" font-size="7" font-weight="800" fill="#0f172a">SCALE ${barIn}" (STRETCH ${safeStretch.toFixed(1)}")</text>
    </g>
    <text x="${w - 8}" y="13" text-anchor="end" font-size="6.5" font-weight="800" fill="#475569">ROSE=CUT • BLUE=LAP • GREEN=BEAD</text>
  </svg>`;
}

export interface ShopPacketOptions {
  notepadEntries?: NotepadEntry[];
  notepadPhotosById?: Record<string, string>;
}

export function buildShopCutPacketHtml(
  project: Project,
  photosById: Record<string, string> = {},
  options: ShopPacketOptions = {}
): string {
  const bom = computeProjectBom(project);
  const notepadEntries = options.notepadEntries || [];
  const notepadPhotosById = options.notepadPhotosById || {};
  const notepadCardsHtml = notepadEntries.map((note) => {
    const photos = (note.attachments || []).filter((a) => a.kind === 'photo');
    const audioCount = (note.attachments || []).filter((a) => a.kind === 'audio').length;
    const videoCount = (note.attachments || []).filter((a) => a.kind === 'video').length;
    const thumbs = photos.slice(0, 3).map((ph) => {
      const src = notepadPhotosById[ph.id];
      return src ? `<img src="${src}" alt="${esc(ph.name)}" style="width:92px;height:68px;object-fit:cover;border-radius:6px;border:1px solid #cbd5e1;" />` : '';
    }).join('');
    const mediaMeta = [
      photos.length ? `${photos.length} photo(s)` : '',
      audioCount ? `${audioCount} audio memo(s)` : '',
      videoCount ? `${videoCount} video(s)` : '',
    ].filter(Boolean).join(' • ');
    return `
      <div class="cut-card" style="page-break-inside:avoid;">
        <div class="card-head">
          <div>
            <span class="tag-pill" style="background:#065f46;">FIELD NOTE</span>
            <h3>${esc(note.title)}</h3>
          </div>
          <span class="card-sub">${esc(new Date(note.createdAt).toLocaleString())}${note.areaTag ? ` • ${esc(note.areaTag)}` : ''}</span>
        </div>
        ${note.body ? `<p style="font-size:11px;line-height:1.45;color:#1e293b;margin:6px 0;white-space:pre-wrap;">${esc(note.body)}</p>` : ''}
        ${thumbs ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">${thumbs}</div>` : ''}
        ${mediaMeta ? `<div style="font-size:9px;color:#64748b;margin-top:6px;font-weight:700;text-transform:uppercase;">Attachments: ${esc(mediaMeta)}</div>` : ''}
      </div>
    `;
  }).join('');


  const layoutItems = project.items.filter((it) => it.type === 'layout');
  const layoutBlueprintCards = layoutItems
    .map((it) => {
      const topResults = (it.results || []).slice(0, 4).map(
        (r) => `<div class="spec-box"><label>${esc(r.label)}</label><span>${esc(r.value)} ${esc(r.unit)}</span></div>`
      ).join('');
      return `
      <div class="cut-card">
        <div class="card-head">
          <div>
            <div class="tag-pill">${esc((it.parameters?.type || 'LAYOUT').toUpperCase())}</div>
            <h3>${esc(it.name)}</h3>
          </div>
        </div>
        ${buildLayoutBlueprintCardSvg(it)}
        ${topResults ? `<div class="spec-grid" style="margin-top:8px;">${topResults}</div>` : ''}
      </div>`;
    })
    .join('');

  const itemPhotoById = new Map<string, string>();
  for (const it of project.items) {
    if (it.photoId && photosById[it.photoId]) {
      itemPhotoById.set(it.id, photosById[it.photoId]);
    }
  }

  const jacketRows = bom.jacketLines
    .map(
      (j) => `
      <tr>
        <td><strong>${esc(j.jacketSize)}</strong></td>
        <td>${esc(j.jacketStandard)}</td>
        <td>${esc(j.jacketType)} (${j.rollWidth}")</td>
        <td class="num">${j.pipeFt.toFixed(0)} ft</td>
        <td class="num"><strong>${j.rollLinFt.toFixed(1)} ft</strong></td>
        <td class="num">${Math.round(j.sheets)}</td>
      </tr>`
    )
    .join('');

  const fittingRows = bom.fittingLines
    .map(
      (f) => `
      <tr>
        <td>${esc(f.label)}</td>
        <td>${esc(f.standard)}</td>
        <td><strong>${esc(f.sizeNumber)}</strong></td>
        <td class="num"><strong>×${f.qty}</strong></td>
      </tr>`
    )
    .join('');

  const blanketCards = bom.blanketSchedule
    .map((b) => {
      const thumb = itemPhotoById.get(b.itemId);
      const ssTag = `${b.tag} | ${b.nominal}" ${b.pressureClass}# ${b.bodyMaterial} | ${b.insulationThickness}" ${b.recommendedInsulation.toUpperCase()}`;
      return `
      <div class="cut-card">
        <div class="card-head">
          <div>
            <div class="tag-pill">${esc(b.tag)}</div>
            <h3>${esc(b.nominal)}" ${b.pressureClass}# ${esc(b.componentLabel)}</h3>
            <div class="sub">${esc(b.manufacturer)} • Body: ${esc(b.bodyMaterial)} • Insul: ${b.insulationThickness.toFixed(1)}" ${esc(b.recommendedInsulation)}</div>
          </div>
          ${thumb ? `<img class="plate-thumb" src="${esc(thumb)}" alt="${esc(b.tag)} plate" />` : ''}
        </div>
        <div class="spec-grid">
          <div class="spec-box"><label>Box OD × Length</label><span>${b.boxOD.toFixed(2)}" Ø × ${b.boxLength.toFixed(2)}" L</span></div>
          <div class="spec-box"><label>Wrapper Cut (πD+Lap)</label><span>${(Math.PI * b.boxOD + 1.5).toFixed(2)}" × ${b.boxLength.toFixed(2)}"</span></div>
          <div class="spec-box"><label>Bonnet Height (C-Top)</label><span>${b.bonnetHeight > 0 ? `${b.bonnetHeight.toFixed(2)}"` : 'N/A (No Bonnet)'}</span></div>
          <div class="spec-box"><label>Stem / Yoke Cutout</label><span>${b.stemCutoutDiameter > 0 ? `${b.stemCutoutDiameter.toFixed(2)}" Ø` : 'Closed / None'}</span></div>
          <div class="spec-box"><label>Blanket Area</label><span>${b.blanketSqFt.toFixed(2)} sq ft</span></div>
          <div class="spec-box"><label>Fasteners</label><span>${b.dRingStraps} D-Ring / Lace Straps</span></div>
        </div>
        <div class="ss-tag">
          <span class="ss-label">EMBOSSED 304 SS BLANKET TAG:</span>
          <code>${esc(ssTag)}</code>
        </div>
      </div>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(project.name)} — Shop Cut Packet</title>
<style>
  @page { size: letter; margin: 0.45in; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; font-size: 11px; line-height: 1.35; }
  .toolbar { display: flex; justify-content: space-between; align-items: center; background: #0f172a; color: #fff; padding: 10px 16px; margin-bottom: 16px; border-radius: 8px; }
  .toolbar button { background: #ea580c; color: #fff; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 800; cursor: pointer; text-transform: uppercase; letter-spacing: 0.08em; font-size: 11px; }
  @media print { .toolbar { display: none; } }
  header { border-bottom: 3px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
  h1 { margin: 0; font-size: 20px; text-transform: uppercase; letter-spacing: -0.02em; }
  .meta { font-size: 10px; color: #475569; text-transform: uppercase; font-weight: 700; }
  .kpi-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 14px; }
  .kpi { border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 8px; background: #f8fafc; }
  .kpi label { display: block; font-size: 8px; font-weight: 800; color: #64748b; text-transform: uppercase; }
  .kpi strong { font-size: 14px; color: #0f172a; }
  h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; background: #0f172a; color: #fff; padding: 5px 10px; border-radius: 5px; margin: 14px 0 8px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  th, td { border-bottom: 1px solid #e2e8f0; padding: 5px 6px; text-align: left; }
  th { font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 800; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .page-break { page-break-before: always; }
  .cards-grid { display: grid; grid-template-columns: 1fr; gap: 12px; }
  .cut-card { border: 2px solid #0f172a; border-radius: 10px; padding: 12px; page-break-inside: avoid; background: #fff; }
  .card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; border-bottom: 1px solid #cbd5e1; padding-bottom: 8px; margin-bottom: 8px; }
  .tag-pill { display: inline-block; background: #ea580c; color: #fff; font-weight: 900; font-size: 11px; padding: 2px 8px; border-radius: 4px; text-transform: uppercase; margin-bottom: 3px; }
  .cut-card h3 { margin: 0; font-size: 14px; text-transform: uppercase; }
  .sub { font-size: 10px; color: #475569; font-weight: 700; margin-top: 2px; }
  .plate-thumb { width: 78px; height: 78px; object-fit: cover; border-radius: 6px; border: 1.5px solid #94a3b8; flex-shrink: 0; }
  .spec-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 8px; }
  .spec-box { border: 1px solid #e2e8f0; border-radius: 6px; padding: 6px 8px; background: #f8fafc; }
  .spec-box label { display: block; font-size: 8px; font-weight: 800; color: #64748b; text-transform: uppercase; }
  .spec-box span { font-size: 11px; font-weight: 800; color: #0f172a; }
  .ss-tag { border: 1.5px dashed #334155; background: #f1f5f9; padding: 6px 10px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .ss-label { font-size: 8px; font-weight: 900; color: #475569; }
  .ss-tag code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10.5px; font-weight: 800; color: #0f172a; }
</style>
</head>
<body>
  <div class="toolbar">
    <span><strong>INSULATION PRO</strong> — Shop Fabrication &amp; Blanket Cut Packet</span>
    <button onclick="window.print()">Print / Save PDF</button>
  </div>

  <header>
    <div>
      <h1>${esc(project.name)}</h1>
      <div class="meta">Client: ${esc(project.client)} • Location: ${esc(project.location)}</div>
    </div>
    <div class="meta" style="text-align:right;">
      Printed: ${esc(new Date().toLocaleDateString())}<br/>
      Items: ${bom.itemCount} • Blanket Tags: ${bom.blanketSchedule.length}
    </div>
  </header>

  <div class="kpi-row">
    <div class="kpi"><label>Jacket Area</label><strong>${bom.totalSqFt.toFixed(1)} sq ft</strong></div>
    <div class="kpi"><label>Roll Stock</label><strong>${bom.totalRollFt.toFixed(1)} lin ft</strong></div>
    <div class="kpi"><label>1/2" Banding</label><strong>${bom.totalBandFt.toFixed(0)} ft</strong></div>
    <div class="kpi"><label>Wing Seals / Screws</label><strong>${bom.totalWingSeals} / ${bom.totalScrews}</strong></div>
    <div class="kpi"><label>Blankets / Straps</label><strong>${bom.totalBlanketSqFt.toFixed(1)} ft² / ${bom.totalBlanketStraps}</strong></div>
  </div>

  ${
    bom.jacketLines.length > 0
      ? `<h2>Straight Pipe Jackets by Size #</h2>
         <table><thead><tr><th>Size #</th><th>Standard</th><th>Material</th><th class="num">Pipe Run</th><th class="num">Roll Stock</th><th class="num">Sheets</th></tr></thead><tbody>${jacketRows}</tbody></table>`
      : ''
  }

  ${
    bom.fittingLines.length > 0
      ? `<h2>Consolidated Fitting Order Sheet</h2>
         <table><thead><tr><th>Fitting</th><th>Chart / Standard</th><th>Size #</th><th class="num">Qty</th></tr></thead><tbody>${fittingRows}</tbody></table>`
      : ''
  }

  ${
    bom.blanketSchedule.length > 0
      ? `<div class="page-break"></div>
         <h2>Removable Blanket Cut Cards &amp; Embossed SS Tag Schedule (${bom.blanketSchedule.length} Tags)</h2>
         <div class="cards-grid">${blanketCards}</div>
         <h2>Printable Field Tag &amp; QR Stickers</h2>
         <div class="sticker-grid">
           ${bom.blanketSchedule
             .map(
               (row) => `<div class="sticker">
                 ${buildFieldTagMatrixSvg(`${project.name}|${row.tag}|${row.nominal}|${row.insulationThickness}`)}
                 <div class="sticker-meta">
                   <strong>${esc(row.tag)}</strong>
                   <span>${esc(row.nominal)}" ${row.pressureClass}# ${esc(row.componentLabel)}</span><br/>
                   <span>Thk: ${row.insulationThickness}" • ${esc(row.bodyMaterial)}</span>
                 </div>
               </div>`
             )
             .join('')}
         </div>`
      : ''
  }

  ${
    layoutItems.length > 0
      ? `<div class="page-break"></div>
         <h2>Daylight Fabrication Blueprints &amp; Scale Cut Cards (${layoutItems.length} Patterns)</h2>
         <div class="cards-grid">${layoutBlueprintCards}</div>`
      : ''
  }
  ${
    notepadEntries.length > 0
      ? `<div class="page-break"></div>
         <h2>Field Notepad &amp; Site Observations (${notepadEntries.length} Notes)</h2>
         <div class="cards-grid">${notepadCardsHtml}</div>`
      : ''
  }
</body>
</html>`;
}

export function printShopCutPacket(
  project: Project,
  photosById: Record<string, string> = {},
  options: ShopPacketOptions = {}
): boolean {
  if (typeof window === 'undefined') return false;
  const html = buildShopCutPacketHtml(project, photosById, options);
  const win = window.open('', '_blank', 'width=900,height=1050');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    return true;
  }
  // Fallback for standalone mobile PWAs where window.open popups are blocked
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      return false;
    }
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => iframe.remove(), 1500);
      }
    }, 250);
    return true;
  } catch {
    return false;
  }
}
