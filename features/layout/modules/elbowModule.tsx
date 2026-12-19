import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { DraftLabel, DimensionLine, MetalSheet, CenterPunch, Wireframe3D, ZoomText } from '../DraftingPrimitives';
import { Vec3 } from '../../../utils/wireframe3d';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { PIPE_SIZES } from '../../../constants';
import { formatLapOption, getFlangeWidthOptions, getInsulationThicknessOptions, getLapOptions, parseNominalInches } from '../../../utils/units';
import NumericInput from '../../../components/NumericInput';
import { Ruler, ChevronDown } from 'lucide-react';

const COLORS = {
  HEADER: "#cbd5e1",
  BRANCH_ARC: "#f97316",
  INTERSECT: "#f43f5e",
  PROJECTION: "#38bdf8",
  TEXT_ORANGE: "#f97316",
  TEXT_CYAN: "#38bdf8",
  DIM: "#cbd5e1",
  PIPE_CORE: "#334155",
  AXIS: "rgba(255, 255, 255, 0.25)",
};

function computeClr(params: any): number {
  const npsInches = parseNominalInches(params.nominal);
  const mode = params.radiusType || 'LR';
  if (mode === 'Custom' && params.radius && params.radius > 0) {
    return params.radius;
  }
  if (mode === 'SR') {
    return npsInches * 1.0;
  }
  return npsInches * 1.5;
}

function getSymmetricalStationNumber(origIdx: number, ordCount: number): number {
  const wrapped = ((origIdx % ordCount) + ordCount) % ordCount;
  const half = Math.round(ordCount / 2);
  return wrapped <= half ? wrapped + 1 : (ordCount - wrapped) + 1;
}

function getDefaultGoreSeamOrd(ordCount: number): number {
  // Default longitudinal lap seam sits on CLR (#4 for 12 divisions)
  return Math.round(ordCount / 4) + 1;
}

function resolveGoreSeamOrd(lapOrdinate: number | undefined, ordCount: number): number {
  if (lapOrdinate == null || !Number.isFinite(lapOrdinate) || lapOrdinate < 1) {
    return getDefaultGoreSeamOrd(ordCount);
  }
  const clamped = Math.max(1, Math.min(ordCount, Math.round(lapOrdinate)));
  return getSymmetricalStationNumber(clamped - 1, ordCount);
}

function formatGoreStationName(ord1Based: number, ordCount: number): string {
  const sym = getSymmetricalStationNumber(ord1Based - 1, ordCount);
  const half = Math.round(ordCount / 2);
  const q1 = Math.round(ordCount / 4);
  if (sym === 1) return `#${sym} (Throat)`;
  if (sym === half + 1) return `#${sym} (Heel)`;
  if (sym === q1 + 1) return `#${sym} (CLR)`;
  return `#${sym}`;
}

