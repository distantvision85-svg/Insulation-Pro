import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { MetalSheet, DimensionLine, DraftLabel, Wireframe3D, ZoomText } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { unfoldSquareToRoundPattern } from '../../../utils/triangulation';
import { Vec3, circleXZ } from '../../../utils/wireframe3d';
import NumericInput from '../../../components/NumericInput';
import { formatLapOption, getInsulationThicknessOptions } from '../../../utils/units';
import { Box, ChevronDown, Layers } from 'lucide-react';

const COLORS = {
  HEADER: "#cbd5e1",
  BRANCH_ARC: "#f97316",
  INTERSECT: "#f43f5e",
  PROJECTION: "#38bdf8",
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#38bdf8",
  DIM: "#94a3b8",
  AXIS: "rgba(255, 255, 255, 0.25)",
};

export const SquareToRoundModule: LayoutModule = {
  type: 'square-to-round',
  label: 'Square to Round Transition',
  procedure: DRAFTING_DATABASE['square-to-round'] || {
    method: 'Triangulation',
    steps: [
      { phase: 'Descriptive', title: "Base Geometry", description: "Draft the square base and circular top." },
      { phase: 'Projection', title: "True Lengths", description: "Calculate true distance from base corners to top circular points." }
    ]
  },

  calculate: (params) => {
    const insul = Math.max(0, params.insulationThickness ?? 0);
    const baseW = (params.sideLength || 10) + (2 * insul);
    const baseL = (params.sideWidth || 10) + (2 * insul);
    const topD = (params.branchDiameter || 6) + (2 * insul);
    const h = Math.max(0.5, params.height || 12);
    const offX = params.offset || 0;
    const r = topD / 2;
    const ordCount = Math.max(8, Math.round((params.ordinateCount || 12) / 4) * 4);
    const divStep = (Math.PI * topD) / ordCount;
    const ordinates = [];

    // Quadrant-accurate corner mapping: Q1 (+W/2,+L/2), Q2 (-W/2,+L/2), Q3 (-W/2,-L/2), Q4 (+W/2,-L/2)
    for (let i = 0; i <= ordCount; i++) {
      const phi = ((i * 360) / ordCount) * (Math.PI / 180);
      const tx = r * Math.cos(phi) + offX;
      const ty = r * Math.sin(phi);
      const cx = Math.cos(phi) >= -1e-9 ? baseW / 2 : -baseW / 2;
      const cy = Math.sin(phi) >= -1e-9 ? baseL / 2 : -baseL / 2;
      const trueLen = Math.sqrt(Math.pow(cx - tx, 2) + Math.pow(cy - ty, 2) + Math.pow(h, 2));
      ordinates.push({ index: i, label: i.toString(), value: trueLen, phi, chordValue: divStep });
    }

    return {
      results: [
        { label: 'Max Corner-Point TL', value: Math.max(...ordinates.map(o => o.value)).toFixed(3), unit: 'in' },
        { label: 'Min Corner-Point TL', value: Math.min(...ordinates.map(o => o.value)).toFixed(3), unit: 'in' },
        { label: 'Top Arc Step', value: divStep.toFixed(3), unit: 'in' },
        { label: 'Base Perimeter (Insul)', value: (baseW * 2 + baseL * 2).toFixed(2), unit: 'in' },
        { label: 'Top Circumference', value: (Math.PI * topD).toFixed(2), unit: 'in' }
      ],
      ordinates,
      validation: { isFeasible: true, metrics: [] }
    };
  },

  Inputs: ({ params, setParams, settings }) => (
    <div className="space-y-6 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-6">
        <div className="flex items-center gap-2 px-1">
          <Box className="w-4 h-4 text-indigo-400" />
          <label className="text-[11px] font-black text-white uppercase tracking-widest">Base Plane</label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Width (X)</label>
            <NumericInput min={1} value={params.sideLength ?? 10} onChange={v => setParams({ ...params, sideLength: v })} className="w-full bg-slate-800 p-4 rounded-2xl text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Length (Y)</label>
            <NumericInput min={1} value={params.sideWidth ?? 10} onChange={v => setParams({ ...params, sideWidth: v })} className="w-full bg-slate-800 p-4 rounded-2xl text-white border border-white/5 outline-none" />
          </div>
        </div>
      </div>
      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-6">
        <div className="flex items-center gap-2 px-1">
          <Layers className="w-4 h-4 text-cyan-400" />
          <label className="text-[11px] font-black text-white uppercase tracking-widest">Top Interface</label>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Top OD</label>
            <NumericInput min={1} value={params.branchDiameter ?? 6} onChange={v => setParams({ ...params, branchDiameter: v })} className="w-full bg-slate-800 p-3 rounded-2xl text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Height</label>
            <NumericInput min={0.5} value={params.height ?? 12} onChange={v => setParams({ ...params, height: v })} className="w-full bg-slate-800 p-3 rounded-2xl text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-500 uppercase ml-1">Insulation</label>
            <div className="relative">
              <select
                value={params.insulationThickness ?? 0}
                onChange={e => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })}
                className="w-full bg-slate-800 p-3 pr-7 rounded-2xl text-white border border-white/5 appearance-none outline-none"
              >
                {getInsulationThicknessOptions(params.insulationThickness ?? 0).map((v) => (
                  <option key={v} value={v}>
                    {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params }) => {
    const insul = Math.max(0, params.insulationThickness ?? 0);
    const baseW = (params.sideLength || 10) + (2 * insul);
    const baseL = (params.sideWidth || 10) + (2 * insul);
    const topD = (params.branchDiameter || 6) + (2 * insul);
    const h = Math.max(0.5, params.height || 12);
    const offX = params.offset || 0;
    const scale = 100 / Math.max(baseW, baseL, h, 14);
    const sW = baseW * scale;
    const sL = baseL * scale;
    const sR = (topD / 2) * scale;
    const sH = h * scale;
    const sOff = offX * scale;

    if (view === DraftView.ELEVATION) {
      return (
        <g transform="translate(0, 45)">
          <MetalSheet d={`M ${-sW / 2} 0 L ${sW / 2} 0 L ${sOff + sR} ${-sH} L ${sOff - sR} ${-sH} Z`} />
          <line x1={0} y1={10} x2={sOff} y2={-sH - 10} stroke={COLORS.AXIS} strokeWidth="0.8" strokeDasharray="6 3" />
          <DimensionLine x1={-sW / 2} y1={16} x2={sW / 2} y2={16} label={`Base: ${baseW.toFixed(1)}"`} color={COLORS.DIM} />
          <DimensionLine x1={sOff - sR} y1={-sH - 14} x2={sOff + sR} y2={-sH - 14} label={`Top OD: ${topD.toFixed(1)}"`} color={COLORS.TEXT_ORANGE} />
          <DraftLabel id="squareToRound-lbl-1" x={Math.max(sW / 2, sOff + sR) + 10} y={-sH / 2} text={`H: ${h.toFixed(1)}"${offX !== 0 ? ` • Off ${offX.toFixed(1)}"` : ''}`} fontSize={7.5} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="squareToRound-lbl-2" x={0} y={40} text="Transition Elevation" fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      const corners: [number, number, string, number, number][] = [
        [-sW / 2, -sL / 2, 'A', -7, -4],
        [sW / 2, -sL / 2, 'B', 7, -4],
        [sW / 2, sL / 2, 'C', 7, 9],
        [-sW / 2, sL / 2, 'D', -7, 9],
      ];
      return (
        <g transform="translate(0, 0)">
          <rect x={-sW / 2} y={-sL / 2} width={sW} height={sL} fill="none" stroke={COLORS.HEADER} strokeWidth="2" />
          <circle cx={sOff} cy={0} r={sR} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <line x1={-sW / 2 - 10} y1={0} x2={sW / 2 + 10} y2={0} stroke={COLORS.AXIS} strokeWidth="0.7" strokeDasharray="5 3" />
          <line x1={0} y1={-sL / 2 - 10} x2={0} y2={sL / 2 + 10} stroke={COLORS.AXIS} strokeWidth="0.7" strokeDasharray="5 3" />
          {Array.from({ length: 12 }).map((_, idx) => {
            const ang = (idx / 12) * Math.PI * 2;
            const px = sOff + sR * Math.cos(ang);
            const py = sR * Math.sin(ang);
            const cx = Math.cos(ang) >= -1e-6 ? sW / 2 : -sW / 2;
            const cy = Math.sin(ang) >= -1e-6 ? sL / 2 : -sL / 2;
            return (
              <g key={`s2r-st-${idx}`}>
                <line x1={cx} y1={cy} x2={px} y2={py} stroke={COLORS.PROJECTION} strokeWidth="0.6" strokeDasharray="3 2" opacity={0.7} />
                <circle cx={px} cy={py} r="1.4" fill={COLORS.TEXT_ORANGE} />
                {idx % 3 === 0 && (
                  <ZoomText x={sOff + (sR + 7) * Math.cos(ang)} y={(sR + 7) * Math.sin(ang) + 2.5} fontSize="6.5" fill={COLORS.TEXT_ORANGE} fontWeight="bold" textAnchor="middle">
                    {idx + 1}
                  </ZoomText>
                )}
              </g>
            );
          })}
          {corners.map(([cx, cy, lbl, dx, dy]) => (
            <ZoomText key={lbl} x={cx + dx} y={cy + dy} textAnchor="middle" fontSize="8" fill={COLORS.TEXT_CYAN} fontWeight="bold">{lbl}</ZoomText>
          ))}
          <DraftLabel id="squareToRound-lbl-3" x={0} y={sL / 2 + 24} text="Plan Triangulation" fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
          <DraftLabel id="squareToRound-lbl-4" x={0} y={sL / 2 + 35} text={`Base ${baseW.toFixed(1)}"×${baseL.toFixed(1)}" • Top Ø${topD.toFixed(1)}"${offX !== 0 ? ` • Off ${offX.toFixed(1)}"` : ''}`} fontSize={7} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const lap = params.lap ?? 1.5;
      const tri = unfoldSquareToRoundPattern(baseW, baseL, topD, h, offX, lap);
      const fitScale = Math.min(250 / Math.max(tri.width, 1), 145 / Math.max(tri.height, 1));
      const ox = -((tri.width * fitScale) / 2);
      const oy = ((tri.height * fitScale) / 2) - 10;
      const toSvg = (p: { x: number; y: number }) => ({ x: ox + p.x * fitScale, y: oy - p.y * fitScale });
      const polyPath = (pts: { x: number; y: number }[]) =>
        pts.map((p, i) => { const s = toSvg(p); return `${i === 0 ? 'M' : 'L'} ${s.x.toFixed(1)} ${s.y.toFixed(1)}`; }).join(' ') + ' Z';

      return (
        <g transform="translate(0, 0)">
          {tri.lapOutline.length > 0 && (() => {
            const avg = tri.lapOutline.reduce((acc, p) => ({ x: acc.x + p.x / tri.lapOutline.length, y: acc.y + p.y / tri.lapOutline.length }), { x: 0, y: 0 });
            const c = toSvg(avg);
            return (
              <>
                <path d={polyPath(tri.lapOutline)} fill="rgba(249,115,22,0.14)" stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />
                <DraftLabel id="squareToRound-lbl-lap" x={c.x} y={c.y} text="LAP" fontSize={6.5} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
              </>
            );
          })()}
          <MetalSheet d={polyPath(tri.outline)} />
          {tri.foldLines.map(([a, b], idx) => {
            const sa = toSvg(a);
            const sb = toSvg(b);
            return <line key={idx} x1={sa.x} y1={sa.y} x2={sb.x} y2={sb.y} stroke={COLORS.PROJECTION} strokeWidth="0.8" strokeDasharray="3 2" opacity="0.7" />;
          })}
          {tri.seamLines.map(([a, b], idx) => {
            const sa = toSvg(a);
            const sb = toSvg(b);
            return <line key={idx} x1={sa.x} y1={sa.y} x2={sb.x} y2={sb.y} stroke={COLORS.BRANCH_ARC} strokeWidth="1.8" strokeDasharray="5 3" />;
          })}
          <DraftLabel id="squareToRound-lbl-5" x={0} y={oy + 20} text="Unfolded 2D Triangulation Net" fontSize={9} color={COLORS.TEXT_ORANGE} textAnchor="middle" className="uppercase tracking-[0.2em]" />
          <DraftLabel id="squareToRound-lbl-6" x={0} y={oy + 31} text={`Base Perim ${(2 * (baseW + baseL)).toFixed(1)}" • Top π·D ${(Math.PI * topD).toFixed(2)}"${lap > 0 ? ` • Lap ${lap.toFixed(1)}"` : ''}`} fontSize={7} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const rTop = topD / 2;
      const hw = baseW / 2;
      const hl = baseL / 2;
      const baseRect: Vec3[] = [
        [-hw, 0, -hl],
        [hw, 0, -hl],
        [hw, 0, hl],
        [-hw, 0, hl],
      ];
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[] = [
        { pts3: baseRect, closed: true, stroke: COLORS.HEADER, strokeWidth: 2 },
        { pts3: circleXZ(offX, h, 0, rTop, 32), closed: true, stroke: COLORS.BRANCH_ARC, strokeWidth: 2 },
        { pts3: [[0, 0, 0], [offX, h, 0]], stroke: COLORS.AXIS, strokeWidth: 0.8, dash: '5 3' },
      ];

      // 12 triangulation ribs from top circle to quadrant base corners
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const tx = rTop * Math.cos(a) + offX;
        const tz = rTop * Math.sin(a);
        const cx = Math.cos(a) >= -1e-9 ? hw : -hw;
        const cz = Math.sin(a) >= -1e-9 ? hl : -hl;
        rawLines.push({ pts3: [[cx, 0, cz], [tx, h, tz]], stroke: COLORS.PROJECTION, strokeWidth: 0.95, opacity: 0.72 });
      }

      // 4 cardinal hip ridges from base midpoints to top circle
      const mids: [Vec3, Vec3][] = [
        [[hw, 0, 0], [rTop + offX, h, 0]],
        [[-hw, 0, 0], [-rTop + offX, h, 0]],
        [[0, 0, hl], [offX, h, rTop]],
        [[0, 0, -hl], [offX, h, -rTop]],
      ];
      for (const [m, t] of mids) {
        rawLines.push({ pts3: [m, t], stroke: COLORS.INTERSECT, strokeWidth: 1.1, dash: '3 2', opacity: 0.75 });
      }

      return (
        <Wireframe3D
          rawLines={rawLines}
          title="3D Transition Wireframe"
          subtitle={`Base ${baseW.toFixed(1)}"×${baseL.toFixed(1)}" → Top Ø${topD.toFixed(1)}" • H ${h.toFixed(1)}"`}
        />
      );
    }
    return null;
  }
};