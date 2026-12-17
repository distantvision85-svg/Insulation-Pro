import React from 'react';
import { LayoutModule } from '../LayoutModuleInterface';
import { DraftView } from '../../../types';
import { DraftLabel, DimensionLine, MetalSheet, CenterPunch, Wireframe3D } from '../DraftingPrimitives';
import { Vec3 } from '../../../utils/wireframe3d';
import { DRAFTING_DATABASE } from '../DraftingDatabase';
import { PIPE_SIZES } from '../../../constants';
import { formatLapOption, getFlangeWidthOptions, getInsulationThicknessOptions, parseNominalInches } from '../../../utils/units';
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

    const centerlineWidth = 2 * clr * tanMiter;
    const divStep = circumference / ordCount;
    const ordinates = [];

    for (let i = 0; i <= ordCount; i++) {
      const phiDeg = (i * 360) / ordCount;
      const phiRad = (phiDeg * Math.PI) / 180;
      const deviation = 2 * pipeRadius * Math.cos(phiRad) * tanMiter;
      const fullWidth = Math.max(0, centerlineWidth + deviation);

      ordinates.push({
        index: i,
        label: `${i}`,
        value: fullWidth + bead,
        phi: phiRad,
        chordValue: divStep
      });
    }

    const heelWidth = ordinates[0].value;
    const endGoreHeel = ((heelWidth - bead) / 2) + bead;
    const throatWidth = ordinates[Math.floor(ordCount / 2)].value;

    return {
      results: [
        { label: 'Elbow Centerline Rad', value: clr.toFixed(3), unit: 'in' },
        { label: 'Full Gore Heel', value: heelWidth.toFixed(3), unit: 'in' },
        { label: 'End Gore Heel (½)', value: endGoreHeel.toFixed(3), unit: 'in' },
        { label: 'Full Gore Throat', value: throatWidth.toFixed(3), unit: 'in' },
        { label: 'Miter Angle', value: miterAngleDeg.toFixed(2), unit: 'deg' },
        { label: 'Division Step', value: divStep.toFixed(3), unit: 'in' },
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
              <span className="text-[9px] font-black text-white uppercase tracking-widest">Sweep Geometry</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Pipe Size</label>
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
                  className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[10px] font-black text-white border border-white/5 outline-none appearance-none focus:border-indigo-500"
                >
                  {PIPE_SIZES.filter(s => s.ips > 0).map(s => <option key={s.nominal} value={s.nominal}>{s.nominal}" NPS</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500 pointer-events-none" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Gore Count</label>
              <select
                value={params.numPieces || 4}
                onChange={e => setParams({ ...params, numPieces: parseInt(e.target.value, 10) })}
                className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[10px] font-black text-white border border-white/5 outline-none"
              >
                {[2, 3, 4, 5, 6, 7, 8].map(v => <option key={v} value={v}>{v} Pieces</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Total Angle</label>
              <select value={params.angle || 90} onChange={e => setParams({ ...params, angle: parseInt(e.target.value, 10) })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[10px] font-black text-white border border-white/5 outline-none">
                {[30, 45, 60, 90].map(v => <option key={v} value={v}>{v}°</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Insulation</label>
              <select value={params.insulationThickness ?? 1.5} onChange={e => setParams({ ...params, insulationThickness: parseFloat(e.target.value) })} className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[10px] font-black text-white border border-white/5 outline-none">
                {getInsulationThicknessOptions(params.insulationThickness ?? 1.5).map(v => (
                  <option key={v} value={v}>
                    {formatLapOption(v, settings?.unitSystem, settings?.imperialDisplay)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Radius</label>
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
                className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[10px] font-black text-white border border-white/5 outline-none"
              >
                <option value="LR">Long (1.5×NPS)</option>
                <option value="SR">Short (1.0×NPS)</option>
                <option value="Custom">Custom</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Flange / Bead</label>
              <select
                value={params.beadCrimpAllowance ?? 0.5}
                onChange={e => setParams({ ...params, beadCrimpAllowance: parseFloat(e.target.value) })}
                className="w-full h-10 bg-slate-800 rounded-xl px-2 text-[10px] font-black text-white border border-white/5 outline-none"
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
              <label className="text-[7px] font-bold text-slate-500 uppercase ml-1">Custom Centerline Radius (in)</label>
              <NumericInput
                min={0.5}
                value={params.radius ?? npsInches * 1.5}
                onChange={v => setParams({ ...params, radius: v })}
                className="w-full h-10 bg-slate-800 rounded-xl px-3 text-[11px] font-black text-white border border-white/10 outline-none"
              />
            </div>
          )}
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

    const boundingBox = clr + pipeR + 20;
    const scale = 110 / Math.max(boundingBox, 1);

    const miterAngle = totalAngle / (2 * (numPieces - 1));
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
      return (
        <g transform={`translate(${-rCenter / 2}, ${rCenter / 2 - 12})`}>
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
                <text x={px} y={py + 8} fontSize="6.5" fill={COLORS.TEXT_ORANGE} fontWeight="bold" textAnchor="middle">{idx + 1}</text>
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

          <DraftLabel id="elbow-lbl-elev" x={rCenter * 0.55} y={-rCenter * 0.85} text={`${numPieces}-PC ${totalAngle}° • CLR ${clr.toFixed(1)}"`} fontSize={8} color={COLORS.TEXT_ORANGE} />
        </g>
      );
    }

    if (view === DraftView.PROFILE) {
      const sR = pipeR * scale * 1.5;
      return (
        <g transform="translate(0, 0)">
          <circle cx={0} cy={0} r={sR} fill="none" stroke={COLORS.HEADER} strokeWidth="2" />
          <line x1={-sR - 20} y1={0} x2={sR + 20} y2={0} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
          <line x1={0} y1={-sR - 20} x2={0} y2={sR + 20} stroke={COLORS.AXIS} strokeWidth="1" strokeDasharray="10 5" />
          {ordinates.map((o: any, i: number) => {
            if (i % 6 !== 0) return null;
            const px = sR * Math.cos(o.phi);
            const py = sR * Math.sin(o.phi);
            return (
              <g key={i}>
                <line x1={0} y1={0} x2={px} y2={py} stroke={COLORS.PROJECTION} strokeWidth="0.5" />
                <text x={px * 1.22} y={py * 1.22} fontSize="8" fill={COLORS.TEXT_CYAN} textAnchor="middle" alignmentBaseline="middle">#{o.label}</text>
              </g>
            );
          })}
          <DraftLabel id="elbow-lbl-1" x={0} y={sR + 26} text="Profile View" fontSize={10} color={COLORS.HEADER} textAnchor="middle" className="uppercase tracking-[0.2em]" />
          <DraftLabel id="elbow-lbl-2" x={0} y={sR + 38} text={`Jacket OD ${finishedOD.toFixed(2)}" • CLR ${clr.toFixed(2)}"`} fontSize={7.5} color={COLORS.TEXT_CYAN} textAnchor="middle" />
        </g>
      );
    }

    if (view === DraftView.PATTERN) {
      const totalWidth = 256;
      const lapAmt = Math.max(0, params.lap ?? 1.5);
      const beadAmt = params.beadCrimpAllowance ?? 0.5;
      const circ = Math.PI * finishedOD;
      const totalStretch = circ + lapAmt;
      const circWidth = totalStretch > 0 ? totalWidth * (circ / totalStretch) : totalWidth;
      const lapPx = totalWidth - circWidth;
      const startX = -totalWidth / 2;
      const seamX = startX + circWidth;
      const rightX = startX + totalWidth;
      const maxVal = Math.max(...ordinates.map(o => o.value), 1);
      const maxHalfPx = 56;
      const pScale = (maxHalfPx * 2) / maxVal;
      const ordLen = Math.max(ordinates.length - 1, 1);
      const labelStep = ordLen <= 16 ? 1 : ordLen <= 32 ? 2 : ordLen <= 64 ? 4 : 8;

      const tanMiter = Math.tan((miterAngle * Math.PI) / 180);
      const clW = 2 * clr * tanMiter;
      const sampleCount = 96;
      const smoothPts = Array.from({ length: sampleCount + 1 }).map((_, s) => {
        const frac = s / sampleCount;
        const phi = frac * Math.PI * 2;
        const fullW = Math.max(0, clW + 2 * pipeR * Math.cos(phi) * tanMiter) + beadAmt;
        return { x: startX + frac * circWidth, halfH: (fullW * pScale) / 2 };
      });
      const endHalfH = smoothPts[smoothPts.length - 1].halfH;

      const topEdgeD = smoothPts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${(-pt.halfH).toFixed(1)}`).join(' ')
        + (lapPx > 0.5 ? ` L ${rightX.toFixed(1)} ${(-endHalfH).toFixed(1)}` : '');
      const botEdgeD = smoothPts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${(pt.halfH).toFixed(1)}`).join(' ')
        + (lapPx > 0.5 ? ` L ${rightX.toFixed(1)} ${(endHalfH).toFixed(1)}` : '');
      const goreBodyD = [
        ...smoothPts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${(-pt.halfH).toFixed(1)}`),
        `L ${rightX.toFixed(1)} ${(-endHalfH).toFixed(1)}`,
        `L ${rightX.toFixed(1)} ${(endHalfH).toFixed(1)}`,
        ...smoothPts.slice().reverse().map(pt => `L ${pt.x.toFixed(1)} ${(pt.halfH).toFixed(1)}`),
        'Z'
      ].join(' ');

      return (
        <g transform="translate(0, 6)">
          {/* Actual filled full center gore pattern body */}
          <path d={goreBodyD} fill="rgba(56, 189, 248, 0.08)" stroke="none" />

          {/* Lap seam strip */}
          {lapPx > 0.5 && (
            <>
              <rect x={seamX} y={-endHalfH} width={lapPx} height={endHalfH * 2} fill="rgba(249,115,22,0.12)" />
              <line x1={seamX} y1={-endHalfH} x2={seamX} y2={endHalfH} stroke={COLORS.BRANCH_ARC} strokeWidth="1.2" strokeDasharray="4 2" />
              <DraftLabel id="elbow-lbl-lap" x={seamX + lapPx / 2} y={-endHalfH + 12} text="LAP" fontSize={6.5} color={COLORS.TEXT_ORANGE} textAnchor="middle" />
            </>
          )}

          {/* Left & right closing edges */}
          <line x1={startX} y1={-smoothPts[0].halfH} x2={startX} y2={smoothPts[0].halfH} stroke={COLORS.HEADER} strokeWidth="1.8" />
          <line x1={rightX} y1={-endHalfH} x2={rightX} y2={endHalfH} stroke={COLORS.HEADER} strokeWidth="1.8" />

          {/* Horizontal Centerline / Line of Stretchout */}
          <line x1={startX - 8} y1={0} x2={rightX + 8} y2={0} stroke={COLORS.TEXT_CYAN} strokeWidth="0.9" strokeDasharray="6 3" />

          {/* Station element lines clipped cleanly to gore curves */}
          {ordinates.map((o, i) => {
            const x = startX + (i / ordLen) * circWidth;
            const halfH = (o.value * pScale) / 2;
            const showLbl = i === 0 || i === ordLen || i % labelStep === 0;
            const lbl = i === ordLen ? '1' : String(i + 1);
            return (
              <g key={`elb-ord-${i}`}>
                <line x1={x} y1={-halfH} x2={x} y2={halfH} stroke={COLORS.PROJECTION} strokeWidth="0.65" opacity={0.5} />
                <circle cx={x} cy={-halfH} r="1.6" fill={COLORS.HEADER} stroke={COLORS.INTERSECT} strokeWidth="1" />
                <circle cx={x} cy={halfH} r="1.6" fill={COLORS.HEADER} stroke={COLORS.INTERSECT} strokeWidth="1" />
                {showLbl && (
                  <text x={x} y={-3.5} fontSize={ordLen > 16 ? "5.8" : "6.8"} fill={COLORS.TEXT_CYAN} fontWeight="bold" textAnchor="middle">{lbl}</text>
                )}
              </g>
            );
          })}

          {/* Smooth upper & lower sine miter curves */}
          <path d={topEdgeD} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.8" filter="url(#glow)" />
          <path d={botEdgeD} fill="none" stroke={COLORS.INTERSECT} strokeWidth="2.8" filter="url(#glow)" />

          <DimensionLine id="elbow-dim-stretch" x1={startX} y1={maxHalfPx + 18} x2={seamX} y2={maxHalfPx + 18} label={`π·D: ${circ.toFixed(2)}"`} color={COLORS.TEXT_CYAN} />
          <DraftLabel id="elbow-lbl-3" x={0} y={maxHalfPx + 32} text={`FULL CENTER GORE (${ordLen} DIVS) • STRETCHOUT ${totalStretch.toFixed(2)}" (W/ LAP)`} fontSize={7} color={COLORS.DIM} textAnchor="middle" />
          <DraftLabel id="elbow-lbl-4" x={startX} y={-maxHalfPx - 10} text="HEEL (1)" fontSize={7} color={COLORS.DIM} textAnchor="middle" />
          <DraftLabel id="elbow-lbl-5" x={startX + circWidth / 2} y={-maxHalfPx - 10} text="THROAT" fontSize={7} color={COLORS.DIM} textAnchor="middle" />
          <DraftLabel id="elbow-lbl-6" x={seamX} y={-maxHalfPx - 10} text="HEEL (1)" fontSize={7} color={COLORS.DIM} textAnchor="middle" />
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
