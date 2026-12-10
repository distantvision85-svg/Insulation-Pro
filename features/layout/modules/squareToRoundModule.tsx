import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { MetalSheet, DimensionLine } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { unfoldSquareToRoundPattern } from '../../../utils/triangulation';
import { Box, Layers } from 'lucide-react';

const COLORS = {
  HEADER: "#475569",
  BRANCH_ARC: "#f97316",
  INTERSECT: "#f43f5e",
  PROJECTION: "#06b6d4",
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#06b6d4",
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
    const ordCount = 12;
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

  Inputs: ({ params, setParams }) => (
    <div className="space-y-6 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-6">
        <div className="flex items-center gap-2 px-1">
          <Box className="w-4 h-4 text-indigo-400" />
          <label className="text-[10px] font-black text-white uppercase tracking-widest">Base Plane</label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Width (X)</label>
            <input type="number" value={params.sideLength ?? 10} onChange={e => setParams({ ...params, sideLength: parseFloat(e.target.value) || 0 })} className="w-full bg-slate-800 p-4 rounded-2xl text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Length (Y)</label>
            <input type="number" value={params.sideWidth ?? 10} onChange={e => setParams({ ...params, sideWidth: parseFloat(e.target.value) || 0 })} className="w-full bg-slate-800 p-4 rounded-2xl text-white border border-white/5 outline-none" />
          </div>
        </div>
      </div>
      <div className="bg-slate-900 p-6 rounded-[40px] border border-white/5 shadow-2xl space-y-6">
        <div className="flex items-center gap-2 px-1">
          <Layers className="w-4 h-4 text-cyan-400" />
          <label className="text-[10px] font-black text-white uppercase tracking-widest">Top Interface</label>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Top OD</label>
            <input type="number" value={params.branchDiameter ?? 6} onChange={e => setParams({ ...params, branchDiameter: parseFloat(e.target.value) || 0 })} className="w-full bg-slate-800 p-3 rounded-2xl text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Height</label>
            <input type="number" value={params.height ?? 12} onChange={e => setParams({ ...params, height: parseFloat(e.target.value) || 0 })} className="w-full bg-slate-800 p-3 rounded-2xl text-white border border-white/5 outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[7px] font-black text-slate-500 uppercase ml-1">Insul (in)</label>
            <input type="number" min="0" step="0.5" value={params.insulationThickness ?? 0} onChange={e => { const v = parseFloat(e.target.value); setParams({ ...params, insulationThickness: Number.isFinite(v) ? Math.max(0, v) : 0 }); }} className="w-full bg-slate-800 p-3 rounded-2xl text-white border border-white/5 outline-none" />
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, ordinates }) => {
    const insul = Math.max(0, params.insulationThickness ?? 0);
    const baseW = (params.sideLength || 10) + (2 * insul);
    const baseL = (params.sideWidth || 10) + (2 * insul);
    const topD = (params.branchDiameter || 6) + (2 * insul);
    const h = Math.max(0.5, params.height || 12);
    const scale = 100 / Math.max(baseW, baseL, h, 14);
    const sW = baseW * scale;
    const sL = baseL * scale;
    const sR = (topD / 2) * scale;
    const sH = h * scale;

    if (view === DraftView.ELEVATION) {
      return (
        <g transform="translate(0, 45)">
          <MetalSheet d={`M ${-sW / 2} 0 L ${sW / 2} 0 L ${sR} ${-sH} L ${-sR} ${-sH} Z`} />
          <line x1={0} y1={10} x2={0} y2={-sH - 10} stroke={COLORS.AXIS} strokeWidth="0.8" strokeDasharray="6 3" />
          <DimensionLine x1={-sW / 2} y1={16} x2={sW / 2} y2={16} label={`Base: ${baseW}"`} />
          <DimensionLine x1={-sR} y1={-sH - 14} x2={sR} y2={-sH - 14} label={`Top OD: ${topD}"`} />
          <text x={0} y={40} textAnchor="middle" fontSize="9" fill={COLORS.DIM} fontWeight="black" className="uppercase tracking-[0.2em]">Transition Elevation</text>
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      return (
        <g transform="translate(0, 0)">
          <rect x={-sW / 2} y={-sL / 2} width={sW} height={sL} fill="none" stroke={COLORS.HEADER} strokeWidth="2" />
          <circle cx={0} cy={0} r={sR} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          {[
            [-sW / 2, -sL / 2],
            [sW / 2, -sL / 2],
            [sW / 2, sL / 2],
            [-sW / 2, sL / 2]
          ].map(([cx, cy], idx) => (
            <line key={idx} x1={cx} y1={cy} x2={0} y2={0} stroke={COLORS.PROJECTION} strokeWidth="0.7" strokeDasharray="3 2" />
          ))}
          <text x={0} y={sL / 2 + 24} textAnchor="middle" fontSize="9" fill={COLORS.DIM} fontWeight="black" className="uppercase tracking-[0.2em]">Plan Triangulation</text>
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const lap = params.lap ?? 1.5;
      const tri = unfoldSquareToRoundPattern(baseW, baseL, topD, h, params.offset || 0, lap);
      const fitScale = Math.min(250 / Math.max(tri.width, 1), 155 / Math.max(tri.height, 1));
      const ox = -((tri.width * fitScale) / 2);
      const oy = ((tri.height * fitScale) / 2) - 8;
      const toSvg = (p: { x: number; y: number }) => ({ x: ox + p.x * fitScale, y: oy - p.y * fitScale });
      const polyPath = (pts: { x: number; y: number }[]) =>
        pts.map((p, i) => { const s = toSvg(p); return `${i === 0 ? 'M' : 'L'} ${s.x.toFixed(1)} ${s.y.toFixed(1)}`; }).join(' ') + ' Z';

      return (
        <g transform="translate(0, 0)">
          {tri.lapOutline.length > 0 && (
            <path d={polyPath(tri.lapOutline)} fill="rgba(249,115,22,0.14)" stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />
          )}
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
          <text x={0} y={oy + 22} textAnchor="middle" fontSize="9" fill={COLORS.TEXT_ORANGE} fontWeight="black" className="uppercase tracking-[0.2em]">Unfolded 2D Triangulation Net</text>
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const cos30 = Math.cos(Math.PI / 6), sin30 = Math.sin(Math.PI / 6);
      const isoX = (x: number, y: number, z: number) => (x - z) * cos30;
      const isoY = (x: number, y: number, z: number) => -y + (x + z) * sin30;
      const sOff = (params.offset || 0) * scale;
      const buildPath = (pts: { x: number; y: number }[]) => pts.map((p, i) => (i === 0 ? 'M' : 'L') + `${p.x} ${p.y}`).join(' ');

      const topPts = [];
      for (let i = 0; i <= 32; i++) {
        const phi = (i / 32) * Math.PI * 2;
        topPts.push({ x: isoX(sR * Math.cos(phi) + sOff, sH, sR * Math.sin(phi)), y: isoY(sR * Math.cos(phi) + sOff, sH, sR * Math.sin(phi)) });
      }
      const baseCorners = [
        { x: isoX(-sW / 2, 0, -sL / 2), y: isoY(-sW / 2, 0, -sL / 2) },
        { x: isoX(sW / 2, 0, -sL / 2), y: isoY(sW / 2, 0, -sL / 2) },
        { x: isoX(sW / 2, 0, sL / 2), y: isoY(sW / 2, 0, sL / 2) },
        { x: isoX(-sW / 2, 0, sL / 2), y: isoY(-sW / 2, 0, sL / 2) },
      ];

      return (
        <g transform="translate(0, 45)">
          <path d={buildPath([...baseCorners, baseCorners[0]])} fill="none" stroke={COLORS.HEADER} strokeWidth="2" />
          <path d={buildPath(topPts)} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          {baseCorners.map((c, idx) => (
            <line key={idx} x1={c.x} y1={c.y} x2={topPts[idx * 8].x} y2={topPts[idx * 8].y} stroke={COLORS.PROJECTION} strokeWidth="1" opacity="0.7" />
          ))}
        </g>
      );
    }
    return null;
  }
};