export const ElbowModule: LayoutModule = {
  type: 'gored-elbow',
  label: 'Industrial Gored Elbow',
  procedure: DRAFTING_DATABASE['gored-elbow'],

  calculate: (params) => {
    const npsOD = params.mainDiameter || 6.625;
    const insulThick = params.insulationThickness ?? 1.5;
    const finishedOD = npsOD + (2 * insulThick);
    const pipeRadius = finishedOD / 2;

    const angle = params.angle || 90;
    const nPieces = Math.max(2, params.numPieces || 4);
    const clr = computeClr(params);
    const lap = params.lap ?? 2.0;
    const bead = params.beadCrimpAllowance ?? 0.5;

    // Miter Angle = Total Angle / (2 * (N - 1))
    const miterAngleDeg = angle / (2 * (nPieces - 1));
    const miterAngleRad = (miterAngleDeg * Math.PI) / 180;
    const tanMiter = Math.tan(miterAngleRad);

    const circumference = finishedOD * Math.PI;
    const ordCount = params.ordinateCount || 12;
    const seamOrd = resolveGoreSeamOrd(params.lapOrdinate, ordCount);
    const lapDir: 'right' | 'left' = params.lapDirection === 'left' ? 'left' : 'right';

    const centerlineWidth = 2 * clr * tanMiter;
    const divStep = circumference / ordCount;
    const ordinates = [];

    for (let i = 0; i <= ordCount; i++) {
      const origIdx = ((seamOrd - 1) + i) % ordCount;
      const phiDeg = (origIdx * 360) / ordCount;
      const phiRad = (phiDeg * Math.PI) / 180;
      // Standard trade station numbering: #1 = Throat (-R), #4/#10 = CLR (0), #7 = Heel (+R)
      const deviation = -2 * pipeRadius * Math.cos(phiRad) * tanMiter;
      const fullWidth = Math.max(0, centerlineWidth + deviation);

      const symStation = getSymmetricalStationNumber(origIdx, ordCount);
      ordinates.push({
        index: i,
        label: `${symStation}`,
        value: fullWidth + bead,
        phi: phiRad,
        chordValue: divStep
      });
    }

    const heelWidth = Math.max(0, centerlineWidth + 2 * pipeRadius * tanMiter) + bead;
    const endGoreHeel = ((heelWidth - bead) / 2) + bead;
    const throatWidth = Math.max(0, centerlineWidth - 2 * pipeRadius * tanMiter) + bead;

    return {
      results: [
        { label: 'Elbow Centerline Rad', value: clr.toFixed(3), unit: 'in' },
        { label: 'Full Gore Heel', value: heelWidth.toFixed(3), unit: 'in' },
        { label: 'End Gore Heel (½)', value: endGoreHeel.toFixed(3), unit: 'in' },
        { label: 'Full Gore Throat', value: throatWidth.toFixed(3), unit: 'in' },
        { label: 'Miter Angle', value: miterAngleDeg.toFixed(2), unit: 'deg' },
        { label: 'Division Step', value: divStep.toFixed(3), unit: 'in' },
        { label: 'Lap Seam Line', value: `${formatGoreStationName(seamOrd, ordCount)} • ${lapDir === 'left' ? '← Left' : 'Right →'}`, unit: '' },
        { label: 'Stretchout (+Lap)', value: (circumference + lap).toFixed(3), unit: 'in' }
      ],
      ordinates,
      validation: {
        isFeasible: clr > pipeRadius,
        metrics: clr <= pipeRadius
          ? [{ id: 'clr', label: 'Throat Clearance', status: 'fail', message: 'Centerline radius must exceed insulated pipe radius.' }]
          : []
      }
    };
  },

  Inputs: ({ params, setParams, pipeSpecs, onPipeSpecsChange, settings }) => {
    const radiusType = params.radiusType || 'LR';
    const npsInches = parseNominalInches(pipeSpecs.nominal);

    return (
      <div className="space-y-3 pb-6 animate-in fade-in duration-500">
        <div className="bg-slate-900/80 backdrop-blur-md rounded-[32px] p-5 border border-white/5 shadow-2xl space-y-4">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <Ruler className="w-3 h-3 text-indigo-400" />
              <span className="text-[11px] font-black text-white uppercase tracking-widest">Sweep Geometry</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Pipe Size</label>
              <div className="relative">
                <select
                  value={pipeSpecs.nominal}
                  onChange={e => {
                    const size = PIPE_SIZES.find(s => s.nominal === e.target.value);
                    onPipeSpecsChange({ nominal: e.target.value });
                    if (size) {
                      setParams({ ...params, nominal: size.nominal, mainDiameter: size.ips });
                    }
                  }}
                  className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none appearance-none focus:border-indigo-500"
                >
                  {PIPE_SIZES.filter(s => s.ips > 0).map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500 pointer-events-none" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Gore Count</label>
              <select
                value={params.numPieces || 4}
                onChange={e => setParams({ ...params, numPieces: parseInt(e.target.value, 10) })}
                className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/5 outline-none"
              >
                {[2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 24].map(v => <option key={v} value={v}>{v} Pieces</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Total Angle</label>
              <select value={params.angle || 90} onChange={e => setParams({ ...params, angle: parseInt(e.target.value, 10) })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none">
                {[30, 45, 60, 90].map(v => <option key={v} value={v}>{v}°</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Insulation</label>
              <select value={params.insulationThickness ?? 1.5} onChange={e => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none">
                {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).map(v => (
                  <option key={v} value={v}>
                    {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Radius</label>
              <select
                value={radiusType}
                onChange={e => {
                  const nextType = e.target.value as 'LR' | 'SR' | 'Custom';
                  setParams({
                    ...params,
                    radiusType: nextType,
                    radius: nextType === 'Custom' ? (params.radius || npsInches * 1.5) : undefined
                  });
                }}
                className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none"
              >
                <option value="LR">Long (1.5×NPS)</option>
                <option value="SR">Short (1.0×NPS)</option>
                <option value="Custom">Custom</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Flange / Bead</label>
              <select
                value={params.beadCrimpAllowance ?? 0.5}
                onChange={e => setParams({ ...params, beadCrimpAllowance: parseFloat(e.target.value) })}
                className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none"
              >
                {getFlangeWidthOptions(params.beadCrimpAllowance ?? 0.5, true).map(v => (
                  <option key={v} value={v}>
                    {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {radiusType === 'Custom' && (
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Custom Centerline Radius (in)</label>
              <NumericInput
                min={0.5}
                value={params.radius ?? npsInches * 1.5}
                onChange={v => setParams({ ...params, radius: v })}
                className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/10 outline-none"
              />
            </div>
          )}

          {/* Gore Longitudinal Lap Line & Direction */}
          {(() => {
            const ordCount = params.ordinateCount || 12;
            const halfStationCount = Math.round(ordCount / 2) + 1;
            const seamOrd = resolveGoreSeamOrd(params.lapOrdinate, ordCount);
            const lapDir = params.lapDirection === 'left' ? 'left' : 'right';
            return (
              <div className="pt-2 border-t border-white/5 space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Lap Ordinate</label>
                    <select
                      value={seamOrd}
                      onChange={e => setParams({ ...params, lapOrdinate: parseInt(e.target.value, 10) })}
                      className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none"
                    >
                      {Array.from({ length: halfStationCount }, (_, idx) => idx + 1).map(n => (
                        <option key={n} value={n}>
                          {formatGoreStationName(n, ordCount)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Lap Direction</label>
                    <div className="grid grid-cols-2 gap-1 bg-slate-800 p-1 rounded-xl border border-white/5 h-10">
                      <button
                        type="button"
                        onClick={() => setParams({ ...params, lapDirection: 'left' })}
                        className={`rounded-lg text-[11px] font-black uppercase transition-all ${lapDir === 'left' ? 'bg-orange-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
                      >
                        ← Left
                      </button>
                      <button
                        type="button"
                        onClick={() => setParams({ ...params, lapDirection: 'right' })}
                        className={`rounded-lg text-[11px] font-black uppercase transition-all ${lapDir === 'right' ? 'bg-orange-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
                      >
                        Right →
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Lap Width</label>
                    <select
                      value={params.lap ?? settings?.defaultLap ?? 1.5}
                      onChange={e => setParams({ ...params, lap: parseFloat(e.target.value) })}
                      className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[11px] font-black text-white border border-white/5 outline-none"
                    >
                      {getLapOptions(settings, params.lap ?? settings?.defaultLap ?? 1.5).map(v => (
                        <option key={v} value={v}>
                          {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    );
  },

  Renderer: ({ view, params, ordinates }) => {
    const npsOD = params.mainDiameter || 6.625;
    const insul = params.insulationThickness ?? 1.5;
    const finishedOD = npsOD + (2 * insul);
    const pipeR = finishedOD / 2;
    const clr = computeClr(params);
    const numPieces = Math.max(2, params.numPieces || 4);
    const totalAngle = params.angle || 90;

    const miterAngle = totalAngle / (2 * (numPieces - 1));
    const angRad = (totalAngle * Math.PI) / 180;
    const minXIn = Math.min(0, (clr + pipeR) * Math.cos(angRad));
    const maxXIn = clr + pipeR;
    const spanXIn = Math.max(maxXIn - minXIn, 1);
    const spanYIn = Math.max((clr + pipeR) + pipeR * 1.15, 1);
    const scale = Math.min(210 / spanXIn, 200 / spanYIn);

    const rIn = Math.max(2, (clr - pipeR) * scale);
    const rOut = (clr + pipeR) * scale;
    const rCenter = clr * scale;

    // Boundaries array has length numPieces + 1: [0, miter, 3*miter, ..., totalAngle]
    const boundaries = [0];
    let accum = miterAngle;
    boundaries.push(accum);
    for (let i = 1; i < numPieces - 1; i++) {
      accum += miterAngle * 2;
      boundaries.push(accum);
    }
    boundaries.push(totalAngle);

    if (view === DraftView.ELEVATION) {
      const miter1Rad = (boundaries[1] * Math.PI) / 180;
      const profR = (rOut - rIn) / 2;
      const profCx = (rIn + rOut) / 2;
      const elevTx = -((minXIn * scale + rOut) / 2);
      const elevTy = (rOut - profR) / 2;
      return (
        <g transform={`translate(${elevTx.toFixed(1)}, ${elevTy.toFixed(1)})`}>
          <line x1={0} y1={0} x2={rOut + 20} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
          <line x1={0} y1={0} x2={0} y2={-rOut - 20} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
          <path
            d={`M ${rCenter} 0 A ${rCenter} ${rCenter} 0 0 0 ${rCenter * Math.cos((totalAngle * Math.PI) / 180)} ${-rCenter * Math.sin((totalAngle * Math.PI) / 180)}`}
            fill="none"
            stroke={COLORS.PROJECTION}
            strokeWidth="0.9"
            strokeDasharray="4 3"
          />

          {/* End Profile Semicircle & Projection Lines to First Miter */}
          <path d={`M ${rIn} 0 A ${profR} ${profR} 0 0 0 ${rOut} 0`} fill="none" stroke={COLORS.BRANCH_ARC} strokeWidth="1.6" />
          {Array.from({ length: 7 }).map((_, idx) => {
            const ang = (idx / 6) * Math.PI;
            const px = profCx - profR * Math.cos(ang);
            const py = profR * Math.sin(ang);
            const my = -px * Math.tan(miter1Rad);
            return (
              <g key={`elb-prof-${idx}`}>
                <line x1={px} y1={py} x2={px} y2={my} stroke={COLORS.PROJECTION} strokeWidth="0.7" strokeDasharray="3 2" opacity={0.75} />
                <circle cx={px} cy={my} r="1.6" fill={COLORS.TEXT_ORANGE} />
                <ZoomText x={px} y={py + 8} fontSize="6.5" fill={COLORS.TEXT_ORANGE} fontWeight="bold" textAnchor="middle">{idx + 1}</ZoomText>
              </g>
            );
          })}

          {Array.from({ length: numPieces }).map((_, i) => {
            const startAng = boundaries[i];
            const endAng = boundaries[i + 1];

            const startRad = (startAng * Math.PI) / 180;
            const endRad = (endAng * Math.PI) / 180;

            const p1 = { x: rIn * Math.cos(startRad), y: -rIn * Math.sin(startRad) };
            const p2 = { x: rOut * Math.cos(startRad), y: -rOut * Math.sin(startRad) };
            const p3 = { x: rOut * Math.cos(endRad), y: -rOut * Math.sin(endRad) };
            const p4 = { x: rIn * Math.cos(endRad), y: -rIn * Math.sin(endRad) };

            const isCenter = i > 0 && i < numPieces - 1;

            return (
              <g key={i}>
                <path
                  d={`M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y} L ${p4.x} ${p4.y} Z`}
                  fill={isCenter ? "rgba(249, 115, 22, 0.14)" : "rgba(148, 163, 184, 0.14)"}
                  stroke={isCenter ? COLORS.BRANCH_ARC : COLORS.HEADER}
                  strokeWidth="1.6"
                />
                {isCenter && (
                  <CenterPunch x={(p1.x + p3.x) / 2} y={(p1.y + p3.y) / 2} color={COLORS.TEXT_ORANGE} />
                )}
              </g>
            );
          })}

          <DraftLabel id="elbow-lbl-elev" x={(minXIn * scale + rOut) / 2} y={-rOut - 14} text={`${numPieces}-PC ${totalAngle}° • CLR ${clr.toFixed(1)}"`} fontSize={7.2} color={COLORS.TEXT_ORANGE} />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      const sR = 78;
      const ordLen = Math.max(ordinates.length - 1, 1);
      const seamOrd = resolveGoreSeamOrd(params.lapOrdinate, ordLen);
      const lapDir = params.lapDirection === 'left' ? 'left' : 'right';
      const seamPhi = ((seamOrd - 1) / ordLen) * Math.PI * 2;
      const sx = -sR * Math.cos(seamPhi);
      const sy = sR * Math.sin(seamPhi);
      const step = Math.max(1, Math.round(ordLen / 4));
      const halfIdx = Math.round(ordLen / 2);
      const q1Idx = Math.round(ordLen / 4);
      const q3Idx = Math.round((ordLen * 3) / 4);
      return (
        <g transform="translate(0, 0)">
          <circle cx={0} cy={0} r={sR} fill="none" stroke={COLORS.HEADER} strokeWidth="2" />
          <line x1={-sR - 20} y1={0} x2={sR + 20} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
          <line x1={0} y1={-sR - 20} x2={0} y2={sR + 20} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
          {Array.from({ length: ordLen }, (_, k) => k).map((k) => {
            if (k % step !== 0 && k !== seamOrd - 1) return null;
            const phi = (k / ordLen) * Math.PI * 2;
            const px = -sR * Math.cos(phi);
            const py = sR * Math.sin(phi);
            const isSeam = k === seamOrd - 1;
            const symNum = getSymmetricalStationNumber(k, ordLen);
            const tag = k === 0 ? ' (T)' : k === halfIdx ? ' (H)' : (k === q1Idx || k === q3Idx) ? ' (CLR)' : '';
            return (
              <g key={k}>
                <line x1={0} y1={0} x2={px} y2={py} stroke={isSeam ? COLORS.BRANCH_ARC : COLORS.PROJECTION} strokeWidth={isSeam ? "1.4" : "0.5"} />
                <ZoomText x={px * 1.18} y={py * 1.18} fontSize={isSeam ? "8.5" : "7.5"} fontWeight="bold" fill={isSeam ? COLORS.TEXT_ORANGE : COLORS.TEXT_CYAN} textAnchor="middle" alignmentBaseline="middle">
                  #{symNum}{tag}
                </ZoomText>
              </g>
            );
          })}
          {/* Selected Lap Seam Marker */}
          <circle cx={sx} cy={sy} r="4.2" fill={COLORS.BRANCH_ARC} stroke="#0f172a" strokeWidth="1.2" />
          <DraftLabel id="elbow-lbl-1" x={0} y={sR + 24} text={`PROFILE VIEW • OD ${finishedOD.toFixed(2)}"`} fontSize={7.5} color={COLORS.HEADER} textAnchor="middle" className="uppercase tracking-[0.12em]" />
          <DraftLabel id="elbow-lbl-2" x={0} y={sR + 38} text={`Lap Line: ${formatGoreStationName(seamOrd, ordLen)} (${lapDir === 'left' ? '← Left' : 'Right →'})`} fontSize={6.8} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const lapAmt = Math.max(0, params.lap ?? 1.5);
      const beadAmt = Math.max(0, params.beadCrimpAllowance ?? 0.5);
      const circ = Math.PI * finishedOD;
      const totalStretch = circ + lapAmt;
      const maxVal = Math.max(...ordinates.map(o => o.value), 1);

      // Rotated 90° CW (stretchout runs vertically) with uniform 1:1 true-to-scale aspect ratio
      const pxPerIn = Math.min(232 / Math.max(totalStretch, 1), 124 / maxVal);
      const totalHeight = totalStretch * pxPerIn;
      const circHeight = circ * pxPerIn;
      const lapPx = lapAmt * pxPerIn;
      const maxHalfW = (maxVal * pxPerIn) / 2;

      const ordLen = Math.max(ordinates.length - 1, 1);
      const seamOrd = resolveGoreSeamOrd(params.lapOrdinate, ordLen);
      const lapDir: 'right' | 'left' = params.lapDirection === 'left' ? 'left' : 'right';

      // 90° CW mapping: horizontal start (left) -> top, horizontal end (right) -> bottom
      // horizontal top edge (-halfH) -> right edge (+halfW), bottom edge (+halfH) -> left edge (-halfW)
      const topY = -totalHeight / 2;
      const botY = topY + totalHeight;
      const bodyStartY = lapDir === 'left' ? topY + lapPx : topY;
      const bodyEndY = bodyStartY + circHeight;
      const seamLineY = lapDir === 'left' ? bodyStartY : bodyEndY;

      const labelStep = ordLen <= 16 ? 1 : ordLen <= 32 ? 2 : ordLen <= 64 ? 4 : 8;

      const tanMiter = Math.tan((miterAngle * Math.PI) / 180);
      const clW = 2 * clr * tanMiter;
      const phiOffset = ((seamOrd - 1) / ordLen) * Math.PI * 2;
      const sampleCount = 96;
      const smoothPts = Array.from({ length: sampleCount + 1 }).map((_, s) => {
        const frac = s / sampleCount;
        const phi = phiOffset + frac * Math.PI * 2;
        const netW = Math.max(0, clW - 2 * pipeR * Math.cos(phi) * tanMiter);
        const fullW = netW + beadAmt;
        return {
          y: bodyStartY + frac * circHeight,
          netHalfW: (netW * pxPerIn) / 2,
          halfW: (fullW * pxPerIn) / 2,
        };
      });
      const seamHalfW = smoothPts[0].halfW;
      const seamNetHalfW = smoothPts[0].netHalfW;

      const buildEdgePath = (sign: 1 | -1, key: 'halfW' | 'netHalfW') =>
        (lapDir === 'left' && lapPx > 0.5 ? `M ${(sign * smoothPts[0][key]).toFixed(1)} ${topY.toFixed(1)} ` : '')
        + smoothPts.map((pt, i) => `${i === 0 && !(lapDir === 'left' && lapPx > 0.5) ? 'M' : 'L'} ${(sign * pt[key]).toFixed(1)} ${pt.y.toFixed(1)}`).join(' ')
        + (lapDir === 'right' && lapPx > 0.5 ? ` L ${(sign * smoothPts[0][key]).toFixed(1)} ${botY.toFixed(1)}` : '');

      const rightEdgeD = buildEdgePath(1, 'halfW');
      const leftEdgeD = buildEdgePath(-1, 'halfW');
      const rightBeadD = buildEdgePath(1, 'netHalfW');
      const leftBeadD = buildEdgePath(-1, 'netHalfW');

      const buildBandD = (sign: 1 | -1) => [
        ...(lapDir === 'left' && lapPx > 0.5
          ? [`M ${(sign * seamHalfW).toFixed(1)} ${topY.toFixed(1)}`, ...smoothPts.map(pt => `L ${(sign * pt.halfW).toFixed(1)} ${pt.y.toFixed(1)}`)]
          : smoothPts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${(sign * pt.halfW).toFixed(1)} ${pt.y.toFixed(1)}`)),
        ...(lapDir === 'right' && lapPx > 0.5
          ? [`L ${(sign * seamHalfW).toFixed(1)} ${botY.toFixed(1)}`, `L ${(sign * seamNetHalfW).toFixed(1)} ${botY.toFixed(1)}`]
          : []),
        ...smoothPts.slice().reverse().map(pt => `L ${(sign * pt.netHalfW).toFixed(1)} ${pt.y.toFixed(1)}`),
        ...(lapDir === 'left' && lapPx > 0.5
          ? [`L ${(sign * seamNetHalfW).toFixed(1)} ${topY.toFixed(1)}`]
          : []),
        'Z'
      ].join(' ');

      const goreBodyD = [
        ...(lapDir === 'left' && lapPx > 0.5
          ? [`M ${(seamHalfW).toFixed(1)} ${topY.toFixed(1)}`, ...smoothPts.map(pt => `L ${(pt.halfW).toFixed(1)} ${pt.y.toFixed(1)}`)]
          : smoothPts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${(pt.halfW).toFixed(1)} ${pt.y.toFixed(1)}`)),
        ...(lapDir === 'right' && lapPx > 0.5
          ? [`L ${(seamHalfW).toFixed(1)} ${botY.toFixed(1)}`, `L ${(-seamHalfW).toFixed(1)} ${botY.toFixed(1)}`]
          : []),
        ...smoothPts.slice().reverse().map(pt => `L ${(-pt.halfW).toFixed(1)} ${pt.y.toFixed(1)}`),
        ...(lapDir === 'left' && lapPx > 0.5
          ? [`L ${(-seamHalfW).toFixed(1)} ${topY.toFixed(1)}`]
          : []),
        'Z'
      ].join(' ');

      // Locate Throat (#1, origIdx=0), CLR (#4, origIdx=ordLen/4 & 3*ordLen/4), and Heel (#7, origIdx=ordLen/2)
      const throatIdx = (ordLen - (seamOrd - 1)) % ordLen;
      const clr1Idx = ((Math.round(ordLen / 4) - (seamOrd - 1)) % ordLen + ordLen) % ordLen;
      const clr2Idx = ((Math.round((ordLen * 3) / 4) - (seamOrd - 1)) % ordLen + ordLen) % ordLen;
      const clrIdx = clr1Idx === 0 ? clr2Idx : clr1Idx;
      const heelIdx = ((Math.round(ordLen / 2) - (seamOrd - 1)) % ordLen + ordLen) % ordLen;
      const throatY = bodyStartY + (throatIdx / ordLen) * circHeight;
      const clrY = bodyStartY + (clrIdx / ordLen) * circHeight;
      const heelY = bodyStartY + (heelIdx / ordLen) * circHeight;

      return (
        <g transform="translate(0, -2)">
          {/* Actual filled full center gore pattern body (rotated 90° CW, 1:1 scale) */}
          <path d={goreBodyD} fill="rgba(56, 189, 248, 0.08)" stroke="none" />

          {/* Shaded Crimp / Bead allowance margins along left & right edges */}
          {beadAmt > 0 && (
            <>
              <path d={buildBandD(1)} fill="rgba(16, 185, 129, 0.16)" stroke="none" />
              <path d={buildBandD(-1)} fill="rgba(16, 185, 129, 0.16)" stroke="none" />
            </>
          )}

          {/* Lap seam strip (Top for Left, Bottom for Right after 90° CW rotation) */}
          {lapPx > 0.5 && (
            <>
              <rect
                x={-seamHalfW}
                y={lapDir === 'left' ? topY : bodyEndY}
                width={seamHalfW * 2}
                height={lapPx}
                fill="rgba(249,115,22,0.14)"
              />
              <line x1={-seamHalfW} y1={seamLineY} x2={seamHalfW} y2={seamLineY} stroke={COLORS.BRANCH_ARC} strokeWidth="1.4" strokeDasharray="4 2" />
              <DraftLabel
                id="elbow-lbl-lap"
                x={seamHalfW + 18}
                y={(lapDir === 'left' ? topY + lapPx / 2 : bodyEndY + lapPx / 2) + 2}
                text={lapDir === 'left' ? '↑ LAP' : '↓ LAP'}
                fontSize={5.8}
                color={COLORS.TEXT_ORANGE}
                textAnchor="middle"
              />
            </>
          )}

          {/* Top & bottom closing edges */}
          <line x1={-seamHalfW} y1={topY} x2={seamHalfW} y2={topY} stroke={COLORS.HEADER} strokeWidth="1.6" />
          <line x1={-seamHalfW} y1={botY} x2={seamHalfW} y2={botY} stroke={COLORS.HEADER} strokeWidth="1.6" />

          {/* Vertical Centerline / Line of Stretchout */}
          <line x1={0} y1={topY - 8} x2={0} y2={botY + 8} stroke={COLORS.TEXT_CYAN} strokeWidth="0.9" strokeDasharray="6 3" />

          {/* Station element lines clipped cleanly to gore curves */}
          {ordinates.map((o, i) => {
            const y = bodyStartY + (i / ordLen) * circHeight;
            const halfW = (o.value * pxPerIn) / 2;
            const showLbl = i === 0 || i === ordLen || i % labelStep === 0;
            const origIdx = ((seamOrd - 1) + i) % ordLen;
            const symStation = getSymmetricalStationNumber(origIdx, ordLen);
            const isSeamEnd = i === 0 || i === ordLen;
            return (
              <g key={`elb-ord-${i}`}>
                <line
                  x1={-halfW}
                  y1={y}
                  x2={halfW}
                  y2={y}
                  stroke={isSeamEnd ? COLORS.BRANCH_ARC : COLORS.PROJECTION}
                  strokeWidth={isSeamEnd ? "1.1" : "0.6"}
                  opacity={isSeamEnd ? 0.85 : 0.48}
                />
                <circle cx={-halfW} cy={y} r="1.4" fill={COLORS.HEADER} stroke={COLORS.INTERSECT} strokeWidth="0.9" />
                <circle cx={halfW} cy={y} r="1.4" fill={COLORS.HEADER} stroke={COLORS.INTERSECT} strokeWidth="0.9" />
                {showLbl && (
                  <ZoomText
                    x={3.5}
                    y={y + 2}
                    fontSize={ordLen > 16 ? "5.4" : "6.2"}
                    fill={isSeamEnd ? COLORS.TEXT_ORANGE : COLORS.TEXT_CYAN}
                    fontWeight="bold"
                    textAnchor="start"
                  >
                    {symStation}
                  </ZoomText>
                )}
              </g>
            );
          })}

          {/* Dashed Emerald Crimp / Bead Lines (net miter lines inset by bead/2 each edge) */}
          {beadAmt > 0 && (
            <>
              <path d={rightBeadD} fill="none" stroke="#10b981" strokeWidth="1.2" strokeDasharray="4 2" />
              <path d={leftBeadD} fill="none" stroke="#10b981" strokeWidth="1.2" strokeDasharray="4 2" />
            </>
          )}

          {/* Smooth left & right sine miter cut curves */}
          <path d={rightEdgeD} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.4" filter="url(#glow)" />
          <path d={leftEdgeD} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.4" filter="url(#glow)" />

          {/* Vertical stretchout dimension on the left side */}
          <DimensionLine id="elbow-dim-stretch" x1={-maxHalfW - 14} y1={bodyStartY} x2={-maxHalfW - 14} y2={bodyEndY} label={`π·D: ${circ.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />

          {/* Throat (#1), CLR (#4), Heel (#7) & Seam markers along right side */}
          <DraftLabel id="elbow-lbl-5" x={maxHalfW + 24} y={throatY + 2} text="THROAT (1)" fontSize={6.2} color={COLORS.DIM} textAnchor="middle" />
          <DraftLabel id="elbow-lbl-clr" x={maxHalfW + 20} y={clrY + 2} text={`CLR (${Math.round(ordLen / 4) + 1})`} fontSize={6.0} color={COLORS.TEXT_CYAN} textAnchor="middle" />
          <DraftLabel id="elbow-lbl-4" x={maxHalfW + 22} y={heelY + 2} text={`HEEL (${Math.round(ordLen / 2) + 1})`} fontSize={6.2} color={COLORS.DIM} textAnchor="middle" />
          <DraftLabel id="elbow-lbl-6" x={-maxHalfW - 16} y={seamLineY + 2} text={`SEAM #${seamOrd}`} fontSize={6.0} color={COLORS.TEXT_ORANGE} textAnchor="middle" />

          {/* Bottom info summary */}
          <DraftLabel
            id="elbow-lbl-3"
            x={0}
            y={botY + 18}
            text={`GORE (${ordLen} DIVS) • LAP #${seamOrd} (${lapDir.toUpperCase()}) • ${totalStretch.toFixed(2)}" (90° CW)`}
            fontSize={6.3}
            color={COLORS.DIM}
            textAnchor="middle"
          />
          {beadAmt > 0 && (
            <DraftLabel
              id="elbow-lbl-bead"
              x={0}
              y={botY + 29}
              text={`CRIMP / BEAD: ${Number(beadAmt.toFixed(3))}" (${Number((beadAmt / 2).toFixed(3))}" EA EDGE)`}
              fontSize={6.0}
              color="#10b981"
              textAnchor="middle"
            />
          )}
        </g>
      );
    }

    if (view === DraftView.GHOST) {
      const segs = 24;
      const rings3: Vec3[][] = boundaries.map((angDeg) => {
        const theta = (angDeg * Math.PI) / 180;
        const pts: Vec3[] = [];
        for (let i = 0; i < segs; i++) {
          const phi = (i / segs) * Math.PI * 2;
          const radLocal = clr + pipeR * Math.cos(phi);
          pts.push([radLocal * Math.cos(theta), radLocal * Math.sin(theta), pipeR * Math.sin(phi)]);
        }
        return pts;
      });
      const rawLines: { pts3: Vec3[]; closed?: boolean; stroke: string; strokeWidth?: number; dash?: string; opacity?: number }[] = rings3.map((ring, idx) => ({
        pts3: ring,
        closed: true,
        stroke: idx === 0 || idx === rings3.length - 1 ? COLORS.BRANCH_ARC : COLORS.INTERSECT,
        strokeWidth: idx === 0 || idx === rings3.length - 1 ? 1.8 : 1.2,
      }));
      for (let i = 0; i < 8; i++) {
        const idx = i * 3;
        rawLines.push({
          pts3: rings3.map((ring) => ring[idx]),
          stroke: COLORS.PROJECTION,
          strokeWidth: 0.9,
          opacity: 0.72,
        });
      }
      // Highlight selected longitudinal lap seam rib in orange on 3D elbow
      const ordLen3 = Math.max(ordinates.length - 1, 1);
      const seamOrd3 = resolveGoreSeamOrd(params.lapOrdinate, ordLen3);
      const seamPhi3 = ((seamOrd3 - 1) / ordLen3) * Math.PI * 2;
      rawLines.push({
        pts3: boundaries.map((angDeg) => {
          const theta = (angDeg * Math.PI) / 180;
          const radLocal = clr - pipeR * Math.cos(seamPhi3);
          return [radLocal * Math.cos(theta), radLocal * Math.sin(theta), pipeR * Math.sin(seamPhi3)] as Vec3;
        }),
        stroke: COLORS.BRANCH_ARC,
        strokeWidth: 2.2,
        opacity: 0.95,
      });
      return (
        <Wireframe3D
          rawLines={rawLines}
          title={`3D ${numPieces}-PC ${totalAngle}° Elbow Wireframe`}
          subtitle={`Jacket OD ${finishedOD.toFixed(2)}" • CLR ${clr.toFixed(2)}" • Miter ${miterAngle.toFixed(1)}°`}
        />
      );
    }

    return null;
  }
};
