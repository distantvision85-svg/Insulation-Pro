import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { MetalSheet, DimensionLine, DraftLabel, Wireframe3D, ZoomText } from '../DraftingPrimitives';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { PIPE_SIZES } from '../../../constants';
import { Vec3, circleXZ } from '../../../utils/wireframe3d';
import NumericInput from '../../../components/NumericInput';
import { formatLapOption, getInsulationThicknessOptions } from '../../../utils/units';
import { ChevronDown, Target } from 'lucide-react';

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
    const ordCount = params.ordinateCount || 12;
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

  Inputs: ({ params, setParams, pipeSpecs, onPipeSpecsChange, settings }) => (
    <div className="space-y-3 pb-6 animate-in fade-in duration-500">
      <div className="bg-slate-900/50 backdrop-blur-md rounded-[32px] p-5 border border-white/5 shadow-xl">
        <div className="flex items-center gap-2 mb-4">
          <Target className="w-3 h-3 text-indigo-400" />
          <span className="text-[11px] font-black text-white uppercase tracking-widest">Pipe Blueprint</span>
        </div>
        <div className="grid grid-cols-1 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Nominal Size (NPS)</label>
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
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Offset (in)</label>
              <NumericInput min={0} value={params.offset ?? 6} onChange={v => setParams({ ...params, offset: v })} className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Run (in)</label>
              <NumericInput min={0.5} value={params.height ?? 12} onChange={v => setParams({ ...params, height: v })} className="w-full h-11 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Insulation</label>
              <div className="relative">
                <select
                  value={params.insulationThickness ?? 1.5}
                  onChange={e => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })}
                  className="w-full h-11 bg-slate-800 rounded-xl pl-3 pr-7 text-[11px] font-black text-white border border-white/5 appearance-none outline-none"
                >
                  {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).map((v) => (
                    <option key={v} value={v}>
                      {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none w-3.5 h-3.5" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  ),

  Renderer: ({ view, params, ordinates }) => {
    const fOD = (params.mainDiameter || 6.625) + 2 * (params.insulationThickness ?? 1.5);
    const off = params.offset ?? 6;
    const h = Math.max(0.1, params.height || 12);
    const travel = Math.hypot(off, h);
    const scale = 90 / Math.max(fOD, off + fOD, h, 14);
    const r = (fOD / 2) * scale;
    const sOff = off * scale;
    const sH = h * scale;

    if (view === DraftView.ELEVATION) {
      const stub = 20;
      const miterRad = Math.atan(off / h) / 2;
      const dyMiter = r * Math.tan(miterRad);
      const botCx = -sOff / 2;
      return (
        <g transform="translate(0, 34)">
          {/* Bottom straight run */}
          <path d={`M ${botCx - r} ${stub} L ${botCx - r} ${-dyMiter} L ${botCx + r} ${dyMiter} L ${botCx + r} ${stub} Z`} fill="rgba(148,163,184,0.14)" stroke={COLORS.HEADER} strokeWidth="1.8" />
          {/* End Profile Semicircle & Projection Lines to Bottom Miter */}
          <path d={`M ${botCx - r} ${stub} A ${r} ${r} 0 0 0 ${botCx + r} ${stub}`} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="1.5" />
          {Array.from({ length: 7 }).map((_, idx) => {
            const ang = (idx / 6) * Math.PI;
            const px = botCx - r * Math.cos(ang);
            const py = stub + r * Math.sin(ang);
            const my = ((px - botCx) / Math.max(r, 1)) * dyMiter;
            return (
              <g key={`off-prof-${idx}`}>
                <line x1={px} y1={py} x2={px} y2={my} stroke={COLORS.PROJECTION} strokeWidth="0.65" strokeDasharray="3 2" opacity={0.75} />
                <circle cx={px} cy={my} r="1.5" fill={COLORS.TEXT_ORANGE} />
                <ZoomText x={px} y={py + 7} fontSize="6" fill={COLORS.TEXT_ORANGE} fontWeight="bold" textAnchor="middle">{idx + 1}</ZoomText>
              </g>
            );
          })}
          {/* Top straight run */}
          <path d={`M ${sOff / 2 - r} ${-sH - stub} L ${sOff / 2 - r} ${-sH - dyMiter} L ${sOff / 2 + r} ${-sH + dyMiter} L ${sOff / 2 + r} ${-sH - stub} Z`} fill="rgba(148,163,184,0.14)" stroke={COLORS.HEADER} strokeWidth="1.8" />
          {/* Offset middle travel piece */}
          <MetalSheet d={`M ${botCx - r} ${-dyMiter} L ${botCx + r} ${dyMiter} L ${sOff / 2 + r} ${-sH + dyMiter} L ${sOff / 2 - r} ${-sH - dyMiter} Z`} />
          {/* Miter cut lines */}
          <line x1={botCx - r} y1={-dyMiter} x2={botCx + r} y2={dyMiter} stroke={COLORS.INTERSECT} strokeWidth="2.2" strokeDasharray="4 2" />
          <line x1={sOff / 2 - r} y1={-sH - dyMiter} x2={sOff / 2 + r} y2={-sH + dyMiter} stroke={COLORS.INTERSECT} strokeWidth="2.2" strokeDasharray="4 2" />
          <line x1={botCx} y1={stub + r + 8} x2={botCx} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="5 3" />
          <line x1={botCx} y1={0} x2={sOff / 2} y2={-sH} stroke={COLORS.BRANCH_ARC} strokeWidth="1" strokeDasharray="6 3" />
          <line x1={sOff / 2} y1={-sH} x2={sOff / 2} y2={-sH - stub - 6} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="5 3" />
          <DimensionLine x1={botCx} y1={stub + r + 18} x2={sOff / 2} y2={stub + r + 18} label={`Offset: ${off}"`} color={COLORS.DIM} />
          <DraftLabel id="offset-lbl-1" x={sOff / 2 + r + 8} y={-sH / 2} text={`Run: ${h.toFixed(1)}"`} fontSize={7} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="offset-lbl-2" x={sOff / 2 + r + 8} y={-sH / 2 + 10} text={`Travel: ${travel.toFixed(2)}"`} fontSize={7} color={COLORS.TEXT_ORANGE} />
          <DraftLabel id="offset-lbl-3" x={botCx - r - 6} y={-sH - stub + 8} text={`OD: ${fOD.toFixed(2)}"`} fontSize={7} color={COLORS.DIM} textAnchor="end" />
          <DraftLabel id="offset-lbl-4" x={0} y={stub + r + 35} text="Mitered Offset Elevation & Profile" fontSize={8.5} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      return (
        <g transform="translate(0, 0)">
          <circle cx={-sOff / 2} cy={0} r={r} fill="none" stroke={COLORS.HEADER} strokeWidth="2" />
          <circle cx={sOff / 2} cy={0} r={r} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="2" strokeDasharray="4 2" />
          <line x1={-sOff / 2} y1={0} x2={sOff / 2} y2={0} stroke={COLORS.PROJECTION} strokeWidth="1.2" />
          <DimensionLine x1={-sOff / 2} y1={-r - 12} x2={sOff / 2} y2={-r - 12} label={`Offset: ${off}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="offset-lbl-5" x={0} y={r + 22} text="End Profile" fontSize={9} color={COLORS.DIM} textAnchor="middle" className="uppercase tracking-[0.2em]" />
          <DraftLabel id="offset-lbl-6" x={0} y={r + 33} text={`Jacket OD: ${fOD.toFixed(2)}"`} fontSize={7} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const rReal = fOD / 2;
      const stubReal = Math.max(fOD * 0.55, 4);
      const miterRad = Math.atan(off / h) / 2;
      const tanM = Math.tan(miterRad);
      const segs = 28;
      const botMiter: Vec3[] = [];
      const topMiter: Vec3[] = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const dx = rReal * Math.cos(a);
        const dz = rReal * Math.sin(a);
        const dy = -dx * tanM;
        botMiter.push([-off / 2 + dx, dy, dz]);
        topMiter.push([off / 2 + dx, h + dy, dz]);
      }

      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[] = [
        { pts3: circleXZ(-off / 2, -stubReal, 0, rReal, segs), closed: true, stroke: COLORS.HEADER, strokeWidth: 1.8 },
        { pts3: botMiter, closed: true, stroke: COLORS.INTERSECT, strokeWidth: 1.8 },
        { pts3: topMiter, closed: true, stroke: COLORS.INTERSECT, strokeWidth: 1.8 },
        { pts3: circleXZ(off / 2, h + stubReal, 0, rReal, segs), closed: true, stroke: COLORS.BRANCH_ARC, strokeWidth: 1.8 },
        // Centerline path
        { pts3: [[-off / 2, -stubReal, 0], [-off / 2, 0, 0], [off / 2, h, 0], [off / 2, h + stubReal, 0]], stroke: COLORS.AXIS, strokeWidth: 0.9, dash: '5 3' },
      ];

      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const dx = rReal * Math.cos(a);
        const dz = rReal * Math.sin(a);
        const dy = -dx * tanM;
        rawLines.push({ pts3: [[-off / 2 + dx, -stubReal, dz], [-off / 2 + dx, dy, dz]], stroke: COLORS.HEADER, strokeWidth: 1, opacity: 0.65 });
        rawLines.push({ pts3: [[-off / 2 + dx, dy, dz], [off / 2 + dx, h + dy, dz]], stroke: COLORS.PROJECTION, strokeWidth: 1.1, opacity: 0.8 });
        rawLines.push({ pts3: [[off / 2 + dx, h + dy, dz], [off / 2 + dx, h + stubReal, dz]], stroke: COLORS.BRANCH_ARC, strokeWidth: 1, opacity: 0.65 });
      }

      return (
        <Wireframe3D
          rawLines={rawLines}
          title="3D Offset Wireframe"
          subtitle={`OD ${fOD.toFixed(2)}" • Off ${off}" • Run ${h.toFixed(1)}" • Travel ${travel.toFixed(2)}"`}
        />
      );
    }

    if (view === DraftView.PATTERN) {
      const totalWidth = 256;
      const lapAmt = Math.max(0, params.lap ?? 1.5);
      const circ = Math.PI * fOD;
      const totalStretch = circ + lapAmt;
      const bodyPx = totalStretch > 0 ? totalWidth * (circ / totalStretch) : totalWidth;
      const lapPx = totalWidth - bodyPx;
      const startX = -totalWidth / 2;
      const seamX = startX + bodyPx;
      const rightX = startX + totalWidth;
      const maxVal = Math.max(...ordinates.map(o => o.value), 0.1);
      const ordLen = Math.max(ordinates.length - 1, 1);
      const labelStep = ordLen <= 16 ? 1 : ordLen <= 32 ? 2 : ordLen <= 64 ? 4 : 8;

      const baseCollarPx = 26;
      const wavePx = 74;
      const rReal = fOD / 2;
      const tanMiter = Math.tan(Math.atan(off / h) / 2);
      const sampleCount = 96;
      const smoothPts = Array.from({ length: sampleCount + 1 }).map((_, s) => {
        const frac = s / sampleCount;
        const phi = frac * Math.PI * 2;
        const val = Math.max(0, rReal * (1 + Math.cos(phi)) * tanMiter);
        return {
          x: startX + frac * bodyPx,
          y: -(baseCollarPx + (val / maxVal) * wavePx)
        };
      });
      const endY = smoothPts[smoothPts.length - 1].y;
      const cutD = smoothPts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ')
        + (lapPx > 0.5 ? ` L ${rightX.toFixed(1)} ${endY.toFixed(1)}` : '');
      const bodyD = [
        `M ${startX.toFixed(1)} 0`,
        `L ${rightX.toFixed(1)} 0`,
        `L ${rightX.toFixed(1)} ${endY.toFixed(1)}`,
        ...smoothPts.slice().reverse().map(pt => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`),
        'Z'
      ].join(' ');

      return (
        <g transform="translate(0, 42)">
          {/* Filled mitered sleeve body */}
          <path d={bodyD} fill="rgba(56, 189, 248, 0.08)" stroke="none" />
          {lapPx > 0.5 && (
            <>
              <rect x={seamX} y={endY} width={lapPx} height={Math.abs(endY)} fill="rgba(249,115,22,0.12)" />
              <line x1={seamX} y1={0} x2={seamX} y2={endY} stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />
              <DraftLabel id="offset-lbl-lap" x={seamX + lapPx / 2} y={endY + 14} text="LAP" fontSize={6.5} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
            </>
          )}
          {/* Straight baseline & side edges */}
          <line x1={startX} y1={0} x2={rightX} y2={0} stroke={COLORS.HEADER} strokeWidth="1.8" />
          <line x1={startX} y1={0} x2={startX} y2={smoothPts[0].y} stroke={COLORS.HEADER} strokeWidth="1.8" />
          <line x1={rightX} y1={0} x2={rightX} y2={endY} stroke={COLORS.HEADER} strokeWidth="1.8" />

          {ordinates.map((o, i) => {
            const x = startX + (i / ordLen) * bodyPx;
            const y = -(baseCollarPx + (o.value / maxVal) * wavePx);
            const showLbl = i === 0 || i === ordLen || i % labelStep === 0;
            const lbl = i === ordLen ? '1' : String(i + 1);
            return (
              <g key={`off-ord-${i}`}>
                <line x1={x} y1={0} x2={x} y2={y} stroke={COLORS.PROJECTION} strokeWidth="0.65" opacity={0.5} />
                <circle cx={x} cy={y} r="1.6" fill={COLORS.HEADER} stroke={COLORS.INTERSECT} strokeWidth="1" />
                {showLbl && (
                  <ZoomText x={x} y={10} textAnchor="middle" fontSize={ordLen > 16 ? "5.8" : "6.8"} fill={COLORS.TEXT_CYAN} fontWeight="bold">{lbl}</ZoomText>
                )}
              </g>
            );
          })}

          <path d={cutD} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.8" filter="url(#glow)" />
          <DimensionLine id="offset-dim-stretch" x1={startX} y1={22} x2={seamX} y2={22} label={`π·D: ${circ.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="offset-lbl-7" x={0} y={-(baseCollarPx + wavePx) - 10} text={`OFFSET MITER PATTERN (${ordLen} DIVS) • MAX CUTBACK ${maxVal.toFixed(2)}"`} fontSize={6.8} color={COLORS.HEADER} textAnchor="middle" />
          <DraftLabel id="offset-lbl-10" x={0} y={37} text={`LINE OF STRETCHOUT • TOTAL ${totalStretch.toFixed(2)}" (W/ LAP)`} fontSize={7} color={COLORS.DIM} textAnchor="middle" />
        </g>
      );
    }
    return null;
  }
};
