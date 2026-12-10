import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { MetalSheet, DimensionLine } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { PIPE_SIZES } from '../../../constants';
import { ChevronDown, Target } from 'lucide-react';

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

export const OffsetModule: LayoutModule = {
  type: 'offset',
  label: 'Industrial Offset',
  procedure: DRAFTING_DATABASE['offset'] || {
    method: 'Parallel Line',
    steps: [
      { phase: 'Projection', title: 'Travel Path Determination', description: 'Calculate the true centerline length based on offset set and vertical run.' },
      { phase: 'Development', title: 'Double Miter Pattern', description: 'Apply miter cuts at each end to maintain parallel pipe runs.' }
    ]
  },

  calculate: (params) => {
    const pipeOD = params.mainDiameter || 6.625;
    const insul = params.insulationThickness ?? 1.5;
    const fOD = pipeOD + (2 * insul);
    const off = params.offset ?? 6;
    const h = Math.max(0.1, params.height || 12);
    const hyp = Math.sqrt(off * off + h * h);
    const miterAngle = (Math.atan(off / h) * (180 / Math.PI)) / 2;
    const tanMiter = Math.tan((miterAngle * Math.PI) / 180);
    const ordCount = params.ordinateCount || 24;
    const r = fOD / 2;

    // Baseline-shifted so throat ordinate = 0 (no negative measurements on sheet metal)
    const divStep = (Math.PI * fOD) / ordCount;
    const ordinates = [];
    for (let i = 0; i <= ordCount; i++) {
      const phi = ((i * 360) / ordCount) * (Math.PI / 180);
      const y = r * (1 + Math.cos(phi)) * tanMiter;
      ordinates.push({ index: i, label: `${i}`, value: Math.max(0, y), phi, chordValue: divStep });
    }

    return {
      results: [
        { label: 'Travel Center', value: hyp.toFixed(3), unit: 'in' },
        { label: 'Miter Angle', value: miterAngle.toFixed(2), unit: 'deg' },
        { label: 'Max Cutback', value: (2 * r * tanMiter).toFixed(3), unit: 'in' },
        { label: 'Division Step', value: divStep.toFixed(3), unit: 'in' },
        { label: 'Stretchout', value: (Math.PI * fOD + (params.lap ?? 1.5)).toFixed(2), unit: 'in' }
      ],
      ordinates,
      validation: { isFeasible: true, metrics: [] }
    };
  },

  Inputs: ({ params, setParams, pipeSpecs, onPipeSpecsChange }) => (
    <div className="space-y-3 pb-24 animate-in fade-in duration-500">
      <div className="bg-slate-900/50 backdrop-blur-md rounded-[32px] p-5 border border-white/5 shadow-xl">
        <div className="flex items-center gap-2 mb-4">
          <Target className="w-3 h-3 text-indigo-400" />
          <span className="text-[9px] font-black text-white uppercase tracking-widest">Pipe Blueprint</span>
        </div>
        <div className="grid grid-cols-1 gap-3">
          <div className="space-y-1">
            <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Nominal Size (NPS)</label>
            <div className="relative">
              <select
                value={pipeSpecs.nominal}
                onChange={e => {
                  const size = PIPE_SIZES.find(s => s.nominal === e.target.value);
                  onPipeSpecsChange({ nominal: e.target.value });
                  if (size) setParams({ ...params, mainDiameter: size.ips });
                }}
                className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none appearance-none focus:border-indigo-500"
              >
                {PIPE_SIZES.filter(s => s.ips > 0).map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500 pointer-events-none" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Offset (in)</label>
              <input type="number" value={params.offset ?? 6} onChange={e => setParams({ ...params, offset: parseFloat(e.target.value) || 0 })} className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Run (in)</label>
              <input type="number" value={params.height ?? 12} onChange={e => setParams({ ...params, height: parseFloat(e.target.value) || 0 })} className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Insul (in)</label>
              <input type="number" step="0.5" value={params.insulationThickness ?? 1.5} onChange={e => setParams({ ...params, insulationThickness: parseFloat(e.target.value) || 0 })} className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
            </div>
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, ordinates }) => {
    const fOD = (params.mainDiameter || 6.625) + 2 * (params.insulationThickness ?? 1.5);
    const off = params.offset ?? 6;
    const h = params.height || 12;
    const scale = 90 / Math.max(fOD, off + fOD, h, 14);
    const r = (fOD / 2) * scale;
    const sOff = off * scale;
    const sH = h * scale;

    if (view === DraftView.ELEVATION) {
      const stub = 22;
      const miterRad = Math.atan(off / Math.max(0.1, h)) / 2;
      const dyMiter = r * Math.tan(miterRad);
      return (
        <g transform="translate(0, 48)">
          {/* Bottom straight run */}
          <path d={`M ${-sOff / 2 - r} ${stub} L ${-sOff / 2 - r} ${-dyMiter} L ${-sOff / 2 + r} ${dyMiter} L ${-sOff / 2 + r} ${stub} Z`} fill="rgba(71,85,105,0.22)" stroke={COLORS.HEADER} strokeWidth="1.8" />
          {/* Top straight run */}
          <path d={`M ${sOff / 2 - r} ${-sH - stub} L ${sOff / 2 - r} ${-sH - dyMiter} L ${sOff / 2 + r} ${-sH + dyMiter} L ${sOff / 2 + r} ${-sH - stub} Z`} fill="rgba(71,85,105,0.22)" stroke={COLORS.HEADER} strokeWidth="1.8" />
          {/* Offset middle travel piece */}
          <MetalSheet d={`M ${-sOff / 2 - r} ${-dyMiter} L ${-sOff / 2 + r} ${dyMiter} L ${sOff / 2 + r} ${-sH + dyMiter} L ${sOff / 2 - r} ${-sH - dyMiter} Z`} />
          {/* Miter cut lines */}
          <line x1={-sOff / 2 - r} y1={-dyMiter} x2={-sOff / 2 + r} y2={dyMiter} stroke={COLORS.INTERSECT} strokeWidth="2.2" strokeDasharray="4 2" />
          <line x1={sOff / 2 - r} y1={-sH - dyMiter} x2={sOff / 2 + r} y2={-sH + dyMiter} stroke={COLORS.INTERSECT} strokeWidth="2.2" strokeDasharray="4 2" />
          <line x1={-sOff / 2} y1={stub + 6} x2={-sOff / 2} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="5 3" />
          <line x1={-sOff / 2} y1={0} x2={sOff / 2} y2={-sH} stroke={COLORS.BRANCH_ARC} strokeWidth="1" strokeDasharray="6 3" />
          <line x1={sOff / 2} y1={-sH} x2={sOff / 2} y2={-sH - stub - 6} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="5 3" />
          <DimensionLine x1={-sOff / 2} y1={stub + 14} x2={sOff / 2} y2={stub + 14} label={`Offset: ${off}"`} />
          <text x={0} y={stub + 34} textAnchor="middle" fontSize="9" fill={COLORS.DIM} fontWeight="black" className="uppercase tracking-[0.2em]">Mitered Offset Elevation</text>
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      return (
        <g transform="translate(0, 0)">
          <circle cx={-sOff / 2} cy={0} r={r} fill="none" stroke={COLORS.HEADER} strokeWidth="2" />
          <circle cx={sOff / 2} cy={0} r={r} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" strokeDasharray="4 2" />
          <line x1={-sOff / 2} y1={0} x2={sOff / 2} y2={0} stroke={COLORS.PROJECTION} strokeWidth="1.2" />
          <text x={0} y={r + 28} textAnchor="middle" fontSize="9" fill={COLORS.DIM} fontWeight="black" className="uppercase tracking-[0.2em]">End Profile</text>
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      return (
        <g transform="translate(0, 45)">
          <ellipse cx={-sOff / 2} cy={0} rx={r} ry={r * 0.35} fill="none" stroke={COLORS.HEADER} strokeWidth="2" />
          <ellipse cx={sOff / 2} cy={-sH} rx={r} ry={r * 0.35} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" />
          <line x1={-sOff / 2 - r} y1={0} x2={sOff / 2 - r} y2={-sH} stroke={COLORS.PROJECTION} strokeWidth="1.5" />
          <line x1={-sOff / 2 + r} y1={0} x2={sOff / 2 + r} y2={-sH} stroke={COLORS.PROJECTION} strokeWidth="1.5" />
          <text x={0} y={32} textAnchor="middle" fontSize="9" fill={COLORS.DIM} fontWeight="black" className="uppercase tracking-[0.2em]">3D Wireframe</text>
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const circWidth = 240;
      const sheetHeight = 110;
      const maxVal = Math.max(...ordinates.map(o => o.value), 0.1);
      return (
        <g transform="translate(0, 50)">
          <MetalSheet d={`M ${-circWidth / 2} 0 L ${circWidth / 2} 0 L ${circWidth / 2} ${-sheetHeight} L ${-circWidth / 2} ${-sheetHeight} Z`} />
          <path
            d={ordinates.reduce((acc, o, i) => {
              const x = (i / Math.max(ordinates.length - 1, 1)) * circWidth - circWidth / 2;
              const y = -20 - (o.value / maxVal) * (sheetHeight * 0.65);
              return acc + (i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
            }, "")}
            fill="none" stroke={COLORS.INTERSECT} strokeWidth="3.5" filter="url(#glow)"
          />
          <text x={0} y={24} textAnchor="middle" fontSize="9" fill={COLORS.TEXT_ORANGE} fontWeight="black" className="uppercase tracking-[0.2em]">Miter Cutback Pattern</text>
        </g>
      );
    }
    return null;
  }
};
