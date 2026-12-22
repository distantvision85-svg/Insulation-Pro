import { Project, ProjectQaChecklist, QaChecklistItem, QaCheckStatus } from '../types';

export interface QaTemplateDef {
  id: string;
  name: string;
  shortLabel: string;
  standardRef: string;
  description: string;
  items: Array<{
    category: string;
    title: string;
    specRef?: string;
  }>;
}

export const QA_CHECKLIST_TEMPLATES: QaTemplateDef[] = [
  {
    id: 'nia-hot-steam',
    name: 'Hot Pipe & Steam Insulation QA',
    shortLabel: 'Hot / Steam',
    standardRef: 'NIA / ASTM C585 & C1729',
    description: 'Standard mechanical insulation hold & witness points for hot process, steam, and condensate piping.',
    items: [
      { category: 'Prep & Fit', title: 'Pipe surface dry, clean, and free of oil/loose rust prior to install', specRef: 'ASTM C585' },
      { category: 'Prep & Fit', title: 'Insulation material, density, and wall thickness match line spec', specRef: 'Line List' },
      { category: 'Insulation', title: 'Longitudinal & circumferential joints tightly butted with zero air gaps', specRef: 'NIA Sec. 3' },
      { category: 'Insulation', title: 'Multi-layer joints staggered (min. 6" axial, 90° circumferential)', specRef: 'Multi-Layer' },
      { category: 'Securement', title: 'SS bands / tie-wire spaced 9"–12" OC (min. 3 per 36" section)', specRef: 'Securement' },
      { category: 'Jacketing', title: 'Metal jacket gauge, alloy, and moisture barrier match spec', specRef: 'ASTM C1729' },
      { category: 'Jacketing', title: 'Longitudinal lap seams oriented downward (4 or 8 o’clock watershed)', specRef: 'Watershed' },
      { category: 'Jacketing', title: 'Minimum 2" circumferential & longitudinal overlap with 6"–8" screw/band spacing', specRef: 'Lap Spec' },
      { category: 'Details', title: 'Expansion/contraction joints installed per hot-service thermal growth', specRef: 'Expansion' },
      { category: 'Weatherproofing', title: 'Penetrations, hangers, valve stems, and terminations caulked watertight', specRef: 'Weatherproof' },
    ],
  },
  {
    id: 'cryo-vapor-barrier',
    name: 'Cold / Cryogenic Vapor-Barrier QA',
    shortLabel: 'Cold / Cryo',
    standardRef: 'ASTM C552 / NIA Cold Service',
    description: 'Zero-breach vapor retarder and condensation-control inspection for chilled water, refrigeration, and cryogenic lines.',
    items: [
      { category: 'Prep & Fit', title: 'Pipe surface dry, frost-free, and primed/coated per CUI spec', specRef: 'CUI / Prep' },
      { category: 'Vapor Seal', title: 'All longitudinal & butt joints fully sealed with compatible joint sealant', specRef: 'ASTM C552' },
      { category: 'Vapor Seal', title: 'Vapor stops installed every 15’–21’ and at all fittings/valves/flanges', specRef: 'Vapor Stop' },
      { category: 'Mastic', title: 'Vapor-barrier mastic applied at specified wet-film thickness with mesh embedment', specRef: 'Mastic / Mesh' },
      { category: 'Supports', title: 'High-density insulated pipe supports & galvanized shields installed at hangers', specRef: 'Hangers' },
      { category: 'Jacketing', title: 'ZERO screws/rivets penetrating vapor barrier (bands + springs only)', specRef: 'No Punctures' },
      { category: 'Jacketing', title: 'Jacketing overlaps ≥ 2" and caulked continuously at seams and terminations', specRef: 'Weatherproof' },
      { category: 'Final Check', title: 'No visible cold bridges, sweating, or frost spots under operating load', specRef: 'Commissioning' },
    ],
  },
  {
    id: 'removable-blanket-qa',
    name: 'Removable Blanket & Valve Box QA',
    shortLabel: 'Blankets / Valves',
    standardRef: 'ASTM C1695',
    description: 'Inspection checklist for removable/reusable insulation pads, valve boxes, and flange covers.',
    items: [
      { category: 'Identification', title: 'Embossed SS ID tag matches equipment/valve tag number & drawing', specRef: 'ASTM C1695' },
      { category: 'Construction', title: 'Inner liner, core mat, outer jacketing, and high-temp thread match temp rating', specRef: 'Materials' },
      { category: 'Fitment', title: 'Full coverage of valve body, bonnet neck, and flange bolts without binding stem', specRef: 'Fitment' },
      { category: 'Securement', title: 'D-rings, lacing wire, or buckles tensioned snugly with weatherflap overlapping seam', specRef: 'Closure' },
      { category: 'Drainage', title: 'Low-point drain grommet / weep hole unobstructed and oriented downward', specRef: 'Drainage' },
      { category: 'Access', title: 'Actuator, grease fittings, pressure gauges, and nameplate remain accessible', specRef: 'Operations' },
    ],
  },
];

export function createChecklistFromTemplate(templateId: string, now = Date.now()): ProjectQaChecklist {
  const tpl = QA_CHECKLIST_TEMPLATES.find(t => t.id === templateId) || QA_CHECKLIST_TEMPLATES[0];
  const items: QaChecklistItem[] = tpl.items.map((item, idx) => ({
    id: `qa-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    category: item.category,
    title: item.title,
    specRef: item.specRef,
    status: 'pending',
    updatedAt: now,
  }));
  return {
    id: `chk-${now}-${Math.random().toString(36).slice(2, 6)}`,
    templateId: tpl.id,
    name: tpl.name,
    items,
    createdAt: now,
  };
}

export interface QaSummaryStats {
  total: number;
  passed: number;
  failed: number;
  na: number;
  pending: number;
  completedPct: number;
  isReadyToSignOff: boolean;
}

export function summarizeQaChecklist(checklist: ProjectQaChecklist): QaSummaryStats {
  const total = checklist.items.length;
  let passed = 0;
  let failed = 0;
  let na = 0;
  let pending = 0;

  for (const item of checklist.items) {
    if (item.status === 'pass') passed += 1;
    else if (item.status === 'fail') failed += 1;
    else if (item.status === 'na') na += 1;
    else pending += 1;
  }

  const resolved = passed + failed + na;
  const completedPct = total > 0 ? Math.round((resolved / total) * 100) : 0;
  const isReadyToSignOff = total > 0 && pending === 0 && failed === 0;

  return { total, passed, failed, na, pending, completedPct, isReadyToSignOff };
}

export function cycleQaStatus(status: QaCheckStatus): QaCheckStatus {
  if (status === 'pending') return 'pass';
  if (status === 'pass') return 'fail';
  if (status === 'fail') return 'na';
  return 'pending';
}

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildQaReportHtml(project: Project, checklist: ProjectQaChecklist): string {
  const stats = summarizeQaChecklist(checklist);
  const statusLabel = (s: QaCheckStatus) =>
    s === 'pass' ? 'PASS' : s === 'fail' ? 'FAIL (PUNCH)' : s === 'na' ? 'N/A' : 'PENDING';
  const statusColor = (s: QaCheckStatus) =>
    s === 'pass' ? '#047857' : s === 'fail' ? '#be123c' : s === 'na' ? '#475569' : '#b45309';

  const rows = checklist.items
    .map((item, idx) => {
      const linked = item.linkedItemId ? project.items.find(i => i.id === item.linkedItemId)?.name : '';
      return `<tr>
        <td style="text-align:center;font-weight:700;">${idx + 1}</td>
        <td><strong>${escapeHtml(item.category)}</strong>${item.specRef ? `<div style="font-size:11px;color:#475569;">${escapeHtml(item.specRef)}</div>` : ''}</td>
        <td>${escapeHtml(item.title)}${linked ? `<div style="font-size:11px;color:#0369a1;">Line/Item: ${escapeHtml(linked)}</div>` : ''}${item.note ? `<div style="font-size:11px;color:#9f1239;margin-top:2px;">Note: ${escapeHtml(item.note)}</div>` : ''}</td>
        <td style="text-align:center;font-weight:800;color:${statusColor(item.status)};">${statusLabel(item.status)}</td>
      </tr>`;
    })
    .join('');

  const signedDate = checklist.signedOffAt ? new Date(checklist.signedOffAt).toLocaleString() : 'Unsigned / Open';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>QA Inspection Report — ${escapeHtml(project.name)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 24px; }
  .hdr { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #0f172a; padding-bottom:12px; margin-bottom:16px; }
  .meta { font-size:13px; color:#334155; line-height:1.5; }
  .kpis { display:grid; grid-template-columns: repeat(4, 1fr); gap:10px; margin-bottom:16px; }
  .kpi { border:1px solid #cbd5e1; border-radius:8px; padding:10px; text-align:center; }
  .kpi .v { font-size:20px; font-weight:800; }
  .kpi .l { font-size:11px; text-transform:uppercase; color:#475569; font-weight:700; }
  table { width:100%; border-collapse:collapse; font-size:13px; }
  th, td { border:1px solid #cbd5e1; padding:8px; vertical-align:top; }
  th { background:#f1f5f9; text-align:left; font-size:11px; text-transform:uppercase; }
  .signoff { margin-top:20px; border:1.5px solid #0f172a; border-radius:8px; padding:14px; display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  @media print { body { margin: 10mm; } }
</style>
</head>
<body>
  <div class="hdr">
    <div>
      <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#c2410c;">Insulation Pro • QA / QC Inspection Sheet</div>
      <h1 style="margin:4px 0 0;font-size:20px;">${escapeHtml(checklist.name)}</h1>
    </div>
    <div class="meta" style="text-align:right;">
      <div><strong>Project:</strong> ${escapeHtml(project.name)}</div>
      <div><strong>Client:</strong> ${escapeHtml(project.client || '—')}</div>
      <div><strong>Location:</strong> ${escapeHtml(project.location || '—')}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="v" style="color:#047857;">${stats.passed}</div><div class="l">Passed</div></div>
    <div class="kpi"><div class="v" style="color:#be123c;">${stats.failed}</div><div class="l">Failed / Punch</div></div>
    <div class="kpi"><div class="v" style="color:#475569;">${stats.na}</div><div class="l">N/A</div></div>
    <div class="kpi"><div class="v">${stats.completedPct}%</div><div class="l">Completed</div></div>
  </div>

  <table>
    <thead>
      <tr><th style="width:36px;">#</th><th style="width:140px;">Category</th><th>Inspection Hold / Witness Point</th><th style="width:110px;text-align:center;">Status</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="signoff">
    <div><strong>Inspector / Foreman:</strong> ${escapeHtml(checklist.inspectorName || '_______________________')}</div>
    <div><strong>Sign-Off Status:</strong> ${escapeHtml(signedDate)}</div>
  </div>
</body>
</html>`;
}
